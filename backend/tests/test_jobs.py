"""Company management and job marketplace integration tests."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from tests.helpers import (
    API,
    create_company,
    create_job,
    login_admin,
    register,
)


def recruiter(client, email: str = "jobs-recruiter@example.com"):
    data, headers = register(client, email, role="recruiter", full_name="Riley Recruiter")
    return data, headers


class TestCompanies:
    def test_create_list_get_update_company(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers, name="Acme Rocketry")
        assert company["slug"] == "acme-rocketry"
        assert company["owner_name"] == "Riley Recruiter"
        assert company["jobs_count"] == 0

        listing = client.get(f"{API}/companies?q=rocket")
        assert listing.status_code == 200
        assert listing.json()["total"] == 1
        assert listing.json()["items"][0]["name"] == "Acme Rocketry"

        detail = client.get(f"{API}/companies/{company['id']}")
        assert detail.status_code == 200

        updated = client.put(
            f"{API}/companies/{company['id']}",
            json={"tagline": "Rockets, reliably", "is_verified": True},
            headers=headers,
        )
        assert updated.status_code == 200
        assert updated.json()["tagline"] == "Rockets, reliably"
        # is_verified is admin-only and must not be changed by a recruiter payload.
        assert updated.json()["is_verified"] is False

        deleted = client.delete(f"{API}/companies/{company['id']}", headers=headers)
        assert deleted.status_code == 200
        assert client.get(f"{API}/companies/{company['id']}").status_code == 404

    def test_duplicate_names_get_unique_slugs(self, client):
        _, headers = recruiter(client)
        first = create_company(client, headers, name="Same Name")
        second = create_company(client, headers, name="Same Name")
        assert first["slug"] == "same-name"
        assert second["slug"] == "same-name-2"

    def test_student_cannot_create_company(self, client):
        _, headers = register(client, "company-student@example.com")
        response = client.post(
            f"{API}/companies",
            json={"name": "Not Allowed", "description": "Nope"},
            headers=headers,
        )
        assert response.status_code == 403

    def test_other_recruiter_cannot_edit_company(self, client):
        _, owner_headers = recruiter(client, "owner-r@example.com")
        company = create_company(client, owner_headers)
        _, other_headers = recruiter(client, "other-r@example.com")
        response = client.put(
            f"{API}/companies/{company['id']}",
            json={"tagline": "Hijacked"},
            headers=other_headers,
        )
        assert response.status_code == 403

    def test_cannot_delete_company_with_jobs(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        create_job(client, headers, company["id"])
        response = client.delete(f"{API}/companies/{company['id']}", headers=headers)
        assert response.status_code == 409

    def test_admin_can_verify_company(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        admin_headers = login_admin(client)
        verified = client.patch(
            f"{API}/admin/companies/{company['id']}/verify",
            json={"is_verified": True, "note": "Registry checked"},
            headers=admin_headers,
        )
        assert verified.status_code == 200, verified.text
        assert verified.json()["is_verified"] is True

    def test_my_companies_only_returns_owned(self, client):
        _, first_headers = recruiter(client, "mine-a@example.com")
        _, second_headers = recruiter(client, "mine-b@example.com")
        first = create_company(client, first_headers, name="First Co")
        create_company(client, second_headers, name="Second Co")
        response = client.get(f"{API}/companies/mine", headers=first_headers)
        assert response.status_code == 200
        assert [item["id"] for item in response.json()] == [first["id"]]


class TestJobs:
    def test_job_lifecycle(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        job = create_job(
            client,
            headers,
            company["id"],
            title="Platform Engineer",
            skills=["Python", "PostgreSQL", "Docker"],
            publish=False,
        )
        assert job["status"] == "draft"
        assert job["application_count"] == 0
        assert {link["skill"]["name"] for link in job["job_skills"]} == {
            "Python",
            "PostgreSQL",
            "Docker",
        }

        # Owner can see the draft; anonymous visitors cannot.
        assert client.get(f"{API}/jobs/{job['id']}").status_code == 404
        owner_view = client.get(f"{API}/jobs/{job['id']}", headers=headers)
        assert owner_view.status_code == 200
        assert owner_view.json()["status"] == "draft"

        published = client.patch(
            f"{API}/jobs/{job['id']}/status",
            json={"status": "published"},
            headers=headers,
        )
        assert published.status_code == 200, published.text
        assert published.json()["status"] == "published"

        public_listing = client.get(f"{API}/jobs")
        assert public_listing.status_code == 200
        assert public_listing.json()["total"] == 1
        assert public_listing.json()["items"][0]["title"] == "Platform Engineer"

        updated = client.put(
            f"{API}/jobs/{job['id']}",
            json={
                "title": "Senior Platform Engineer",
                "salary_min": 80000,
                "salary_max": 110000,
                "skills": [
                    {"skill_name": "Python", "is_required": True, "weight": 2},
                    {"skill_name": "AWS", "is_required": False, "weight": 1},
                ],
            },
            headers=headers,
        )
        assert updated.status_code == 200, updated.text
        assert updated.json()["title"] == "Senior Platform Engineer"
        assert {link["skill"]["name"] for link in updated.json()["job_skills"]} == {
            "Python",
            "AWS",
        }

        closed = client.patch(f"{API}/jobs/{job['id']}/status", json={"status": "closed"}, headers=headers)
        assert closed.status_code == 200
        assert client.get(f"{API}/jobs/{job['id']}").status_code == 404

        deleted = client.delete(f"{API}/jobs/{job['id']}", headers=headers)
        assert deleted.status_code == 200

    def test_publish_requires_skills(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        job = create_job(client, headers, company["id"], skills=[], publish=False)
        response = client.patch(
            f"{API}/jobs/{job['id']}/status",
            json={"status": "published"},
            headers=headers,
        )
        assert response.status_code == 422
        assert "skill" in response.json()["detail"].lower()

    def test_job_validation(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        base = {
            "company_id": company["id"],
            "title": "Engineer",
            "description": "A sufficiently long description for validation purposes.",
        }
        assert client.post(f"{API}/jobs", json={**base, "title": "x"}, headers=headers).status_code == 422
        assert (
            client.post(
                f"{API}/jobs",
                json={**base, "salary_min": 100, "salary_max": 50},
                headers=headers,
            ).status_code
            == 422
        )
        assert (
            client.post(
                f"{API}/jobs",
                json={
                    **base,
                    "expires_at": (datetime.now(UTC) - timedelta(days=1)).isoformat(),
                },
                headers=headers,
            ).status_code
            == 422
        )

    def test_student_cannot_create_job(self, client):
        _, recruiter_headers = recruiter(client)
        company = create_company(client, recruiter_headers)
        _, student_headers = register(client, "job-student@example.com")
        response = client.post(
            f"{API}/jobs",
            json={
                "company_id": company["id"],
                "title": "Fake Job",
                "description": "A sufficiently long description for validation purposes.",
                "skills": [{"skill_name": "Python"}],
            },
            headers=student_headers,
        )
        assert response.status_code == 403

    def test_cannot_create_job_for_someone_elses_company(self, client):
        _, owner_headers = recruiter(client, "company-owner@example.com")
        company = create_company(client, owner_headers)
        _, other_headers = recruiter(client, "company-other@example.com")
        response = client.post(
            f"{API}/jobs",
            json={
                "company_id": company["id"],
                "title": "Unauthorized Job",
                "description": "A sufficiently long description for validation purposes.",
                "skills": [{"skill_name": "Python"}],
            },
            headers=other_headers,
        )
        assert response.status_code == 403

    def test_other_recruiter_cannot_edit_or_delete_job(self, client):
        _, owner_headers = recruiter(client, "job-owner@example.com")
        company = create_company(client, owner_headers)
        job = create_job(client, owner_headers, company["id"])
        _, other_headers = recruiter(client, "job-other@example.com")
        assert (
            client.put(
                f"{API}/jobs/{job['id']}", json={"title": "Hijacked Job"}, headers=other_headers
            ).status_code
            == 403
        )
        assert client.delete(f"{API}/jobs/{job['id']}", headers=other_headers).status_code == 403

    def test_job_search_filters_and_sorting(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers, name="Searchable Co")
        create_job(
            client,
            headers,
            company["id"],
            title="Remote Python Engineer",
            skills=["Python", "Django"],
            salary_min=90000,
            salary_max=120000,
            is_remote=True,
            location="Remote",
        )
        create_job(
            client,
            headers,
            company["id"],
            title="Onsite Data Engineer",
            skills=["SQL", "Spark"],
            salary_min=60000,
            salary_max=80000,
            is_remote=False,
            location="Berlin, Germany",
        )
        assert client.get(f"{API}/jobs?q=python").json()["total"] == 1
        assert client.get(f"{API}/jobs?location=berlin").json()["total"] == 1
        assert client.get(f"{API}/jobs?remote=true").json()["total"] == 1
        assert client.get(f"{API}/jobs?skills=spark").json()["total"] == 1
        by_salary = client.get(f"{API}/jobs?sort=salary").json()["items"]
        assert by_salary[0]["title"] == "Remote Python Engineer"
        assert client.get(f"{API}/jobs?employment_type=part_time").json()["total"] == 0

    def test_saved_jobs_flow(self, client):
        _, recruiter_headers = recruiter(client)
        company = create_company(client, recruiter_headers)
        job = create_job(client, recruiter_headers, company["id"])
        _, student_headers = register(client, "saver@example.com")

        saved = client.post(f"{API}/jobs/{job['id']}/save", headers=student_headers)
        assert saved.status_code == 200
        listed = client.get(f"{API}/jobs/saved", headers=student_headers)
        assert listed.status_code == 200
        assert listed.json()["total"] == 1
        assert listed.json()["items"][0]["is_saved"] is True

        unsaved = client.delete(f"{API}/jobs/{job['id']}/save", headers=student_headers)
        assert unsaved.status_code == 200
        assert client.get(f"{API}/jobs/saved", headers=student_headers).json()["total"] == 0

    def test_recruiter_job_list_and_draft_visibility(self, client):
        _, headers = recruiter(client)
        company = create_company(client, headers)
        draft = create_job(client, headers, company["id"], title="Draft Role", publish=False)
        published = create_job(client, headers, company["id"], title="Live Role")
        mine = client.get(f"{API}/jobs/mine", headers=headers)
        assert mine.status_code == 200
        assert mine.json()["total"] == 2
        filtered = client.get(f"{API}/jobs/mine?status=draft", headers=headers)
        assert [item["id"] for item in filtered.json()["items"]] == [draft["id"]]

        _, other_headers = recruiter(client, "draft-other@example.com")
        assert client.get(f"{API}/jobs/{draft['id']}", headers=other_headers).status_code == 404
        assert client.get(f"{API}/jobs/{published['id']}", headers=other_headers).status_code == 200

    def test_job_requires_authentication_for_management(self, client):
        assert client.get(f"{API}/jobs/mine").status_code == 401
        assert client.post(f"{API}/jobs").status_code == 401
