"""Personalized job recommendations and skill-gap endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Query
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import DBSession, StudentUser
from app.core.errors import NotFoundError
from app.models.enums import JobStatus
from app.models.job import Job, JobSkill
from app.models.profile import StudentProfile
from app.schemas.job import JobOut
from app.schemas.recommendation import RecommendationResponse, RecommendedJob, SkillGapOut
from app.services.profiles import get_or_create_profile
from app.services.recommendations import recommend_jobs, score_single_job
from app.services.skill_gap import analyze_skill_gap

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


def _load_published_job(db: DBSession, job_id: uuid.UUID) -> Job:
    job = db.scalar(
        select(Job)
        .options(selectinload(Job.company), selectinload(Job.job_skills).selectinload(JobSkill.skill))
        .where(Job.id == job_id)
    )
    if job is None or job.status != JobStatus.PUBLISHED:
        raise NotFoundError("Job not found")
    return job


@router.get("/jobs", response_model=RecommendationResponse)
def recommended_jobs(
    user: StudentUser,
    db: DBSession,
    limit: int = Query(default=10, ge=1, le=30),
    include_applied: bool = False,
) -> RecommendationResponse:
    profile = db.get(StudentProfile, user.id) or get_or_create_profile(db, user)
    db.commit()
    scored, generated_for = recommend_jobs(db, user, profile, limit=limit, include_applied=include_applied)
    items = [
        RecommendedJob(
            job=JobOut.model_validate(item["job"]),
            score=item["score"],
            reasons=item["reasons"],
            matched_skills=item["matched_skills"],
            missing_skills=item["missing_skills"],
        )
        for item in scored
    ]
    return RecommendationResponse(items=items, generated_for=generated_for)


@router.get("/jobs/{job_id}/score", response_model=RecommendedJob)
def score_job_for_me(job_id: uuid.UUID, user: StudentUser, db: DBSession) -> RecommendedJob:
    job = _load_published_job(db, job_id)
    profile = db.get(StudentProfile, user.id) or get_or_create_profile(db, user)
    db.commit()
    result = score_single_job(db, user, profile, job)
    return RecommendedJob(
        job=JobOut.model_validate(job),
        score=result["score"],
        reasons=result["reasons"],
        matched_skills=result["matched_skills"],
        missing_skills=result["missing_skills"],
    )


@router.get("/skill-gap/{job_id}", response_model=SkillGapOut)
def skill_gap(job_id: uuid.UUID, user: StudentUser, db: DBSession) -> SkillGapOut:
    job = _load_published_job(db, job_id)
    profile = db.get(StudentProfile, user.id) or get_or_create_profile(db, user)
    db.commit()
    return SkillGapOut.model_validate(analyze_skill_gap(profile, job))
