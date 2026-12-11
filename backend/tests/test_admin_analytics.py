"""Admin moderation, RBAC, audit trail and analytics integration tests."""

from __future__ import annotations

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


def admin_context(client):
    admin_headers = login_admin(client)
    me = client.get(f"{API}/auth/me", headers=admin_headers).json()
    return admin_headers, me


class TestAdminUsers:
    def test_admin_can_list_and_filter_users(self, client):
        admin_headers, _ = admin_context(client)
        register(client, "filter-student@example.com", full_name="Filter Student")
        register(
            client,
            "filter-recruiter@example.com",
            role="recruiter",
            full_name="Filter Recruiter",
        )
        listing = client.get(f"{API}/admin/users", headers=admin_headers)
        assert listing.status_code == 200
        assert listing.json()["total"] >= 3

        students = client.get(f"{API}/admin/users?role=student", headers=admin_headers).json()
        assert {item["role"] for item in students["items"]} == {"student"}
        searched = client.get(f"{API}/admin/users?q=Filter%20Recruiter", headers=admin_headers).json()
        assert searched["total"] == 1
        assert searched["items"][0]["full_name"] == "Filter Recruiter"

    def test_admin_can_promote_and_deactivate_user(self, client):
        admin_headers, _ = admin_context(client)
        data, headers = register(client, "promote-me@example.com")
        user_id = data["user"]["id"]

        promoted = client.patch(
            f"{API}/admin/users/{user_id}", json={"role": "recruiter"}, headers=admin_headers
        )
        assert promoted.status_code == 200, promoted.text
        assert promoted.json()["role"] == "recruiter"

        # Existing access token still works; role is re-read from the database per request.
        recruiter_ok = client.post(
            f"{API}/companies",
            json={"name": "Promoted Co", "description": "Created after promotion."},
            headers=headers,
        )
        assert recruiter_ok.status_code == 201

        deactivated = client.patch(
            f"{API}/admin/users/{user_id}", json={"is_active": False}, headers=admin_headers
        )
        assert deactivated.status_code == 200
        assert deactivated.json()["is_active"] is False

        blocked = client.get(f"{API}/auth/me", headers=headers)
        assert blocked.status_code == 401

        audit = client.get(f"{API}/admin/audit-logs?entity_type=user", headers=admin_headers).json()
        assert audit["total"] >= 2
        actions = {item["action"] for item in audit["items"]}
        assert "admin.user_updated" in actions

    def test_admin_cannot_lock_themselves_out(self, client):
        admin_headers, me = admin_context(client)
        deactivate = client.patch(
            f"{API}/admin/users/{me['id']}", json={"is_active": False}, headers=admin_headers
        )
        assert deactivate.status_code == 422
        demote = client.patch(
            f"{API}/admin/users/{me['id']}", json={"role": "student"}, headers=admin_headers
        )
        assert demote.status_code == 422

    def test_admin_user_endpoints_are_admin_only(self, client):
        _, student_headers = register(client, "admin-forbidden@example.com")
        assert client.get(f"{API}/admin/users", headers=student_headers).status_code == 403
        _, recruiter_headers = register(client, "admin-forbidden-r@example.com", role="recruiter")
        assert client.get(f"{API}/admin/stats", headers=recruiter_headers).status_code == 403
        assert client.get(f"{API}/admin/users").status_code == 401

    def test_missing_user_returns_404(self, client):
        admin_headers, _ = admin_context(client)
        response = client.patch(
            f"{API}/admin/users/00000000-0000-0000-0000-000000000000",
            json={"is_active": False},
            headers=admin_headers,
        )
        assert response.status_code == 404


class TestAdminModeration:
    def test_company_moderation_and_notification(self, client):
        admin_headers, _ = admin_context(client)
        _, recruiter_headers = register(client, "moderated-recruiter@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Moderation Co")

        listing = client.get(f"{API}/admin/companies?verified=false", headers=admin_headers).json()
        assert company["id"] in {item["id"] for item in listing["items"]}

        verified = client.patch(
            f"{API}/admin/companies/{company['id']}/verify",
            json={"is_verified": True, "note": "Commercial register checked"},
            headers=admin_headers,
        )
        assert verified.status_code == 200
        assert verified.json()["is_verified"] is True

        notifications = client.get(f"{API}/notifications", headers=recruiter_headers).json()
        assert any("verification" in item["title"].lower() for item in notifications["items"])
        audit = client.get(f"{API}/admin/audit-logs?action=company_verified", headers=admin_headers).json()
        assert audit["total"] == 1

    def test_job_moderation_updates_status_and_notifies(self, client):
        admin_headers, _ = admin_context(client)
        _, recruiter_headers = register(client, "moderated-job-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Moderated Jobs Co")
        job = create_job(client, recruiter_headers, company["id"], title="Moderated Role")

        jobs = client.get(f"{API}/admin/jobs?q=moderated", headers=admin_headers).json()
        assert jobs["total"] == 1

        paused = client.patch(
            f"{API}/admin/jobs/{job['id']}/status",
            json={"status": "closed"},
            headers=admin_headers,
        )
        assert paused.status_code == 200, paused.text
        assert paused.json()["status"] == "closed"
        assert client.get(f"{API}/jobs/{job['id']}").status_code == 404

        notifications = client.get(f"{API}/notifications", headers=recruiter_headers).json()
        assert any("admin" in item["title"].lower() for item in notifications["items"])

    def test_audit_log_filters(self, client):
        admin_headers, _ = admin_context(client)
        _, recruiter_headers = register(client, "audit-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Audit Co")
        client.patch(
            f"{API}/admin/companies/{company['id']}/verify",
            json={"is_verified": True},
            headers=admin_headers,
        )
        filtered = client.get(f"{API}/admin/audit-logs?action=verif", headers=admin_headers).json()
        assert filtered["total"] == 1
        assert filtered["items"][0]["entity_type"] == "company"
        assert filtered["items"][0]["actor_id"]


