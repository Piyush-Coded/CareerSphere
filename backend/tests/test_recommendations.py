"""Job recommendations and skill-gap integration tests."""

from __future__ import annotations

from tests.helpers import (
    API,
    add_skills,
    apply_to_job,
    create_company,
    create_job,
    register,
    update_profile,
)


def job_world(client):
    """Recruiter with two published jobs and a matching student."""
    _, recruiter_headers = register(
        client, "rec-recommend@example.com", role="recruiter", full_name="Riley Recruiter"
    )
    company = create_company(client, recruiter_headers, name="Recommendation Labs")
    strong = create_job(
        client,
        recruiter_headers,
        company["id"],
        title="Python Backend Engineer",
        skills=["Python", "FastAPI", "SQL", "Docker"],
        salary_min=70000,
        salary_max=100000,
        is_remote=True,
    )
    unrelated = create_job(
        client,
        recruiter_headers,
        company["id"],
        title="Graphic Designer",
        skills=["Figma", "Illustration", "Branding"],
        location="Paris, France",
        is_remote=False,
    )
    student_data, student_headers = register(client, "student-recommend@example.com")
    update_profile(client, student_headers, location="Berlin, Germany")
    return {
        "recruiter_headers": recruiter_headers,
        "company": company,
        "strong": strong,
        "unrelated": unrelated,
        "student_data": student_data,
        "student_headers": student_headers,
    }


class TestRecommendations:
    def test_ranks_matching_job_first(self, client):
        ctx = job_world(client)
        add_skills(
            client,
            ctx["student_headers"],
            [("Python", 5), ("FastAPI", 4), ("SQL", 4), ("Docker", 3)],
        )
        response = client.get(f"{API}/recommendations/jobs", headers=ctx["student_headers"])
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["generated_for"] == "profile"
        assert [item["job"]["title"] for item in data["items"]][0] == "Python Backend Engineer"
        top = data["items"][0]
        assert top["score"] > data["items"][1]["score"]
        assert {"Python", "FastAPI", "SQL", "Docker"}.issubset(set(top["matched_skills"]))
        assert top["missing_skills"] == []
        assert top["reasons"]

    def test_missing_required_skills_reported(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"], [("Python", 4)])
        data = client.get(f"{API}/recommendations/jobs", headers=ctx["student_headers"]).json()
        top = next(item for item in data["items"] if item["job"]["id"] == ctx["strong"]["id"])
        assert {"FastAPI", "SQL", "Docker"}.issubset(set(top["missing_skills"]))

    def test_applied_jobs_hidden_unless_requested(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"])
        apply_to_job(client, ctx["student_headers"], ctx["strong"]["id"])

        default = client.get(f"{API}/recommendations/jobs", headers=ctx["student_headers"]).json()
        assert ctx["strong"]["id"] not in {item["job"]["id"] for item in default["items"]}

        included = client.get(
            f"{API}/recommendations/jobs?include_applied=true",
            headers=ctx["student_headers"],
        ).json()
        assert ctx["strong"]["id"] in {item["job"]["id"] for item in included["items"]}

    def test_draft_jobs_excluded(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"])
        draft = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Secret Draft",
            skills=["Python"],
            publish=False,
        )
        data = client.get(f"{API}/recommendations/jobs", headers=ctx["student_headers"]).json()
        assert draft["id"] not in {item["job"]["id"] for item in data["items"]}

    def test_limit_is_validated(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"])
        assert (
            client.get(f"{API}/recommendations/jobs?limit=0", headers=ctx["student_headers"]).status_code
            == 422
        )
        assert (
            client.get(f"{API}/recommendations/jobs?limit=31", headers=ctx["student_headers"]).status_code
            == 422
        )

    def test_empty_marketplace_returns_empty_list(self, client):
        _, headers = register(client, "empty-market@example.com")
        update_profile(client, headers)
        add_skills(client, headers)
        response = client.get(f"{API}/recommendations/jobs", headers=headers)
        assert response.status_code == 200
        assert response.json()["items"] == []

    def test_single_job_score_endpoint(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"], [("Python", 4), ("FastAPI", 4), ("SQL", 4)])
        response = client.get(
            f"{API}/recommendations/jobs/{ctx['strong']['id']}/score",
            headers=ctx["student_headers"],
        )
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["job"]["id"] == ctx["strong"]["id"]
        assert 0 < data["score"] <= 100
        assert "Docker" in data["missing_skills"]

    def test_single_job_score_rejects_draft(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"])
        draft = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Draft Score",
            skills=["Python"],
            publish=False,
        )
        response = client.get(
            f"{API}/recommendations/jobs/{draft['id']}/score", headers=ctx["student_headers"]
        )
        assert response.status_code == 404

    def test_recommendations_require_student_role(self, client):
        ctx = job_world(client)
        assert client.get(f"{API}/recommendations/jobs", headers=ctx["recruiter_headers"]).status_code == 403
        assert client.get(f"{API}/recommendations/jobs").status_code == 401


class TestSkillGap:
    def test_gap_classification_and_learning_plan(self, client):
        ctx = job_world(client)
        add_skills(
            client,
            ctx["student_headers"],
            [("Python", 4), ("SQL", 2), ("Docker", 1)],
        )
        response = client.get(
            f"{API}/recommendations/skill-gap/{ctx['strong']['id']}",
            headers=ctx["student_headers"],
        )
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["job_id"] == ctx["strong"]["id"]
        assert data["job_title"] == "Python Backend Engineer"
        assert data["company_name"] == "Recommendation Labs"
        assert 0 <= data["readiness_score"] <= 100

        matched = {item["name"] for item in data["matched"]}
        weak = {item["name"] for item in data["weak"]}
        missing = {item["name"] for item in data["missing"]}
        assert "Python" in matched
        assert "SQL" in weak
        assert "FastAPI" in missing

        plan_skills = {item["skill"] for item in data["learning_plan"]}
        assert plan_skills == {"SQL", "Docker", "FastAPI"}
        for item in data["learning_plan"]:
            assert item["target_proficiency"] > item["current_proficiency"]
            assert item["estimated_weeks"] > 0
            assert item["resources"]
        assert data["summary"]

    def test_full_match_has_empty_plan(self, client):
        ctx = job_world(client)
        add_skills(
            client,
            ctx["student_headers"],
            [("Python", 5), ("FastAPI", 4), ("SQL", 4), ("Docker", 4)],
        )
        data = client.get(
            f"{API}/recommendations/skill-gap/{ctx['strong']['id']}",
            headers=ctx["student_headers"],
        ).json()
        assert data["learning_plan"] == []
        assert data["readiness_score"] == 100

    def test_skill_gap_rejects_draft_job(self, client):
        ctx = job_world(client)
        add_skills(client, ctx["student_headers"])
        draft = create_job(
            client,
            ctx["recruiter_headers"],
            ctx["company"]["id"],
            title="Draft Gap",
            skills=["Python"],
            publish=False,
        )
        assert (
            client.get(
                f"{API}/recommendations/skill-gap/{draft['id']}",
                headers=ctx["student_headers"],
            ).status_code
            == 404
        )

    def test_skill_gap_requires_student(self, client):
        ctx = job_world(client)
        assert (
            client.get(
                f"{API}/recommendations/skill-gap/{ctx['strong']['id']}",
                headers=ctx["recruiter_headers"],
            ).status_code
            == 403
        )
