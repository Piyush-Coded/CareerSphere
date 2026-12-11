"""Student profile, education, experience and skills integration tests."""

from __future__ import annotations

from tests.helpers import API, add_skills, login_admin, register, update_profile


class TestProfileBasics:
    def test_new_student_profile_is_created_lazily(self, client):
        _, headers = register(client, "fresh@example.com", full_name="Fresh Student")
        response = client.get(f"{API}/students/me/profile", headers=headers)
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["user_id"]
        assert data["full_name"] == "Fresh Student"
        assert data["email"] == "fresh@example.com"
        assert data["profile_completeness"] == 0
        assert data["education"] == []
        assert data["experience"] == []
        assert data["skills"] == []

    def test_update_profile_fields_and_completeness(self, client):
        _, headers = register(client, "update@example.com")
        data = update_profile(
            client,
            headers,
            headline="Platform engineer",
            bio="I build reliable Python services and care about developer experience.",
            location="Lisbon, Portugal",
            current_title="Senior Software Engineer",
            years_experience=5.5,
            education_level="Master's degree",
        )
        assert data["headline"] == "Platform engineer"
        assert data["location"] == "Lisbon, Portugal"
        assert data["years_experience"] == 5.5
        assert data["profile_completeness"] == 62
        assert data["skills"] == []

    def test_skills_change_profile_completeness_and_return_links(self, client):
        _, headers = register(client, "skills@example.com")
        update_profile(client, headers)
        add_skills(client, headers, [("Python", 4), ("SQL", 3), ("Docker", 2)])
        data = client.get(f"{API}/students/me/profile", headers=headers).json()
        assert len(data["skills"]) == 3
        python = next(item for item in data["skills"] if item["skill"]["name"] == "Python")
        assert python["proficiency"] == 4
        assert data["profile_completeness"] == 75

    def test_partial_update_with_explicit_nulls(self, client):
        _, headers = register(client, "partial@example.com")
        update_profile(client, headers)
        response = client.put(
            f"{API}/students/me/profile",
            json={"headline": None, "bio": None},
            headers=headers,
        )
        assert response.status_code == 200
        assert response.json()["headline"] is None
        assert response.json()["bio"] is None

    def test_recruiter_cannot_open_student_profile_endpoint(self, client):
        _, headers = register(client, "recruiter-profile@example.com", role="recruiter")
        response = client.get(f"{API}/students/me/profile", headers=headers)
        assert response.status_code == 403

    def test_public_profile_visible_to_recruiter_and_admin(self, client):
        student_data, _ = register(client, "public@example.com", full_name="Public Student")
        student_id = student_data["user"]["id"]
        update_profile(client, {"Authorization": f"Bearer {student_data['access_token']}"})

        _, recruiter_headers = register(client, "viewer@example.com", role="recruiter")
        recruiter_view = client.get(f"{API}/students/{student_id}/profile", headers=recruiter_headers)
        assert recruiter_view.status_code == 200
        assert recruiter_view.json()["full_name"] == "Public Student"

        admin_headers = login_admin(client)
        admin_view = client.get(f"{API}/students/{student_id}/profile", headers=admin_headers)
        assert admin_view.status_code == 200

    def test_public_profile_rejects_other_students(self, client):
        student_data, _ = register(client, "one@example.com")
        _, other_headers = register(client, "two@example.com")
        response = client.get(f"{API}/students/{student_data['user']['id']}/profile", headers=other_headers)
        assert response.status_code == 403

    def test_public_profile_missing_returns_404(self, client):
        _, headers = register(client, "missing-profile@example.com", role="recruiter")
        response = client.get(f"{API}/students/00000000-0000-0000-0000-000000000000/profile", headers=headers)
        assert response.status_code == 404


class TestEducation:
    def test_education_crud(self, client):
        _, headers = register(client, "education@example.com")
        created = client.post(
            f"{API}/students/me/education",
            json={
                "institution": "Example University",
                "degree": "B.Sc. Computer Science",
                "field_of_study": "Computer Science",
                "start_year": 2019,
                "end_year": 2023,
                "grade": "1.5",
            },
            headers=headers,
        )
        assert created.status_code == 201, created.text
        education_id = created.json()["id"]

        updated = client.put(
            f"{API}/students/me/education/{education_id}",
            json={"grade": "1.3", "description": "Focus on distributed systems."},
            headers=headers,
        )
        assert updated.status_code == 200
        assert updated.json()["grade"] == "1.3"

        listed = client.get(f"{API}/students/me/profile", headers=headers).json()
        assert len(listed["education"]) == 1

        deleted = client.delete(f"{API}/students/me/education/{education_id}", headers=headers)
        assert deleted.status_code == 200
        assert client.get(f"{API}/students/me/profile", headers=headers).json()["education"] == []

    def test_education_rejects_reversed_years(self, client):
        _, headers = register(client, "education2@example.com")
        response = client.post(
            f"{API}/students/me/education",
            json={
                "institution": "Example University",
                "degree": "B.Sc. Computer Science",
                "start_year": 2023,
                "end_year": 2019,
            },
            headers=headers,
        )
        assert response.status_code == 422

    def test_education_ownership_is_enforced(self, client):
        _, first_headers = register(client, "edu-owner@example.com")
        _, second_headers = register(client, "edu-other@example.com")
        created = client.post(
            f"{API}/students/me/education",
            json={"institution": "Example University", "degree": "B.Sc. Computer Science"},
            headers=first_headers,
        ).json()
        response = client.delete(f"{API}/students/me/education/{created['id']}", headers=second_headers)
        assert response.status_code == 404


