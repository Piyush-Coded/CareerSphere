"""Job posting, search, management and saved jobs."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import CurrentUser, DBSession, OptionalUser, RecruiterUser, StudentUser
from app.api.pagination import build_page
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.application import Application
from app.models.company import Company
from app.models.enums import EmploymentType, ExperienceLevel, JobStatus, UserRole
from app.models.job import Job, JobSkill, SavedJob
from app.models.profile import Skill
from app.models.user import User
from app.schemas.common import MessageResponse, Page
from app.schemas.job import JobCreate, JobOut, JobStatusUpdate, JobUpdate
from app.services.profiles import get_or_create_skill

router = APIRouter(prefix="/jobs", tags=["Jobs"])

JOB_OPTIONS = (
    selectinload(Job.company),
    selectinload(Job.job_skills).selectinload(JobSkill.skill),
)


def _base_conditions(now: datetime) -> list:
    return [
        Job.status == JobStatus.PUBLISHED,
        or_(Job.expires_at.is_(None), Job.expires_at > now),
    ]


def _load_job(db: Session, job_id: uuid.UUID) -> Job | None:
    return db.scalar(select(Job).options(*JOB_OPTIONS).where(Job.id == job_id))


def _enrich_single(db: Session, job: Job, user: User | None) -> JobOut:
    data = JobOut.model_validate(job)
    update: dict = {
        "application_count": db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id))
        or 0
    }
    if user and user.role == UserRole.STUDENT:
        update["is_saved"] = (
            db.scalar(select(SavedJob.id).where(SavedJob.job_id == job.id, SavedJob.student_id == user.id))
            is not None
        )
        update["has_applied"] = (
            db.scalar(
                select(Application.id).where(Application.job_id == job.id, Application.student_id == user.id)
            )
            is not None
        )
    return data.model_copy(update=update)


def _enrich_list(db: Session, jobs: list[Job], user: User | None) -> list[JobOut]:
    if not jobs:
        return []
    job_ids = [job.id for job in jobs]
    counts = dict(
        db.execute(
            select(Application.job_id, func.count(Application.id))
            .where(Application.job_id.in_(job_ids))
            .group_by(Application.job_id)
        ).all()
    )
    saved: set[uuid.UUID] = set()
    applied: set[uuid.UUID] = set()
    if user and user.role == UserRole.STUDENT:
        saved = set(
            db.scalars(
                select(SavedJob.job_id).where(SavedJob.student_id == user.id, SavedJob.job_id.in_(job_ids))
            ).all()
        )
        applied = set(
            db.scalars(
                select(Application.job_id).where(
                    Application.student_id == user.id, Application.job_id.in_(job_ids)
                )
            ).all()
        )
    items = []
    for job in jobs:
        data = JobOut.model_validate(job).model_copy(
            update={
                "application_count": int(counts.get(job.id, 0)),
                "is_saved": job.id in saved,
                "has_applied": job.id in applied,
            }
        )
        items.append(data)
    return items


@router.get("", response_model=Page[JobOut])
def list_jobs(
    db: DBSession,
    viewer: OptionalUser,
    q: str | None = Query(default=None, max_length=160),
    location: str | None = Query(default=None, max_length=120),
    remote: bool | None = None,
    employment_type: EmploymentType | None = None,
    experience_level: ExperienceLevel | None = None,
    skills: str | None = Query(default=None, max_length=400),
    company_id: uuid.UUID | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    sort: Literal["newest", "salary"] = "newest",
) -> Page[JobOut]:
    now = datetime.now(UTC)
    conditions = _base_conditions(now)
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(
            or_(
                Job.title.ilike(pattern),
                Job.description.ilike(pattern),
                Job.company.has(Company.name.ilike(pattern)),
            )
        )
    if location:
        conditions.append(Job.location.ilike(f"%{location.strip()}%"))
    if remote is not None:
        conditions.append(Job.is_remote.is_(remote))
    if employment_type:
        conditions.append(Job.employment_type == employment_type)
    if experience_level:
        conditions.append(Job.experience_level == experience_level)
    if company_id:
        conditions.append(Job.company_id == company_id)
    if skills:
        names = [name.strip().lower() for name in skills.split(",") if name.strip()]
        if names:
            skill_job_ids = (
                select(JobSkill.job_id)
                .join(Skill, Skill.id == JobSkill.skill_id)
                .where(func.lower(Skill.name).in_(names))
            )
            conditions.append(Job.id.in_(skill_job_ids))

    total = db.scalar(select(func.count(Job.id)).where(*conditions)) or 0
    stmt = select(Job).options(*JOB_OPTIONS).where(*conditions)
    if sort == "salary":
        stmt = stmt.order_by(Job.salary_max.desc().nullslast(), Job.created_at.desc())
    else:
        stmt = stmt.order_by(Job.created_at.desc())
    jobs = db.scalars(stmt.offset((page - 1) * size).limit(size)).all()
    return build_page(_enrich_list(db, list(jobs), viewer), total, page, size)


@router.get("/mine", response_model=Page[JobOut])
def list_my_jobs(
    user: RecruiterUser,
    db: DBSession,
    status_filter: JobStatus | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=120),
    employment_type: EmploymentType | None = None,
    experience_level: ExperienceLevel | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[JobOut]:
    conditions = [Job.recruiter_id == user.id]
    if status_filter:
        conditions.append(Job.status == status_filter)
    if q:
        conditions.append(Job.title.ilike(f"%{q.strip()}%"))
    if employment_type:
        conditions.append(Job.employment_type == employment_type)
    if experience_level:
        conditions.append(Job.experience_level == experience_level)
    total = db.scalar(select(func.count(Job.id)).where(*conditions)) or 0
    jobs = db.scalars(
        select(Job)
        .options(*JOB_OPTIONS)
        .where(*conditions)
        .order_by(Job.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page(_enrich_list(db, list(jobs), user), total, page, size)


@router.get("/saved", response_model=Page[JobOut])
def list_saved_jobs(
    user: StudentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[JobOut]:
    total = db.scalar(select(func.count(SavedJob.id)).where(SavedJob.student_id == user.id)) or 0
    jobs = db.scalars(
        select(Job)
        .join(SavedJob, SavedJob.job_id == Job.id)
        .options(*JOB_OPTIONS)
        .where(SavedJob.student_id == user.id)
        .order_by(SavedJob.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page(_enrich_list(db, list(jobs), user), total, page, size)


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
def create_job(payload: JobCreate, user: RecruiterUser, db: DBSession) -> JobOut:
    company = db.get(Company, payload.company_id)
    if company is None:
        raise NotFoundError("Company not found")
    if company.owner_id != user.id:
        raise PermissionDeniedError("You can only post jobs for your own company")
    if payload.expires_at and payload.expires_at <= datetime.now(UTC):
        raise ValidationError("Expiry date must be in the future")

    job = Job(
        company_id=company.id,
        recruiter_id=user.id,
        title=payload.title,
        description=payload.description,
        responsibilities=payload.responsibilities,
        requirements=payload.requirements,
        location=payload.location,
        is_remote=payload.is_remote,
        employment_type=payload.employment_type,
        experience_level=payload.experience_level,
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        currency=payload.currency,
        expires_at=payload.expires_at,
        status=JobStatus.DRAFT,
    )
    seen: set[int] = set()
    for skill_input in payload.skills:
        skill = get_or_create_skill(db, skill_input.skill_name)
        if skill.id in seen:
            continue
        seen.add(skill.id)
        job.job_skills.append(
            JobSkill(
                skill_id=skill.id,
                is_required=skill_input.is_required,
                weight=skill_input.weight,
            )
        )
    db.add(job)
    db.commit()
    loaded = _load_job(db, job.id)
    assert loaded is not None
    return _enrich_single(db, loaded, user)


@router.get("/{job_id}", response_model=JobOut)
def get_job(job_id: uuid.UUID, viewer: OptionalUser, db: DBSession) -> JobOut:
    job = _load_job(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    is_owner = viewer is not None and (job.recruiter_id == viewer.id or viewer.role == UserRole.ADMIN)
    is_expired = job.expires_at is not None and job.expires_at <= datetime.now(UTC)
    if not is_owner and (job.status != JobStatus.PUBLISHED or is_expired):
        raise NotFoundError("Job not found")
    if not is_owner:
        job.view_count += 1
        db.commit()
    return _enrich_single(db, job, viewer)


@router.put("/{job_id}", response_model=JobOut)
def update_job(job_id: uuid.UUID, payload: JobUpdate, user: CurrentUser, db: DBSession) -> JobOut:
    job = _load_job(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    if user.role != UserRole.ADMIN and job.recruiter_id != user.id:
        raise PermissionDeniedError("You can only edit your own jobs")

    data = payload.model_dump(exclude_unset=True, exclude={"skills"})
    for field, value in data.items():
        setattr(job, field, value)
    if job.salary_min is not None and job.salary_max is not None and job.salary_max < job.salary_min:
        raise ValidationError("Maximum salary cannot be lower than minimum salary")
    if job.expires_at and job.expires_at <= datetime.now(UTC) and job.status == JobStatus.PUBLISHED:
        raise ValidationError("A published job's expiry must be in the future")

    if payload.skills is not None:
        job.job_skills.clear()
        # Flush the deletes before re-inserting links with the same composite key.
        db.flush()
        seen: set[int] = set()
        for skill_input in payload.skills:
            skill = get_or_create_skill(db, skill_input.skill_name)
            if skill.id in seen:
                continue
            seen.add(skill.id)
            job.job_skills.append(
                JobSkill(
                    skill_id=skill.id,
                    is_required=skill_input.is_required,
                    weight=skill_input.weight,
                )
            )
    db.commit()
    loaded = _load_job(db, job_id)
    assert loaded is not None
    return _enrich_single(db, loaded, user)


@router.patch("/{job_id}/status", response_model=JobOut)
def update_job_status(
    job_id: uuid.UUID, payload: JobStatusUpdate, user: CurrentUser, db: DBSession
) -> JobOut:
    job = _load_job(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    if user.role != UserRole.ADMIN and job.recruiter_id != user.id:
        raise PermissionDeniedError("You can only change the status of your own jobs")
    if payload.status == JobStatus.PUBLISHED:
        if job.expires_at and job.expires_at <= datetime.now(UTC):
            raise ValidationError("Update the expiry date before publishing")
        if not job.job_skills:
            raise ValidationError("Add at least one skill before publishing")
    job.status = payload.status
    db.commit()
    loaded = _load_job(db, job_id)
    assert loaded is not None
    return _enrich_single(db, loaded, user)


@router.delete("/{job_id}", response_model=MessageResponse)
def delete_job(job_id: uuid.UUID, user: CurrentUser, db: DBSession) -> MessageResponse:
    job = _load_job(db, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    if user.role != UserRole.ADMIN and job.recruiter_id != user.id:
        raise PermissionDeniedError("You can only delete your own jobs")
    application_count = db.scalar(select(func.count(Application.id)).where(Application.job_id == job_id)) or 0
    if application_count:
        raise ConflictError("Jobs with applications cannot be deleted; close the job instead")
    db.delete(job)
    db.commit()
    return MessageResponse(message="Job deleted")


@router.post("/{job_id}/save", response_model=MessageResponse)
def save_job(job_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    job = _load_job(db, job_id)
    if job is None or job.status != JobStatus.PUBLISHED:
        raise NotFoundError("Job not found")
    existing = db.scalar(select(SavedJob).where(SavedJob.job_id == job_id, SavedJob.student_id == user.id))
    if existing is None:
        db.add(SavedJob(job_id=job_id, student_id=user.id))
        db.commit()
    return MessageResponse(message="Job saved")


@router.delete("/{job_id}/save", response_model=MessageResponse)
def unsave_job(job_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    existing = db.scalar(select(SavedJob).where(SavedJob.job_id == job_id, SavedJob.student_id == user.id))
    if existing is not None:
        db.delete(existing)
        db.commit()
    return MessageResponse(message="Job removed from saved list")
