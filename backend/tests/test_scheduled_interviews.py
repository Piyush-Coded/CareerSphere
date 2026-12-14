"""Recruiter interview scheduling integration tests."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from tests.helpers import (
    API,
    add_skills,
    apply_to_job,
    create_company,
    create_job,
    register,
    update_profile,
    upload_resume,
)


def pipeline(client):
    _, recruiter_headers = register(
        client, "scheduler@example.com", role="recruiter", full_name="Riley Recruiter"
    )
    company = create_company(client, recruiter_headers, name="Scheduling Co")
    job = create_job(client, recruiter_headers, company["id"], title="Platform Engineer")
    _, student_headers = register(client, "scheduled-student@example.com", full_name="Sam Student")
    update_profile(client, student_headers)
    add_skills(client, student_headers)
    resume = upload_resume(client, student_headers)
    application = apply_to_job(client, student_headers, job["id"], resume_id=resume["id"])
    return {
        "recruiter_headers": recruiter_headers,
        "student_headers": student_headers,
        "company": company,
        "job": job,
        "resume": resume,
        "application": application,
    }


def schedule_payload(application_id: str, **overrides) -> dict:
    payload = {
        "application_id": application_id,
        "scheduled_at": (datetime.now(UTC) + timedelta(days=2)).isoformat(),
        "duration_minutes": 45,
        "mode": "video",
        "location": "https://meet.example.com/interview",
        "notes": "Technical interview with the platform team.",
    }
    payload.update(overrides)
    return payload


class TestScheduling:
    def test_recruiter_schedules_and_student_sees_interview(self, client):
        ctx = pipeline(client)
        response = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        )
        assert response.status_code == 201, response.text
        interview = response.json()
        assert interview["status"] == "scheduled"
        assert interview["mode"] == "video"
        assert interview["application"]["student"]["full_name"] == "Sam Student"
        assert interview["application"]["job"]["title"] == "Platform Engineer"

        student_list = client.get(
            f"{API}/interview-schedules?upcoming=true", headers=ctx["student_headers"]
        )
        assert student_list.status_code == 200
        assert student_list.json()["total"] == 1

        notifications = client.get(f"{API}/notifications", headers=ctx["student_headers"]).json()
        titles = [item["title"] for item in notifications["items"]]
        assert "Interview scheduled: Platform Engineer" in titles

    def test_schedule_requires_future_timezone_aware_datetime(self, client):
        ctx = pipeline(client)
        past = (datetime.now(UTC) - timedelta(hours=1)).isoformat()
        naive = (datetime.now(UTC) + timedelta(days=1)).replace(tzinfo=None).isoformat()
        for value in (past, naive):
            response = client.post(
                f"{API}/interview-schedules",
                json=schedule_payload(ctx["application"]["id"], scheduled_at=value),
                headers=ctx["recruiter_headers"],
            )
            assert response.status_code == 422, response.text

    def test_duplicate_active_interview_rejected(self, client):
        ctx = pipeline(client)
        first = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        )
        assert first.status_code == 201
        duplicate = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        )
        assert duplicate.status_code == 409

    def test_withdrawn_application_cannot_be_scheduled(self, client):
        ctx = pipeline(client)
        withdrawn = client.patch(
            f"{API}/applications/{ctx['application']['id']}/status",
            json={"status": "withdrawn", "note": "Took another role."},
            headers=ctx["student_headers"],
        )
        assert withdrawn.status_code == 200, withdrawn.text
        response = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        )
        assert response.status_code == 409

    def test_reschedule_complete_and_terminal_state(self, client):
        ctx = pipeline(client)
        created = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        ).json()
        new_time = (datetime.now(UTC) + timedelta(days=5)).isoformat()
        rescheduled = client.patch(
            f"{API}/interview-schedules/{created['id']}",
            json={"scheduled_at": new_time, "mode": "onsite", "location": "Berlin office"},
            headers=ctx["recruiter_headers"],
        )
        assert rescheduled.status_code == 200, rescheduled.text
        assert rescheduled.json()["mode"] == "onsite"

        completed = client.patch(
            f"{API}/interview-schedules/{created['id']}",
            json={"status": "completed"},
            headers=ctx["recruiter_headers"],
        )
        assert completed.status_code == 200
        assert completed.json()["status"] == "completed"

        cannot_move = client.patch(
            f"{API}/interview-schedules/{created['id']}",
            json={"scheduled_at": new_time},
            headers=ctx["recruiter_headers"],
        )
        assert cannot_move.status_code == 409

        notifications = client.get(f"{API}/notifications", headers=ctx["student_headers"]).json()
        titles = [item["title"] for item in notifications["items"]]
        assert "Interview rescheduled: Platform Engineer" in titles
        assert "Interview completed: Platform Engineer" in titles

    def test_cancel_interview(self, client):
        ctx = pipeline(client)
        created = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        ).json()
        cancelled = client.delete(
            f"{API}/interview-schedules/{created['id']}", headers=ctx["recruiter_headers"]
        )
        assert cancelled.status_code == 200
        detail = client.get(
            f"{API}/interview-schedules/{created['id']}", headers=ctx["student_headers"]
        )
        assert detail.status_code == 200
        assert detail.json()["status"] == "cancelled"

    def test_recruiter_isolation(self, client):
        ctx = pipeline(client)
        created = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        ).json()
        _, other_headers = register(client, "other-scheduler@example.com", role="recruiter")
        listing = client.get(f"{API}/interview-schedules", headers=other_headers)
        assert listing.status_code == 200
        assert listing.json()["total"] == 0
        detail = client.get(f"{API}/interview-schedules/{created['id']}", headers=other_headers)
        assert detail.status_code == 403
        update = client.patch(
            f"{API}/interview-schedules/{created['id']}",
            json={"status": "cancelled"},
            headers=other_headers,
        )
        assert update.status_code == 403
        foreign_schedule = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=other_headers,
        )
        assert foreign_schedule.status_code == 403

    def test_student_isolation(self, client):
        ctx = pipeline(client)
        created = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["recruiter_headers"],
        ).json()
        _, other_student = register(client, "other-scheduled-student@example.com")
        assert client.get(f"{API}/interview-schedules", headers=other_student).json()["total"] == 0
        detail = client.get(f"{API}/interview-schedules/{created['id']}", headers=other_student)
        assert detail.status_code == 403

    def test_students_cannot_schedule(self, client):
        ctx = pipeline(client)
        response = client.post(
            f"{API}/interview-schedules",
            json=schedule_payload(ctx["application"]["id"]),
            headers=ctx["student_headers"],
        )
        assert response.status_code == 403