class TestExperience:
    def test_experience_crud(self, client):
        _, headers = register(client, "experience@example.com")
        created = client.post(
            f"{API}/students/me/experience",
            json={
                "company": "Example GmbH",
                "title": "Software Engineer",
                "start_date": "2022-01-01",
                "is_current": True,
                "description": "Built APIs and improved reliability.",
            },
            headers=headers,
        )
        assert created.status_code == 201, created.text
        experience_id = created.json()["id"]

        updated = client.put(
            f"{API}/students/me/experience/{experience_id}",
            json={"is_current": False, "end_date": "2024-06-30"},
            headers=headers,
        )
        assert updated.status_code == 200
        assert updated.json()["is_current"] is False

        listed = client.get(f"{API}/students/me/profile", headers=headers).json()
        assert listed["experience"][0]["company"] == "Example GmbH"

        deleted = client.delete(f"{API}/students/me/experience/{experience_id}", headers=headers)
        assert deleted.status_code == 200

    def test_current_role_cannot_have_end_date(self, client):
        _, headers = register(client, "experience2@example.com")
        response = client.post(
            f"{API}/students/me/experience",
            json={
                "company": "Example",
                "title": "Engineer",
                "start_date": "2022-01-01",
                "end_date": "2023-01-01",
                "is_current": True,
            },
            headers=headers,
        )
        assert response.status_code == 422

    def test_reversed_dates_rejected(self, client):
        _, headers = register(client, "experience3@example.com")
        response = client.post(
            f"{API}/students/me/experience",
            json={
                "company": "Example",
                "title": "Engineer",
                "start_date": "2024-01-01",
                "end_date": "2023-01-01",
            },
            headers=headers,
        )
        assert response.status_code == 422


class TestSkills:
    def test_add_update_delete_skill(self, client):
        _, headers = register(client, "skill-crud@example.com")
        created = client.post(
            f"{API}/students/me/skills",
            json={"skill_name": "python", "proficiency": 3, "years_experience": 2},
            headers=headers,
        )
        assert created.status_code == 200, created.text
        data = created.json()
        assert data["skill"]["name"] == "Python"
        skill_id = data["skill"]["id"]

        updated = client.put(
            f"{API}/students/me/skills/{skill_id}",
            json={"proficiency": 5, "years_experience": 4},
            headers=headers,
        )
        assert updated.status_code == 200
        assert updated.json()["proficiency"] == 5

        listed = client.get(f"{API}/students/me/skills", headers=headers)
        assert listed.status_code == 200
        assert len(listed.json()) == 1

        deleted = client.delete(f"{API}/students/me/skills/{skill_id}", headers=headers)
        assert deleted.status_code == 200
        assert client.get(f"{API}/students/me/skills", headers=headers).json() == []

    def test_adding_same_skill_updates_existing_link(self, client):
        _, headers = register(client, "skill-upsert@example.com")
        first = client.post(
            f"{API}/students/me/skills",
            json={"skill_name": "Docker", "proficiency": 2, "years_experience": 1},
            headers=headers,
        ).json()
        second = client.post(
            f"{API}/students/me/skills",
            json={"skill_name": "docker", "proficiency": 4, "years_experience": 3},
            headers=headers,
        ).json()
        assert first["skill"]["id"] == second["skill"]["id"]
        assert second["proficiency"] == 4
        assert len(client.get(f"{API}/students/me/skills", headers=headers).json()) == 1

    def test_skill_validation(self, client):
        _, headers = register(client, "skill-validation@example.com")
        response = client.post(
            f"{API}/students/me/skills",
            json={"skill_name": "", "proficiency": 9},
            headers=headers,
        )
        assert response.status_code == 422

    def test_other_student_cannot_view_private_skills(self, client):
        first_data, _ = register(client, "skill-owner@example.com")
        _, second_headers = register(client, "skill-other@example.com")
        response = client.get(f"{API}/students/{first_data['user']['id']}/skills", headers=second_headers)
        assert response.status_code == 403

    def test_recruiter_can_view_student_skills(self, client):
        student_data, student_headers = register(client, "skill-public@example.com")
        add_skills(client, student_headers, [("Python", 4), ("SQL", 3)])
        _, recruiter_headers = register(client, "skill-recruiter@example.com", role="recruiter")
        response = client.get(
            f"{API}/students/{student_data['user']['id']}/skills", headers=recruiter_headers
        )
        assert response.status_code == 200
        assert len(response.json()) == 2

    def test_skill_filter(self, client):
        student_data, student_headers = register(client, "skill-filter@example.com")
        add_skills(client, student_headers, [("Python", 4), ("SQL", 3)])
        _, recruiter_headers = register(client, "skill-filter-r@example.com", role="recruiter")
        response = client.get(
            f"{API}/students/{student_data['user']['id']}/skills?q=py", headers=recruiter_headers
        )
        assert response.status_code == 200
        assert [item["skill"]["name"] for item in response.json()] == ["Python"]

    def test_skill_catalogue_is_public_and_filterable(self, client):
        _, headers = register(client, "catalogue@example.com")
        add_skills(client, headers, [("FastAPI", 4), ("PostgreSQL", 3)])
        listing = client.get(f"{API}/skills?q=post")
        assert listing.status_code == 200
        assert [item["name"] for item in listing.json()] == ["PostgreSQL"]
        assert client.get(f"{API}/skills?limit=1").status_code == 200
