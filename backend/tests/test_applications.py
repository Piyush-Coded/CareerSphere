"""Application tracking, status timeline and notification integration tests."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.db.session import SessionLocal
from app.main import app
from app.models.job import Job
from tests.helpers import (
    API,
    add_skills,
    apply_to_job,
    create_company,
    create_job,
    login_admin,
    register,
    update_profile,
    upload_resume,
)


def pipeline(client, email: str = "pipeline@example.com"):
    """Create a recruiter/job and an eligible student with a resume."""
    recruiter_data, recruiter_headers = register(
        client, f"recruiter-{email}", role="recruiter", full_name="Riley Recruiter"
    )
    company = create_company(client, recruiter_headers, name="Pipeline Co")
    job = create_job(
        client,
        recruiter_headers,
        company["id"],
        title="Python Platform Engineer",
        skills=["Python", "SQL", "Docker"],
    )
    student_data, student_headers = register(client, f"student-{email}", full_name="Sam Student")
    update_profile(client, student_headers, current_title="Python Developer")
    add_skills(client, student_headers, [("Python", 4), ("SQL", 4)])
    resume = upload_resume(client, student_headers)
    return {
        "recruiter_data": recruiter_data,
        "recruiter_headers": recruiter_headers,
        "company": company,
        "job": job,
        "student_data": student_data,
        "student_headers": student_headers,
        "resume": resume,
    }


class TestApplicationCreation:
    def test_apply_creates_timeline_and_match_score(self, client):
        ctx = pipeline(client)
        application = apply_to_job(
            client,
            ctx["student_headers"],
            ctx["job"]["id"],
            resume_id=ctx["resume"]["id"],
            cover_letter="I would be a strong fit for this platform role.",
        )
        assert application["status"] == "applied"
        assert application["cover_letter"].startswith("I would be")
        assert application["resume_id"] == ctx["resume"]["id"]
        assert application["match_score"] is not None
        assert len(application["events"]) == 1
        assert application["events"][0]["to_status"] == "applied"
        assert application["job"]["company_name"] == "Pipeline Co"
        assert application["student"]["full_name"] == "Sam Student"

        listing = client.get(f"{API}/jobs?q=platform", headers=ctx["student_headers"]).json()
        assert listing["items"][0]["application_count"] == 1
        assert listing["items"][0]["has_applied"] is True

    def test_duplicate_application_rejected(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        duplicate = client.post(
            f"{API}/applications",
            json={"job_id": ctx["job"]["id"]},
            headers=ctx["student_headers"],
        )
        assert duplicate.status_code == 409

    def test_cannot_apply_to_draft_or_expired_job(self, client):
        ctx = pipeline(client)
        draft = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Draft Job",
            publish=False,
        )
        assert (
            client.post(
                f"{API}/applications",
                json={"job_id": draft["id"]},
                headers=ctx["student_headers"],
            ).status_code
            == 404
        )

        with SessionLocal() as db:
            job = db.get(Job, ctx["job"]["id"])
            job.expires_at = datetime.now(UTC) - timedelta(days=1)
            db.commit()

        expired = client.post(
            f"{API}/applications",
            json={"job_id": ctx["job"]["id"]},
            headers=ctx["student_headers"],
        )
        assert expired.status_code == 422
        assert "no longer accepting" in expired.json()["detail"]

    def test_cannot_use_someone_elses_resume(self, client):
        ctx = pipeline(client)
        _, other_headers = register(client, "resume-thief@example.com")
        response = client.post(
            f"{API}/applications",
            json={"job_id": ctx["job"]["id"], "resume_id": ctx["resume"]["id"]},
            headers=other_headers,
        )
        assert response.status_code == 404

    def test_application_requires_student_role(self, client):
        ctx = pipeline(client)
        response = client.post(
            f"{API}/applications",
            json={"job_id": ctx["job"]["id"]},
            headers=ctx["recruiter_headers"],
        )
        assert response.status_code == 403

    def test_apply_without_resume_still_works(self, client):
        ctx = pipeline(client)
        _, headers = register(client, "no-resume@example.com", full_name="No Resume")
        update_profile(client, headers)
        application = apply_to_job(client, headers, ctx["job"]["id"])
        assert application["resume_id"] is None


class TestApplicationVisibility:
    def test_my_applications_and_status_filter(self, client):
        ctx = pipeline(client)
        first = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        second_job = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Second Role",
        )
        second = apply_to_job(client, ctx["student_headers"], second_job["id"])

        listing = client.get(f"{API}/applications/mine", headers=ctx["student_headers"])
        assert listing.status_code == 200
        assert listing.json()["total"] == 2
        assert {item["id"] for item in listing.json()["items"]} == {
            first["id"],
            second["id"],
        }
        filtered = client.get(f"{API}/applications/mine?status=applied", headers=ctx["student_headers"])
        assert filtered.json()["total"] == 2

    def test_recruiter_sees_only_own_applications(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        recruiter_listing = client.get(f"{API}/applications/recruiter", headers=ctx["recruiter_headers"])
        assert recruiter_listing.status_code == 200
        assert recruiter_listing.json()["total"] == 1

        _, other_headers = register(client, "other-recruiter@example.com", role="recruiter")
        other_listing = client.get(f"{API}/applications/recruiter", headers=other_headers)
        assert other_listing.json()["total"] == 0
        direct = client.get(f"{API}/applications/{application['id']}", headers=other_headers)
        assert direct.status_code == 403

    def test_recruiter_filters_search_and_job(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        second_job = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Second Role",
        )
        assert (
            client.get(
                f"{API}/applications/recruiter?job_id={second_job['id']}",
                headers=ctx["recruiter_headers"],
            ).json()["total"]
            == 0
        )
        assert (
            client.get(f"{API}/applications/recruiter?q=sam", headers=ctx["recruiter_headers"]).json()[
                "total"
            ]
            == 1
        )

    def test_job_applications_endpoint_enforces_owner(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        owner_view = client.get(
            f"{API}/applications/job/{ctx['job']['id']}", headers=ctx["recruiter_headers"]
        )
        assert owner_view.status_code == 200
        assert owner_view.json()["total"] == 1

        _, other_headers = register(client, "job-apps-other@example.com", role="recruiter")
        assert (
            client.get(f"{API}/applications/job/{ctx['job']['id']}", headers=other_headers).status_code == 403
        )

        admin_headers = login_admin(client)
        assert (
            client.get(f"{API}/applications/job/{ctx['job']['id']}", headers=admin_headers).status_code == 200
        )

    def test_student_cannot_read_another_students_application(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        _, other_headers = register(client, "app-other@example.com")
        assert client.get(f"{API}/applications/{application['id']}", headers=other_headers).status_code == 403


class TestApplicationWorkflow:
    def test_recruiter_moves_through_pipeline_and_notifies_student(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])

        for status, note in (
            ("screening", "Portfolio looks strong."),
            ("interview", "Scheduled for Thursday."),
            ("offer", "Offer sent."),
            ("hired", "Offer accepted."),
        ):
            response = client.patch(
                f"{API}/applications/{application['id']}/status",
                json={"status": status, "note": note},
                headers=ctx["recruiter_headers"],
            )
            assert response.status_code == 200, response.text
            assert response.json()["status"] == status

        final = client.get(f"{API}/applications/{application['id']}", headers=ctx["student_headers"])
        assert final.status_code == 200
        events = final.json()["events"]
        assert [event["to_status"] for event in events] == [
            "applied",
            "screening",
            "interview",
            "offer",
            "hired",
        ]
        assert all(event["actor_name"] for event in events)

        notifications = client.get(f"{API}/notifications", headers=ctx["student_headers"]).json()
        assert notifications["total"] >= 4
        assert any("Hired" in item["title"] for item in notifications["items"])

    def test_invalid_transitions_rejected(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        same = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "applied"},
            headers=ctx["recruiter_headers"],
        )
        assert same.status_code == 422

        hired = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "hired"},
            headers=ctx["recruiter_headers"],
        )
        assert hired.status_code == 409  # applied -> hired is not an allowed direct transition

        client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "screening"},
            headers=ctx["recruiter_headers"],
        )
        client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "offer"},
            headers=ctx["recruiter_headers"],
        )
        client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "hired"},
            headers=ctx["recruiter_headers"],
        )
        after_terminal = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "screening"},
            headers=ctx["recruiter_headers"],
        )
        assert after_terminal.status_code == 409

    def test_student_can_withdraw_but_not_advance(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        forbidden = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "interview"},
            headers=ctx["student_headers"],
        )
        assert forbidden.status_code == 403

        withdrawn = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "withdrawn", "note": "Accepted another offer."},
            headers=ctx["student_headers"],
        )
        assert withdrawn.status_code == 200
        assert withdrawn.json()["status"] == "withdrawn"

        recruiter_notifications = client.get(f"{API}/notifications", headers=ctx["recruiter_headers"]).json()
        assert recruiter_notifications["total"] >= 2

    def test_recruiter_cannot_withdraw_and_admin_cannot_withdraw(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        recruiter_attempt = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "withdrawn"},
            headers=ctx["recruiter_headers"],
        )
        assert recruiter_attempt.status_code == 403

        admin_headers = login_admin(client)
        admin_attempt = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "withdrawn"},
            headers=admin_headers,
        )
        assert admin_attempt.status_code == 403

    def test_admin_can_advance_application(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        admin_headers = login_admin(client)
        response = client.patch(
            f"{API}/applications/{application['id']}/status",
            json={"status": "screening", "note": "Admin review."},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["status"] == "screening"

    def test_job_with_applications_cannot_be_deleted(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        response = client.delete(f"{API}/jobs/{ctx['job']['id']}", headers=ctx["recruiter_headers"])
        assert response.status_code == 409

    def test_concurrent_status_transitions_do_not_fork_timeline(self, client):
        ctx = pipeline(client)
        application = apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        admin_headers = login_admin(client)

        def transition(headers: dict[str, str], status: str) -> int:
            contender = TestClient(app)
            try:
                response = contender.patch(
                    f"{API}/applications/{application['id']}/status",
                    json={"status": status},
                    headers=headers,
                )
                return response.status_code
            finally:
                contender.close()

        with ThreadPoolExecutor(max_workers=2) as pool:
            student = pool.submit(transition, ctx["student_headers"], "withdrawn")
            admin = pool.submit(transition, admin_headers, "rejected")
            statuses = [student.result(), admin.result()]

        # Both transitions are valid from "applied"; the row lock makes exactly
        # one win, and the loser sees the already-changed status.
        assert sorted(statuses) == [200, 409]

        final = client.get(f"{API}/applications/{application['id']}", headers=ctx["student_headers"]).json()
        assert len(final["events"]) == 2
        assert final["events"][0]["to_status"] == "applied"
        assert final["events"][1]["to_status"] == final["status"]
        assert final["status"] in {"withdrawn", "rejected"}


class TestApplicationNotifications:
    def test_application_notifications_can_be_read_and_deleted(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])

        recruiter_unread = client.get(f"{API}/notifications/unread-count", headers=ctx["recruiter_headers"])
        assert recruiter_unread.status_code == 200
        assert recruiter_unread.json()["count"] >= 1

        listing = client.get(f"{API}/notifications?unread_only=true", headers=ctx["recruiter_headers"])
        assert listing.status_code == 200
        notification_id = listing.json()["items"][0]["id"]

        marked = client.post(f"{API}/notifications/{notification_id}/read", headers=ctx["recruiter_headers"])
        assert marked.status_code == 200
        assert marked.json()["is_read"] is True

        deleted = client.delete(f"{API}/notifications/{notification_id}", headers=ctx["recruiter_headers"])
        assert deleted.status_code == 200

        read_all = client.post(f"{API}/notifications/read-all", headers=ctx["recruiter_headers"])
        assert read_all.status_code == 200
        assert (
            client.get(f"{API}/notifications/unread-count", headers=ctx["recruiter_headers"]).json()["count"]
            == 0
        )

    def test_notification_ownership(self, client):
        ctx = pipeline(client)
        apply_to_job(client, ctx["student_headers"], ctx["job"]["id"])
        recruiter_notification = client.get(f"{API}/notifications", headers=ctx["recruiter_headers"]).json()[
            "items"
        ][0]
        _, other_headers = register(client, "notification-other@example.com")
        response = client.post(
            f"{API}/notifications/{recruiter_notification['id']}/read", headers=other_headers
        )
        assert response.status_code == 404
