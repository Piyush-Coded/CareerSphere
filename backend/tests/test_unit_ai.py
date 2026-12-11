"""Unit tests for security primitives, resume intelligence and scoring."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.config import settings
from app.core.errors import RateLimitError
from app.core.rate_limit import SlidingWindowRateLimiter
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    validate_password_strength,
    verify_password,
)
from app.models.job import Job, JobSkill
from app.models.profile import Skill, StudentProfile, StudentSkill
from app.models.resume import Resume
from app.services.interview import (
    detect_category,
    evaluate_interview,
    generate_questions,
)
from app.services.resume_analyzer import analyze_resume
from app.services.resume_parser import action_verb_counts, parse_resume_text
from app.services.similarity import similarity_score, similarity_scores
from app.services.skill_gap import analyze_skill_gap
from tests.helpers import SAMPLE_RESUME


class TestPasswordSecurity:
    def test_hash_and_verify(self):
        hashed = hash_password("ValidPass123")
        assert hashed != "ValidPass123"
        assert verify_password("ValidPass123", hashed)
        assert not verify_password("WrongPass123", hashed)

    def test_verify_malformed_hash_returns_false(self):
        assert not verify_password("anything", "not-a-real-hash")

    @pytest.mark.parametrize(
        "password",
        ["short", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere"],
    )
    def test_rejects_weak_passwords(self, password):
        with pytest.raises(ValueError):
            validate_password_strength(password)

    def test_accepts_policy_compliant_password(self):
        validate_password_strength("StrongPass123")

    def test_rejects_overlong_password(self):
        with pytest.raises(ValueError):
            validate_password_strength("A1" + "a" * 130)


class TestJWT:
    def test_access_token_roundtrip(self):
        token = create_access_token("user-1", "student")
        payload = decode_token(token, "access")
        assert payload["sub"] == "user-1"
        assert payload["role"] == "student"
        assert payload["type"] == "access"

    def test_refresh_token_roundtrip(self):
        token, jti, expires_at = create_refresh_token("user-1", "student")
        payload = decode_token(token, "refresh")
        assert payload["jti"] == jti
        assert expires_at > datetime.now(UTC)

    def test_wrong_token_type_rejected(self):
        token = create_access_token("user-1", "student")
        with pytest.raises(TokenError):
            decode_token(token, "refresh")

    def test_tampered_token_rejected(self):
        token = create_access_token("user-1", "student")
        with pytest.raises(TokenError):
            decode_token(token + "x", "access")

    def test_expired_token_rejected(self):
        now = datetime.now(UTC)
        token = jwt.encode(
            {
                "sub": "user-1",
                "type": "access",
                "jti": "abc",
                "iat": int((now - timedelta(hours=2)).timestamp()),
                "exp": int((now - timedelta(hours=1)).timestamp()),
            },
            settings.secret_key,
            algorithm="HS256",
        )
        with pytest.raises(TokenError):
            decode_token(token, "access")


class TestRateLimiter:
    def test_allows_up_to_limit_then_blocks(self):
        limiter = SlidingWindowRateLimiter()
        for _ in range(3):
            limiter.check("key", limit=3)
        with pytest.raises(RateLimitError):
            limiter.check("key", limit=3)

    def test_separate_keys_are_independent(self):
        limiter = SlidingWindowRateLimiter()
        limiter.check("a", limit=1)
        limiter.check("b", limit=1)
        with pytest.raises(RateLimitError):
            limiter.check("a", limit=1)

    def test_reset_clears_buckets(self):
        limiter = SlidingWindowRateLimiter()
        limiter.check("a", limit=1)
        limiter.reset()
        limiter.check("a", limit=1)


class TestResumeParser:
    def test_parses_contact_sections_and_skills(self):
        parsed = parse_resume_text(SAMPLE_RESUME)
        assert parsed["name"] == "Jane Doe"
        assert parsed["email"] == "jane.doe@example.com"
        assert parsed["phone"]
        assert parsed["links"]["linkedin"].startswith("https://linkedin.com") or parsed["links"]["linkedin"]
        assert "Python" in parsed["skills"]
        assert "FastAPI" in parsed["skills"]
        assert "experience" in parsed["sections_found"]
        assert "education" in parsed["sections_found"]
        assert parsed["experience"]
        assert parsed["education"]
        assert parsed["word_count"] > 80

    def test_handles_empty_text_gracefully(self):
        parsed = parse_resume_text("")
        assert parsed["name"] is None
        assert parsed["skills"] == []
        assert parsed["sections_found"] == []

    def test_action_verbs_and_metrics(self):
        verbs, metrics = action_verb_counts(
            "Built a service that reduced latency by 40% for 2 million users and shipped 3 projects."
        )
        assert verbs >= 2
        assert metrics >= 2


class TestSimilarity:
    def test_identical_texts_are_similar(self):
        assert similarity_score("python sql api", "python sql api") > 0.99

    def test_unrelated_texts_score_low(self):
        score = similarity_score("python sql api", "graphic design typography branding")
        assert score < 0.2

    def test_batch_scores_align_with_documents(self):
        scores = similarity_scores(
            "python backend api",
            ["python backend api", "graphic design branding", "python testing"],
        )
        assert len(scores) == 3
        assert scores[0] > scores[2] > scores[1]

    def test_empty_documents_are_zero(self):
        assert similarity_scores("python", [""]) == [0.0]
        assert similarity_scores("", ["python"]) == [0.0]


def _resume() -> Resume:
    parsed = parse_resume_text(SAMPLE_RESUME)
    return Resume(
        filename="resume.txt",
        stored_filename="resume.txt",
        file_path="resumes/resume.txt",
        mime_type="text/plain",
        size_bytes=len(SAMPLE_RESUME),
        raw_text=SAMPLE_RESUME,
        parsed_data=parsed,
        is_primary=True,
    )


def _job_with_skills(skills: list[tuple[str, bool]], **overrides) -> Job:
    values = {
        "title": "Backend Engineer",
        "description": "Build Python APIs with SQL and Docker for production customers.",
        "requirements": "Python, SQL, Docker, FastAPI and testing experience.",
        "responsibilities": "Design APIs and operate reliable services.",
        "location": "Berlin, Germany",
        "is_remote": True,
    }
    values.update(overrides)
    job = Job(**values)
    for name, required in skills:
        job.job_skills.append(JobSkill(skill=Skill(name=name, category="General"), is_required=required))
    return job


class TestResumeAnalyzer:
    def test_scores_are_bounded_and_explainable(self):
        result = analyze_resume(_resume())
        for key in (
            "overall_score",
            "ats_score",
            "keyword_match_score",
            "completeness_score",
            "impact_score",
        ):
            assert 0 <= result[key] <= 100
        assert result["strengths"]
        assert result["suggestions"]
        assert result["summary"]
        assert result["provider"] == "local"

    def test_strong_resume_has_high_ats(self):
        result = analyze_resume(_resume())
        assert result["ats_score"] >= 70
        assert result["completeness_score"] >= 70

    def test_job_target_reports_missing_skills(self):
        job = _job_with_skills([("Python", True), ("Kubernetes", True), ("Docker", False)])
        result = analyze_resume(_resume(), job=job, profile=None)
        assert "Kubernetes" in result["missing_skills"]
        assert any("Kubernetes" in weakness for weakness in result["weaknesses"])

    def test_sparse_resume_scores_lower(self):
        sparse_text = "John Smith\njohn@example.com\nI am a hard worker."
        parsed = parse_resume_text(sparse_text)
        resume = Resume(
            filename="sparse.txt",
            stored_filename="sparse.txt",
            file_path="x",
            mime_type="text/plain",
            size_bytes=10,
            raw_text=sparse_text,
            parsed_data=parsed,
        )
        sparse = analyze_resume(resume)
        rich = analyze_resume(_resume())
        assert sparse["overall_score"] < rich["overall_score"]
        assert sparse["suggestions"]


def _profile_with_skills(skills: list[tuple[str, int]]) -> StudentProfile:
    profile = StudentProfile(
        headline="Engineer",
        bio="Backend engineer",
        location="Berlin, Germany",
        years_experience=3.0,
    )
    for name, proficiency in skills:
        profile.student_skills.append(
            StudentSkill(skill=Skill(name=name), proficiency=proficiency, years_experience=2)
        )
    return profile


class TestSkillGap:
    def test_classifies_matched_weak_missing_and_plans(self):
        profile = _profile_with_skills([("Python", 4), ("SQL", 2), ("Communication", 4)])
        job = _job_with_skills([("Python", True), ("SQL", True), ("Docker", True), ("Kubernetes", True)])
        result = analyze_skill_gap(profile, job)
        assert [item["name"] for item in result["matched"]] == ["Python"]
        assert [item["name"] for item in result["weak"]] == ["SQL"]
        assert {item["name"] for item in result["missing"]} == {"Docker", "Kubernetes"}
        assert 0 <= result["readiness_score"] <= 100
        assert result["readiness_score"] < 100
        assert result["learning_plan"]
        assert result["learning_plan"][0]["resources"]
        assert "Docker" in result["summary"] or "Kubernetes" in result["summary"]

    def test_full_coverage_scores_100(self):
        profile = _profile_with_skills([("Python", 4), ("SQL", 4), ("Communication", 4)])
        job = _job_with_skills([("Python", True), ("SQL", True)])
        result = analyze_skill_gap(profile, job)
        assert result["readiness_score"] == 100
        assert result["missing"] == []

    def test_missing_profile_is_all_gaps(self):
        job = _job_with_skills([("Python", True), ("SQL", True)])
        result = analyze_skill_gap(None, job)
        assert result["readiness_score"] == 0
        assert len(result["missing"]) == 2


class TestInterviewAssistant:
    @pytest.mark.parametrize(
        ("title", "category"),
        [
            ("Senior Frontend Engineer", "software"),
            ("Data Scientist", "data"),
            ("Product Manager", "product"),
            ("UX Designer", "design"),
            ("Growth Marketing Manager", "marketing"),
            ("Financial Analyst", "finance"),
            ("Office Coordinator", "general"),
        ],
    )
    def test_detects_role_category(self, title, category):
        assert detect_category(title) == category

    @pytest.mark.parametrize("difficulty", ["entry", "mid", "senior"])
    def test_generates_six_unique_questions(self, difficulty):
        questions = generate_questions("Backend Engineer", difficulty)
        assert len(questions) == 6
        assert len({q["id"] for q in questions}) == 6
        assert len({q["question"] for q in questions}) == 6
        assert all(q["focus"] for q in questions)

    def test_evaluates_answers_with_feedback(self):
        questions = generate_questions("Backend Engineer", "mid")
        answers = [
            {
                "question_id": questions[0]["id"],
                "answer": (
                    "Situation: our API latency doubled after a release. Task: I owned the fix. "
                    "Action: I profiled queries, added indexes and introduced caching. Result: p95 "
                    "latency dropped 55% for 20,000 users and we shipped within two weeks."
                ),
            }
        ]
        feedback = evaluate_interview("Backend Engineer", "mid", questions, answers)
        assert 0 <= feedback["overall_score"] <= 100
        assert feedback["per_question"]
        assert feedback["summary"]
        assert feedback["next_steps"]
        strong = feedback["per_question"][0]
        assert strong["score"] > 0
        assert strong["strengths"]

    def test_empty_answers_score_zero(self):
        questions = generate_questions("Data Analyst", "entry")
        feedback = evaluate_interview("Data Analyst", "entry", questions, [])
        assert feedback["overall_score"] == 0
        assert all(item["score"] == 0 for item in feedback["per_question"])
