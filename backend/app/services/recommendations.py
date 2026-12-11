"""Hybrid job recommendation engine.

Signals: TF-IDF text similarity, weighted skill coverage, location/remote fit,
posting recency and experience-level alignment. Everything is explainable.
"""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.enums import ExperienceLevel, JobStatus
from app.models.job import Job, JobSkill
from app.models.profile import StudentProfile
from app.models.resume import Resume
from app.services.similarity import similarity_scores

if TYPE_CHECKING:
    from app.models.user import User

LEVEL_RANGES: dict[ExperienceLevel, tuple[float, float]] = {
    ExperienceLevel.INTERN: (0, 1),
    ExperienceLevel.ENTRY: (0, 2),
    ExperienceLevel.MID: (2, 6),
    ExperienceLevel.SENIOR: (5, 12),
    ExperienceLevel.LEAD: (8, 40),
}


def _profile_text(profile: StudentProfile | None) -> str:
    if not profile:
        return ""
    parts: list[str] = [
        profile.headline or "",
        profile.bio or "",
        profile.current_title or "",
        profile.education_level or "",
        " ".join(link.skill.name for link in profile.student_skills if link.skill),
    ]
    for item in profile.experience:
        parts.extend([item.title, item.company, item.description or ""])
    for item in profile.education:
        parts.extend([item.institution, item.degree, item.field_of_study or ""])
    return "\n".join(part for part in parts if part)


def _student_text(db: Session, user: User, profile: StudentProfile | None) -> tuple[str, str]:
    resume = db.scalar(
        select(Resume)
        .where(Resume.student_id == user.id)
        .order_by(Resume.is_primary.desc(), Resume.created_at.desc())
        .limit(1)
    )
    if resume and resume.raw_text:
        return resume.raw_text[:12000], "resume"
    return _profile_text(profile)[:12000], "profile"


def _job_text(job: Job) -> str:
    parts = [
        job.title,
        job.description,
        job.requirements or "",
        job.responsibilities or "",
        job.location or "",
        " ".join(link.skill.name for link in job.job_skills if link.skill),
    ]
    return "\n".join(part for part in parts if part)


def _location_score(student_location: str | None, job: Job) -> float:
    if job.is_remote:
        return 1.0
    if not student_location or not job.location:
        return 0.5
    student = student_location.lower()
    location = job.location.lower()
    if student in location or location in student:
        return 1.0
    student_tokens = {token for token in re.split(r"[\s,]+", student) if len(token) > 2}
    job_tokens = {token for token in re.split(r"[\s,]+", location) if len(token) > 2}
    if student_tokens & job_tokens:
        return 0.75
    return 0.25


def _recency_score(created_at: datetime) -> float:
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=UTC)
    days = max(0, (datetime.now(UTC) - created_at).days)
    if days <= 14:
        return 1.0
    if days <= 45:
        return 0.8
    if days <= 90:
        return 0.5
    return 0.2


def _experience_score(years: float, level: ExperienceLevel) -> float:
    low, high = LEVEL_RANGES.get(level, (0, 40))
    if low <= years <= high:
        return 1.0
    distance = low - years if years < low else years - high
    return max(0.2, 1.0 - distance / 4)


def _skill_coverage(student_skills: set[str], job: Job) -> tuple[float, list[str], list[str]]:
    total_weight = 0.0
    covered_weight = 0.0
    matched: list[str] = []
    missing: list[str] = []
    for link in job.job_skills:
        if not link.skill:
            continue
        weight = max(0.1, link.weight or 1.0) * (2.0 if link.is_required else 1.0)
        total_weight += weight
        if link.skill.name.lower() in student_skills:
            covered_weight += weight
            matched.append(link.skill.name)
        elif link.is_required:
            missing.append(link.skill.name)
    coverage = covered_weight / total_weight if total_weight else 1.0
    return coverage, matched, missing


def score_job(
    job: Job,
    student_text: str,
    student_skills: set[str],
    years_experience: float,
    student_location: str | None,
    text_similarity: float | None = None,
) -> dict[str, Any]:
    if text_similarity is None:
        text_similarity = similarity_scores(student_text, [_job_text(job)])[0]
    coverage, matched, missing = _skill_coverage(student_skills, job)
    location = _location_score(student_location, job)
    recency = _recency_score(job.created_at)
    experience = _experience_score(years_experience, job.experience_level)

    score = 100 * (
        0.45 * text_similarity + 0.35 * coverage + 0.10 * location + 0.10 * (0.6 * recency + 0.4 * experience)
    )

    reasons: list[str] = []
    if matched:
        reasons.append("Skill match: " + ", ".join(matched[:4]))
    if text_similarity >= 0.45:
        reasons.append("Your resume text closely matches this job description")
    if job.is_remote:
        reasons.append("Remote-friendly role")
    if location >= 0.75 and not job.is_remote:
        reasons.append("Location aligns with your profile")
    if recency >= 0.8:
        reasons.append("Recently posted")
    if experience >= 0.9:
        reasons.append("Experience level fits your background")
    if not reasons:
        reasons.append("Explore this role to broaden your options")

    return {
        "job": job,
        "score": round(score, 1),
        "reasons": reasons[:4],
        "matched_skills": matched,
        "missing_skills": missing,
        "text_similarity": text_similarity,
    }


def recommend_jobs(
    db: Session,
    user: User,
    profile: StudentProfile | None,
    limit: int = 10,
    include_applied: bool = False,
) -> tuple[list[dict[str, Any]], str]:
    from app.models.application import Application

    student_text, generated_for = _student_text(db, user, profile)
    student_skills = (
        {link.skill.name.lower() for link in profile.student_skills if link.skill} if profile else set()
    )
    years = profile.years_experience if profile else 0.0
    location = profile.location if profile else None

    stmt = (
        select(Job)
        .options(selectinload(Job.company), selectinload(Job.job_skills).selectinload(JobSkill.skill))
        .where(
            Job.status == JobStatus.PUBLISHED,
            or_(Job.expires_at.is_(None), Job.expires_at > datetime.now(UTC)),
        )
    )
    if not include_applied:
        applied = select(Application.job_id).where(Application.student_id == user.id)
        stmt = stmt.where(Job.id.not_in(applied))
    jobs = list(db.scalars(stmt.limit(200)).all())

    if not jobs or not student_text.strip():
        return [], generated_for

    job_texts = [_job_text(job) for job in jobs]
    similarities = similarity_scores(student_text, job_texts)

    scored = [
        score_job(job, student_text, student_skills, years, location, text_similarity=sim)
        for job, sim in zip(jobs, similarities, strict=True)
    ]
    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:limit], generated_for


def score_single_job(
    db: Session,
    user: User,
    profile: StudentProfile | None,
    job: Job,
) -> dict[str, Any]:
    student_text, generated_for = _student_text(db, user, profile)
    student_skills = (
        {link.skill.name.lower() for link in profile.student_skills if link.skill} if profile else set()
    )
    years = profile.years_experience if profile else 0.0
    location = profile.location if profile else None
    text_similarity = similarity_scores(student_text, [_job_text(job)])[0] if student_text.strip() else 0.0
    result = score_job(job, student_text, student_skills, years, location, text_similarity)
    result["generated_for"] = generated_for
    return result
