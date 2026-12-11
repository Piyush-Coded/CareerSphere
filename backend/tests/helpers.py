"""Reusable API helpers for integration tests."""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.enums import UserRole
from app.models.user import User

API = "/api/v1"
DEFAULT_PASSWORD = "ValidPass123"


def register(
    client: TestClient,
    email: str,
    role: str = "student",
    password: str = DEFAULT_PASSWORD,
    full_name: str = "Test User",
) -> tuple[dict[str, Any], dict[str, str]]:
    response = client.post(
        f"{API}/auth/register",
        json={"email": email, "password": password, "full_name": full_name, "role": role},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return data, {"Authorization": f"Bearer {data['access_token']}"}


def login(client: TestClient, email: str, password: str = DEFAULT_PASSWORD) -> dict[str, Any]:
    response = client.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def make_admin(email: str = "admin@test.dev") -> dict[str, str]:
    with SessionLocal() as db:
        user = User(
            email=email,
            full_name="Admin Tester",
            hashed_password=hash_password(DEFAULT_PASSWORD),
            role=UserRole.ADMIN,
            is_verified=True,
        )
        db.add(user)
        db.commit()
    # Login happens with a separate client call by the test to obtain a token.
    return {"email": email, "password": DEFAULT_PASSWORD}


def login_admin(client: TestClient) -> dict[str, str]:
    make_admin()
    data = login(client, "admin@test.dev")
    return auth_headers(data["access_token"])


def create_company(client: TestClient, headers: dict[str, str], name: str = "Acme Test Co") -> dict:
    response = client.post(
        f"{API}/companies",
        json={
            "name": name,
            "tagline": "We test things",
            "description": "A company created by the automated test suite.",
            "industry": "Software",
            "company_size": "11-50",
            "location": "Berlin, Germany",
            "website": "https://acme.example.com",
        },
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_job(
    client: TestClient,
    headers: dict[str, str],
    company_id: str,
    title: str = "Backend Engineer",
    skills: list[str] | None = None,
    publish: bool = True,
    **overrides,
) -> dict:
    payload = {
        "company_id": company_id,
        "title": title,
        "description": (
            "Build reliable services and APIs for our customers. Work with a collaborative team "
            "on meaningful product problems and improve system reliability."
        ),
        "responsibilities": "Design APIs, write tests, review code and operate services.",
        "requirements": "Python, SQL, APIs, testing and clear communication.",
        "location": "Berlin, Germany",
        "is_remote": True,
        "employment_type": "full_time",
        "experience_level": "mid",
        "salary_min": 60000,
        "salary_max": 90000,
        "currency": "EUR",
        "skills": [
            {"skill_name": name, "is_required": True, "weight": 1.0}
            for name in (skills if skills is not None else ["Python", "SQL", "Docker"])
        ],
    }
    payload.update(overrides)
    response = client.post(f"{API}/jobs", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    job = response.json()
    if publish:
        publish_response = client.patch(
            f"{API}/jobs/{job['id']}/status", json={"status": "published"}, headers=headers
        )
        assert publish_response.status_code == 200, publish_response.text
        job = publish_response.json()
    return job


def update_profile(client: TestClient, headers: dict[str, str], **overrides) -> dict:
    payload = {
        "headline": "Backend engineer focused on reliable APIs",
        "bio": (
            "I build Python services with FastAPI and PostgreSQL. I have shipped production APIs, "
            "improved latency and mentored teammates."
        ),
        "location": "Berlin, Germany",
        "linkedin_url": "https://linkedin.com/in/testuser",
        "github_url": "https://github.com/testuser",
        "current_title": "Software Engineer",
        "years_experience": 3.0,
        "education_level": "Bachelor's degree",
    }
    payload.update(overrides)
    response = client.put(f"{API}/students/me/profile", json=payload, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def add_skills(
    client: TestClient,
    headers: dict[str, str],
    skills: list[tuple[str, int]] | None = None,
) -> None:
    for name, proficiency in skills or [("Python", 4), ("SQL", 4), ("Docker", 3), ("FastAPI", 4)]:
        response = client.post(
            f"{API}/students/me/skills",
            json={"skill_name": name, "proficiency": proficiency, "years_experience": 2},
            headers=headers,
        )
        assert response.status_code == 200, response.text


SAMPLE_RESUME = """JANE DOE
Software Engineer
Berlin, Germany | jane.doe@example.com | +49 30 555 0101
linkedin.com/in/janedoe | github.com/janedoe

SUMMARY
Software engineer with 3 years of experience building Python APIs and React interfaces.
Focused on reliable systems, measurable performance and accessible user experiences.

SKILLS
Python, SQL, FastAPI, PostgreSQL, Docker, React, TypeScript, Git

EXPERIENCE
Software Engineer | Example GmbH | Jan 2022 - Present
- Built FastAPI services used by 15,000 customers, reducing p95 latency by 40%.
- Automated deployment checks with Docker and CI, cutting release time by 30%.

EDUCATION
B.Sc. Computer Science | Example University | 2018 - 2021

PROJECTS
Job matching service: hybrid skill and text similarity recommender used by 200 beta users.

CERTIFICATIONS
AWS Cloud Practitioner
"""


def upload_resume(
    client: TestClient,
    headers: dict[str, str],
    text: str = SAMPLE_RESUME,
    filename: str = "resume.txt",
) -> dict:
    response = client.post(
        f"{API}/resumes",
        files={"file": (filename, text.encode("utf-8"), "text/plain")},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def apply_to_job(
    client: TestClient,
    headers: dict[str, str],
    job_id: str,
    resume_id: str | None = None,
    cover_letter: str = "I am excited about this role and believe I am a strong fit.",
) -> dict:
    payload: dict = {"job_id": job_id, "cover_letter": cover_letter}
    if resume_id:
        payload["resume_id"] = resume_id
    response = client.post(f"{API}/applications", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()