class TestStudentAnalytics:
    def test_student_analytics_aggregate_activity(self, client):
        _, recruiter_headers = register(client, "analytics-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Analytics Co")
        job = create_job(client, recruiter_headers, company["id"], title="Analytics Role")

        data, headers = register(client, "analytics-student@example.com")
        update_profile(client, headers)
        add_skills(client, headers, [("Python", 4), ("SQL", 3)])
        upload_resume(client, headers)
        apply_to_job(client, headers, job["id"])
        client.post(f"{API}/jobs/{job['id']}/save", headers=headers)

        analytics = client.get(f"{API}/analytics/student", headers=headers)
        assert analytics.status_code == 200, analytics.text
        payload = analytics.json()
        assert payload["profile_completeness"] == 62
        assert payload["resume_count"] == 1
        assert payload["application_count"] == 1
        assert payload["saved_jobs"] == 1
        assert payload["skill_count"] == 2
        assert payload["interview_sessions"] == 0
        assert payload["average_interview_score"] is None
        assert payload["offer_count"] == 0
        assert len(payload["application_timeline"]) == 30
        applied = next(item for item in payload["applications_by_status"] if item["status"] == "applied")
        assert applied["count"] == 1

    def test_student_analytics_role_protected(self, client):
        _, recruiter_headers = register(client, "analytics-r2@example.com", role="recruiter")
        assert client.get(f"{API}/analytics/student", headers=recruiter_headers).status_code == 403
        assert client.get(f"{API}/analytics/student").status_code == 401


class TestRecruiterAnalytics:
    def test_recruiter_analytics_scope(self, client):
        _, headers = register(client, "analytics-rec@example.com", role="recruiter")
        company = create_company(client, headers, name="Scope Co")
        job = create_job(client, headers, company["id"], title="Scoped Role")

        _, other_headers = register(client, "analytics-rec-other@example.com", role="recruiter")
        other_company = create_company(client, other_headers, name="Other Co")
        other_job = create_job(client, other_headers, other_company["id"], title="Other Role")

        _, student_headers = register(client, "analytics-applicant@example.com")
        apply_to_job(client, student_headers, job["id"])
        apply_to_job(client, student_headers, other_job["id"])

        analytics = client.get(f"{API}/analytics/recruiter", headers=headers)
        assert analytics.status_code == 200, analytics.text
        payload = analytics.json()
        assert payload["jobs"] == 1
        assert payload["published_jobs"] == 1
        assert payload["applications"] == 1
        assert payload["unique_applicants"] == 1
        assert payload["hired"] == 0
        assert payload["average_match_score"] is not None
        assert payload["top_jobs"][0]["job_id"] == job["id"]
        assert payload["top_jobs"][0]["applications"] == 1

    def test_recruiter_analytics_requires_recruiter(self, client):
        _, student_headers = register(client, "analytics-student-r@example.com")
        assert client.get(f"{API}/analytics/recruiter", headers=student_headers).status_code == 403


class TestAdminAnalytics:
    def test_platform_analytics(self, client):
        admin_headers, _ = admin_context(client)
        _, recruiter_headers = register(client, "platform-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Platform Co")
        job = create_job(client, recruiter_headers, company["id"], title="Platform Role")
        _, student_headers = register(client, "platform-s@example.com")
        add_skills(client, student_headers, [("Python", 4), ("SQL", 4)])
        upload_resume(client, student_headers)
        apply_to_job(client, student_headers, job["id"])

        stats = client.get(f"{API}/admin/stats", headers=admin_headers)
        assert stats.status_code == 200, stats.text
        payload = stats.json()
        assert payload["totals"]["users"] >= 3
        assert payload["totals"]["students"] >= 1
        assert payload["totals"]["recruiters"] >= 1
        assert payload["totals"]["jobs"] == 1
        assert payload["totals"]["published_jobs"] == 1
        assert payload["totals"]["applications"] == 1
        assert payload["totals"]["resumes"] == 1
        assert len(payload["signups_timeline"]) == 30
        role_counts = {item["name"]: item["count"] for item in payload["users_by_role"]}
        assert role_counts["admin"] == 1
        top_skills = {item["name"]: item["count"] for item in payload["top_skills"]}
        assert top_skills["Python"] == 1

    def test_platform_analytics_requires_admin(self, client):
        _, recruiter_headers = register(client, "platform-r2@example.com", role="recruiter")
        assert client.get(f"{API}/analytics/admin", headers=recruiter_headers).status_code == 403
        assert client.get(f"{API}/analytics/admin").status_code == 401
