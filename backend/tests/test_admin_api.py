"""Admin API monitoring, filtering and authorization tests."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.helpers import (
    API,
    apply_to_job,
    create_company,
    create_job,
    login_admin,
    register,
)


def _recruiter_with_job(client: TestClient) -> tuple[dict, str, dict]:
    recruiter, recruiter_headers = register(
        client, "admin.recruiter@test.dev", role="recruiter", full_name="Riley Recruiter"
    )
    company = create_company(client, recruiter_headers, name="Admin Test Labs")
    job = create_job(client, recruiter_headers, company["id"], title="Admin Monitored Role")
    return recruiter, company["id"], job


def _student_with_application(client: TestClient, job_id: str) -> tuple[dict, dict]:
    student, student_headers = register(
        client, "admin.student@test.dev", role="student", full_name="Stacy Student"
    )
    application = apply_to_job(client, student_headers, job_id)
    return student, application


def test_admin_user_detail_and_active_filter(client: TestClient) -> None:
    admin_headers = login_admin(client)
    student, _ = register(
        client, "filter.student@test.dev", role="student", full_name="Filter Student"
    )

    response = client.get(f"{API}/admin/users?q=filter.student", headers=admin_headers)
    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1

    response = client.get(f"{API}/admin/users?active=true&q=filter.student", headers=admin_headers)
    assert response.status_code == 200
    assert response.json()["total"] == 1

    detail = client.get(f"{API}/admin/users/{student['user']['id']}", headers=admin_headers)
    assert detail.status_code == 200, detail.text
    assert detail.json()["email"] == "filter.student@test.dev"

    missing = client.get(
        f"{API}/admin/users/00000000-0000-0000-0000-000000000000", headers=admin_headers
    )
    assert missing.status_code == 404


def test_deactivated_user_loses_protected_access(client: TestClient) -> None:
    admin_headers = login_admin(client)
    student, student_headers = register(
        client, "deactivate.student@test.dev", role="student", full_name="Deactivate Student"
    )

    response = client.patch(
        f"{API}/admin/users/{student['user']['id']}",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["is_active"] is False

    me = client.get(f"{API}/auth/me", headers=student_headers)
    assert me.status_code in {401, 403}
    login = client.post(
        f"{API}/auth/login",
        json={"email": "deactivate.student@test.dev", "password": "ValidPass123"},
    )
    assert login.status_code in {401, 403}

    inactive = client.get(f"{API}/admin/users?active=false&q=deactivate.student", headers=admin_headers)
    assert inactive.status_code == 200
    assert inactive.json()["total"] == 1


def test_admin_application_monitoring_filters(client: TestClient) -> None:
    admin_headers = login_admin(client)
    recruiter, company_id, job = _recruiter_with_job(client)
    student, application = _student_with_application(client, job["id"])

    listing = client.get(f"{API}/admin/applications", headers=admin_headers)
    assert listing.status_code == 200, listing.text
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["student"]["email"] == "admin.student@test.dev"

    by_student = client.get(
        f"{API}/admin/applications?student_id={student['user']['id']}", headers=admin_headers
    )
    assert by_student.status_code == 200
    assert by_student.json()["total"] == 1

    by_recruiter = client.get(
        f"{API}/admin/applications?recruiter_id={recruiter['user']['id']}", headers=admin_headers
    )
    assert by_recruiter.status_code == 200
    assert by_recruiter.json()["total"] == 1

    by_company = client.get(
        f"{API}/admin/applications?company_id={company_id}", headers=admin_headers
    )
    assert by_company.status_code == 200
    assert by_company.json()["total"] == 1

    by_status = client.get(f"{API}/admin/applications?status=applied", headers=admin_headers)
    assert by_status.status_code == 200
    assert by_status.json()["total"] == 1

    no_match = client.get(f"{API}/admin/applications?status=hired", headers=admin_headers)
    assert no_match.status_code == 200
    assert no_match.json()["total"] == 0

    search = client.get(f"{API}/admin/applications?q=Stacy", headers=admin_headers)
    assert search.status_code == 200
    assert search.json()["total"] == 1

    detail = client.get(f"{API}/applications/{application['id']}", headers=admin_headers)
    assert detail.status_code == 200, detail.text
    assert len(detail.json()["events"]) >= 1


def test_admin_job_and_company_filters(client: TestClient) -> None:
    admin_headers = login_admin(client)
    recruiter, company_id, job = _recruiter_with_job(client)

    jobs = client.get(
        f"{API}/admin/jobs?recruiter_id={recruiter['user']['id']}", headers=admin_headers
    )
    assert jobs.status_code == 200, jobs.text
    assert jobs.json()["total"] == 1

    by_company = client.get(f"{API}/admin/jobs?company_id={company_id}", headers=admin_headers)
    assert by_company.status_code == 200
    assert by_company.json()["total"] == 1

    detail = client.get(f"{API}/admin/jobs/{job['id']}", headers=admin_headers)
    assert detail.status_code == 200, detail.text
    assert detail.json()["recruiter_id"] == recruiter["user"]["id"]

    companies = client.get(
        f"{API}/admin/companies?owner_id={recruiter['user']['id']}", headers=admin_headers
    )
    assert companies.status_code == 200
    assert companies.json()["total"] == 1


def test_admin_monitoring_rejects_non_admins(client: TestClient) -> None:
    _, recruiter_headers = register(
        client, "blocked.recruiter@test.dev", role="recruiter", full_name="Blocked Recruiter"
    )
    _, student_headers = register(
        client, "blocked.student@test.dev", role="student", full_name="Blocked Student"
    )
    endpoints = [
        f"{API}/admin/users",
        f"{API}/admin/users/00000000-0000-0000-0000-000000000000",
        f"{API}/admin/applications",
        f"{API}/admin/jobs/00000000-0000-0000-0000-000000000000",
        f"{API}/admin/audit-logs",
    ]
    for headers in (student_headers, recruiter_headers):
        for endpoint in endpoints:
            response = client.get(endpoint, headers=headers)
            assert response.status_code == 403, (endpoint, response.text)
