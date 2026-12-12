"""Resume upload, parsing, secure access and AI evaluation integration tests."""

from __future__ import annotations

import io
import zipfile

from pypdf import PdfWriter

from tests.helpers import (
    API,
    SAMPLE_RESUME,
    add_skills,
    apply_to_job,
    create_company,
    create_job,
    login_admin,
    register,
    update_profile,
    upload_resume,
)


def student_with_resume(client, email: str = "resume@example.com"):
    data, headers = register(client, email, full_name="Jane Doe")
    update_profile(client, headers)
    resume = upload_resume(client, headers)
    return data, headers, resume


class TestResumeUpload:
    def test_upload_parses_and_lists_resume(self, client):
        _, headers, resume = student_with_resume(client)
        assert resume["filename"] == "resume.txt"
        assert resume["status"] == "parsed"
        assert resume["is_primary"] is True
        assert resume["mime_type"] == "text/plain"
        assert "Python" in resume["parsed_data"]["skills"]
        assert resume["parsed_data"]["email"] == "jane.doe@example.com"
        assert "EXPERIENCE" in resume["raw_text"]

        listing = client.get(f"{API}/resumes", headers=headers)
        assert listing.status_code == 200
        assert len(listing.json()) == 1
        assert listing.json()[0]["id"] == resume["id"]

        detail = client.get(f"{API}/resumes/{resume['id']}", headers=headers)
        assert detail.status_code == 200
        assert detail.json()["parsed_data"]["experience"]

    def test_download_returns_original_bytes(self, client):
        _, headers, resume = student_with_resume(client)
        response = client.get(f"{API}/resumes/{resume['id']}/download", headers=headers)
        assert response.status_code == 200
        assert response.text == SAMPLE_RESUME
        assert "attachment" in response.headers["content-disposition"]

    def test_primary_resume_rotation_and_deletion(self, client):
        _, headers, first = student_with_resume(client)
        second = upload_resume(client, headers, filename="second.txt")
        assert first["is_primary"] is True
        assert second["is_primary"] is False

        promoted = client.put(f"{API}/resumes/{second['id']}/primary", headers=headers)
        assert promoted.status_code == 200
        assert promoted.json()["is_primary"] is True
        assert client.get(f"{API}/resumes/{first['id']}", headers=headers).json()["is_primary"] is False

        deleted = client.delete(f"{API}/resumes/{second['id']}", headers=headers)
        assert deleted.status_code == 200
        remaining = client.get(f"{API}/resumes", headers=headers).json()
        assert len(remaining) == 1
        assert remaining[0]["is_primary"] is True

    def test_reparse_endpoint(self, client):
        _, headers, resume = student_with_resume(client)
        response = client.post(f"{API}/resumes/{resume['id']}/parse", headers=headers)
        assert response.status_code == 200
        assert response.json()["status"] == "parsed"

    def test_upload_with_sync_skills_form(self, client):
        _, headers = register(client, "resume-sync@example.com")
        response = client.post(
            f"{API}/resumes",
            files={"file": ("resume.txt", SAMPLE_RESUME.encode("utf-8"), "text/plain")},
            data={"sync_skills": "true"},
            headers=headers,
        )
        assert response.status_code == 201, response.text
        skills = client.get(f"{API}/students/me/skills", headers=headers).json()
        assert len(skills) >= 5
        names = {item["skill"]["name"] for item in skills}
        assert {"Python", "SQL", "Docker"}.issubset(names)

    def test_sync_skills_endpoint(self, client):
        _, headers, resume = student_with_resume(client)
        response = client.post(f"{API}/resumes/{resume['id']}/sync-skills", headers=headers)
        assert response.status_code == 200
        assert "new skill" in response.json()["message"]
        assert len(client.get(f"{API}/students/me/skills", headers=headers).json()) >= 5

        again = client.post(f"{API}/resumes/{resume['id']}/sync-skills", headers=headers)
        assert again.status_code == 200
        assert again.json()["message"].startswith("0 new skill")

    def test_upload_validations(self, client):
        _, headers = register(client, "resume-invalid@example.com")
        bad_extension = client.post(
            f"{API}/resumes",
            files={"file": ("payload.exe", b"MZ...", "application/octet-stream")},
            headers=headers,
        )
        assert bad_extension.status_code == 422

        empty = client.post(
            f"{API}/resumes",
            files={"file": ("empty.txt", b"", "text/plain")},
            headers=headers,
        )
        assert empty.status_code == 422
        assert "empty" in empty.json()["detail"].lower()

        tiny = client.post(
            f"{API}/resumes",
            files={"file": ("tiny.txt", b"Too short", "text/plain")},
            headers=headers,
        )
        assert tiny.status_code == 422

        fake_pdf = client.post(
            f"{API}/resumes",
            files={"file": ("fake.pdf", b"this is not a pdf", "application/pdf")},
            headers=headers,
        )
        assert fake_pdf.status_code == 422
        assert "pdf" in fake_pdf.json()["detail"].lower()

    def test_rejects_invalid_docx_and_zip_bombs(self, client):
        _, headers = register(client, "resume-docx@example.com")

        fake_docx = client.post(
            f"{API}/resumes",
            files={"file": ("fake.docx", b"PK\x03\x04garbage", "application/vnd.openxmlformats")},
            headers=headers,
        )
        assert fake_docx.status_code == 422
        assert "docx" in fake_docx.json()["detail"].lower()

        missing_parts = io.BytesIO()
        with zipfile.ZipFile(missing_parts, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("word/document.xml", "<w:document>hello</w:document>")
        invalid = client.post(
            f"{API}/resumes",
            files={"file": ("partial.docx", missing_parts.getvalue(), "application/vnd.openxmlformats")},
            headers=headers,
        )
        assert invalid.status_code == 422

        bomb = io.BytesIO()
        with zipfile.ZipFile(bomb, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("[Content_Types].xml", "<Types/>")
            archive.writestr("word/document.xml", "A" * (2 * 1024 * 1024))
        suspicious = client.post(
            f"{API}/resumes",
            files={"file": ("bomb.docx", bomb.getvalue(), "application/vnd.openxmlformats")},
            headers=headers,
        )
        assert suspicious.status_code == 422
        assert "compression" in suspicious.json()["detail"].lower()

        assert client.get(f"{API}/resumes", headers=headers).json() == []

    def test_rejects_pdf_with_too_many_pages(self, client):
        _, headers = register(client, "resume-pages@example.com")
        writer = PdfWriter()
        for _ in range(21):
            writer.add_blank_page(width=612, height=792)
        buffer = io.BytesIO()
        writer.write(buffer)

        response = client.post(
            f"{API}/resumes",
            files={"file": ("many.pdf", buffer.getvalue(), "application/pdf")},
            headers=headers,
        )
        assert response.status_code == 422
        assert "too many pages" in response.json()["detail"].lower()

    def test_extracted_text_is_capped(self, client):
        _, headers = register(client, "resume-large-text@example.com")
        long_text = ("Experience with Python, SQL and Docker. " * 8000)[:250_000]
        response = client.post(
            f"{API}/resumes",
            files={"file": ("large.txt", long_text.encode("utf-8"), "text/plain")},
            headers=headers,
        )
        assert response.status_code == 201, response.text
        assert len(response.json()["raw_text"]) == 200_000

    def test_filename_is_sanitized(self, client):
        _, headers = register(client, "resume-name@example.com")
        response = client.post(
            f"{API}/resumes",
            files={"file": ("../../evil.txt", SAMPLE_RESUME.encode("utf-8"), "text/plain")},
            headers=headers,
        )
        assert response.status_code == 201
        assert response.json()["filename"] == "evil.txt"

    def test_students_cannot_access_other_resumes(self, client):
        _, owner_headers, resume = student_with_resume(client, "owner-resume@example.com")
        _, other_headers = register(client, "other-resume@example.com")
        assert client.get(f"{API}/resumes/{resume['id']}", headers=other_headers).status_code == 403
        assert client.delete(f"{API}/resumes/{resume['id']}", headers=other_headers).status_code == 403
        assert client.post(f"{API}/resumes/{resume['id']}/parse", headers=other_headers).status_code == 403


class TestResumeAnalysis:
    def test_analyze_without_job_returns_bounded_scores(self, client):
        _, headers, resume = student_with_resume(client)
        response = client.post(f"{API}/resumes/{resume['id']}/analyze", json={}, headers=headers)
        assert response.status_code == 200, response.text
        data = response.json()
        for key in (
            "overall_score",
            "ats_score",
            "keyword_match_score",
            "completeness_score",
            "impact_score",
        ):
            assert 0 <= data[key] <= 100
        assert data["job_id"] is None
        assert data["provider"] == "local"
        assert data["summary"]
        assert data["strengths"]
        assert data["suggestions"]

    def test_analyze_against_job_and_list_history(self, client):
        _, headers, resume = student_with_resume(client)
        _, recruiter_headers = register(client, "analysis-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Analysis Co")
        job = create_job(
            client,
            recruiter_headers,
            company["id"],
            title="Python Engineer",
            skills=["Python", "Kubernetes", "Docker"],
        )
        response = client.post(
            f"{API}/resumes/{resume['id']}/analyze",
            json={"job_id": job["id"]},
            headers=headers,
        )
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["job_id"] == job["id"]
        assert data["keyword_match_score"] < 100

        history = client.get(f"{API}/resumes/{resume['id']}/analyses", headers=headers)
        assert history.status_code == 200
        assert len(history.json()) == 1

    def test_analyze_requires_parsed_resume(self, client):
        _, headers, resume = student_with_resume(client)
        from app.db.session import SessionLocal
        from app.models.resume import Resume

        with SessionLocal() as db:
            record = db.get(Resume, resume["id"])
            record.raw_text = None
            db.commit()

        response = client.post(f"{API}/resumes/{resume['id']}/analyze", json={}, headers=headers)
        assert response.status_code == 422
        assert "parse" in response.json()["detail"].lower()

    def test_analyze_unknown_job_404(self, client):
        _, headers, resume = student_with_resume(client)
        response = client.post(
            f"{API}/resumes/{resume['id']}/analyze",
            json={"job_id": "00000000-0000-0000-0000-000000000000"},
            headers=headers,
        )
        assert response.status_code == 404


class TestResumeAccessControl:
    def test_recruiter_access_requires_application_relationship(self, client):
        _, student_headers, resume = student_with_resume(client, "access-student@example.com")
        _, recruiter_headers = register(client, "access-recruiter@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Access Co")
        job = create_job(client, recruiter_headers, company["id"], title="Access Role", skills=["Python"])

        before = client.get(f"{API}/resumes/{resume['id']}", headers=recruiter_headers)
        assert before.status_code == 403

        apply_to_job(client, student_headers, job["id"], resume_id=resume["id"])
        after = client.get(f"{API}/resumes/{resume['id']}", headers=recruiter_headers)
        assert after.status_code == 200
        download = client.get(f"{API}/resumes/{resume['id']}/download", headers=recruiter_headers)
        assert download.status_code == 200

        _, other_recruiter = register(client, "other-access@example.com", role="recruiter")
        assert client.get(f"{API}/resumes/{resume['id']}", headers=other_recruiter).status_code == 403

    def test_admin_can_access_any_resume(self, client):
        _, _, resume = student_with_resume(client, "admin-resume@example.com")
        admin_headers = login_admin(client)
        response = client.get(f"{API}/resumes/{resume['id']}", headers=admin_headers)
        assert response.status_code == 200
        assert client.get(f"{API}/resumes/{resume['id']}/download", headers=admin_headers).status_code == 200

    def test_resume_without_raw_text_cannot_be_analyzed_by_recruiter(self, client):
        _, student_headers, resume = student_with_resume(client, "no-text@example.com")
        _, recruiter_headers = register(client, "no-text-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="NoText Co")
        job = create_job(client, recruiter_headers, company["id"], title="NoText Role", skills=["Python"])
        apply_to_job(client, student_headers, job["id"], resume_id=resume["id"])
        response = client.post(
            f"{API}/resumes/{resume['id']}/analyze",
            json={"job_id": job["id"]},
            headers=recruiter_headers,
        )
        assert response.status_code == 403

    def test_anonymous_cannot_access_resumes(self, client):
        _, _, resume = student_with_resume(client, "anon-resume@example.com")
        assert client.get(f"{API}/resumes/{resume['id']}").status_code == 401
        assert client.get(f"{API}/resumes/{resume['id']}/download").status_code == 401


class TestResumeProfileIntegration:
    def test_resume_skills_feed_recommendations(self, client):
        _, headers, resume = student_with_resume(client, "recommend-input@example.com")
        client.post(f"{API}/resumes/{resume['id']}/sync-skills", headers=headers)
        add_skills(client, headers, [("FastAPI", 4)])

        _, recruiter_headers = register(client, "recommend-r@example.com", role="recruiter")
        company = create_company(client, recruiter_headers, name="Recommend Co")
        create_job(
            client,
            recruiter_headers,
            company["id"],
            title="Backend Python Developer",
            skills=["Python", "FastAPI", "PostgreSQL"],
        )
        response = client.get(f"{API}/recommendations/jobs", headers=headers)
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["generated_for"] == "resume"
        assert data["items"]
        assert data["items"][0]["score"] > 0
        assert "Python" in data["items"][0]["matched_skills"]
