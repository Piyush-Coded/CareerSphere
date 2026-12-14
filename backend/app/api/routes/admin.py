"""Administrative moderation, user management and audit trail."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.api.deps import AdminUser, DBSession
from app.api.pagination import build_page
from app.core.errors import NotFoundError, ValidationError
from app.models.application import Application, ApplicationEvent
from app.models.audit import AuditLog
from app.models.company import Company
from app.models.enums import ApplicationStatus, JobStatus, NotificationType, UserRole
from app.models.job import Job, JobSkill
from app.models.user import RefreshToken, User
from app.schemas.admin import AdminUserOut, AdminUserUpdate, AuditLogOut
from app.schemas.analytics import AdminAnalytics
from app.schemas.application import ApplicationOut
from app.schemas.common import Page
from app.schemas.company import CompanyOut, CompanyVerification
from app.schemas.job import JobOut, JobStatusUpdate
from app.services.analytics import admin_analytics
from app.services.audit import record_audit
from app.services.notifications import notify

router = APIRouter(prefix="/admin", tags=["Admin"])

ADMIN_JOB_OPTIONS = (
    selectinload(Job.company),
    selectinload(Job.job_skills).selectinload(JobSkill.skill),
)

ADMIN_APPLICATION_OPTIONS = (
    selectinload(Application.job).selectinload(Job.company),
    selectinload(Application.student).selectinload(User.profile),
    selectinload(Application.events).selectinload(ApplicationEvent.actor),
)


@router.get("/stats", response_model=AdminAnalytics)
def stats(_: AdminUser, db: DBSession) -> AdminAnalytics:
    return AdminAnalytics.model_validate(admin_analytics(db))


@router.get("/users", response_model=Page[AdminUserOut])
def list_users(
    _: AdminUser,
    db: DBSession,
    q: str | None = Query(default=None, max_length=120),
    role: UserRole | None = None,
    active: bool | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[AdminUserOut]:
    conditions = []
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(or_(User.full_name.ilike(pattern), User.email.ilike(pattern)))
    if role:
        conditions.append(User.role == role)
    if active is not None:
        conditions.append(User.is_active.is_(active))
    total = db.scalar(select(func.count(User.id)).where(*conditions)) or 0
    users = db.scalars(
        select(User)
        .options(selectinload(User.profile))
        .where(*conditions)
        .order_by(User.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([AdminUserOut.model_validate(user) for user in users], total, page, size)


@router.get("/users/{user_id}", response_model=AdminUserOut)
def get_user(user_id: uuid.UUID, _: AdminUser, db: DBSession) -> AdminUserOut:
    user = db.scalar(
        select(User).options(selectinload(User.profile)).where(User.id == user_id)
    )
    if user is None:
        raise NotFoundError("User not found")
    return AdminUserOut.model_validate(user)


@router.patch("/users/{user_id}", response_model=AdminUserOut)
def update_user(
    user_id: uuid.UUID, payload: AdminUserUpdate, admin: AdminUser, db: DBSession
) -> AdminUserOut:
    target = db.get(User, user_id)
    if target is None:
        raise NotFoundError("User not found")
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        return AdminUserOut.model_validate(target)
    if target.id == admin.id:
        if changes.get("is_active") is False:
            raise ValidationError("You cannot deactivate your own account")
        if "role" in changes and changes["role"] != UserRole.ADMIN:
            raise ValidationError("You cannot change your own admin role")

    previous_active = target.is_active
    for field, value in changes.items():
        if field == "role" and value is not None:
            target.role = value
        elif field == "is_active" and value is not None:
            target.is_active = value
        elif field == "is_verified" and value is not None:
            target.is_verified = value

    if previous_active and target.is_active is False:
        db.query(RefreshToken).filter(
            RefreshToken.user_id == target.id, RefreshToken.revoked_at.is_(None)
        ).update({"revoked_at": datetime.now(UTC)})
        notify(
            db,
            target.id,
            title="Account deactivated",
            message="Your account has been deactivated by an administrator.",
            notification_type=NotificationType.SYSTEM,
        )
    record_audit(
        db,
        admin,
        "admin.user_updated",
        "user",
        str(target.id),
        {key: str(value) for key, value in changes.items()},
    )
    db.commit()
    db.refresh(target)
    return AdminUserOut.model_validate(target)


@router.get("/companies", response_model=Page[CompanyOut])
def list_companies(
    _: AdminUser,
    db: DBSession,
    q: str | None = Query(default=None, max_length=120),
    verified: bool | None = None,
    owner_id: uuid.UUID | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[CompanyOut]:
    conditions = []
    if q:
        conditions.append(Company.name.ilike(f"%{q.strip()}%"))
    if verified is not None:
        conditions.append(Company.is_verified.is_(verified))
    if owner_id:
        conditions.append(Company.owner_id == owner_id)
    total = db.scalar(select(func.count(Company.id)).where(*conditions)) or 0
    companies = db.scalars(
        select(Company)
        .options(selectinload(Company.owner), selectinload(Company.jobs))
        .where(*conditions)
        .order_by(Company.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([CompanyOut.model_validate(company) for company in companies], total, page, size)


@router.patch("/companies/{company_id}/verify", response_model=CompanyOut)
def verify_company(
    company_id: uuid.UUID, payload: CompanyVerification, admin: AdminUser, db: DBSession
) -> CompanyOut:
    company = db.scalar(
        select(Company)
        .options(selectinload(Company.owner), selectinload(Company.jobs))
        .where(Company.id == company_id)
    )
    if company is None:
        raise NotFoundError("Company not found")
    company.is_verified = payload.is_verified
    notify(
        db,
        company.owner_id,
        title="Company verification updated",
        message=(
            f"{company.name} has been {'verified' if payload.is_verified else 'unverified'}."
            + (f" Note: {payload.note}" if payload.note else "")
        ),
        notification_type=NotificationType.SYSTEM,
        link="/recruiter/company",
    )
    record_audit(
        db,
        admin,
        "admin.company_verified",
        "company",
        str(company.id),
        {"is_verified": payload.is_verified, "note": payload.note},
    )
    db.commit()
    db.refresh(company)
    return CompanyOut.model_validate(company)


@router.get("/jobs", response_model=Page[JobOut])
def list_jobs(
    _: AdminUser,
    db: DBSession,
    q: str | None = Query(default=None, max_length=160),
    status_filter: JobStatus | None = Query(default=None, alias="status"),
    recruiter_id: uuid.UUID | None = None,
    company_id: uuid.UUID | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[JobOut]:
    conditions = []
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(
            or_(Job.title.ilike(pattern), Job.company.has(Company.name.ilike(pattern)))
        )
    if status_filter:
        conditions.append(Job.status == status_filter)
    if recruiter_id:
        conditions.append(Job.recruiter_id == recruiter_id)
    if company_id:
        conditions.append(Job.company_id == company_id)
    total = db.scalar(select(func.count(Job.id)).where(*conditions)) or 0
    jobs = db.scalars(
        select(Job)
        .options(*ADMIN_JOB_OPTIONS)
        .where(*conditions)
        .order_by(Job.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    ids = [job.id for job in jobs]
    counts = (
        dict(
            db.execute(
                select(Application.job_id, func.count(Application.id))
                .where(Application.job_id.in_(ids))
                .group_by(Application.job_id)
            ).all()
        )
        if ids
        else {}
    )
    items = [
        JobOut.model_validate(job).model_copy(update={"application_count": int(counts.get(job.id, 0))})
        for job in jobs
    ]
    return build_page(items, total, page, size)


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: uuid.UUID, _: AdminUser, db: DBSession) -> JobOut:
    job = db.scalar(select(Job).options(*ADMIN_JOB_OPTIONS).where(Job.id == job_id))
    if job is None:
        raise NotFoundError("Job not found")
    count = (
        db.scalar(select(func.count(Application.id)).where(Application.job_id == job.id)) or 0
    )
    return JobOut.model_validate(job).model_copy(update={"application_count": int(count)})


@router.patch("/jobs/{job_id}/status", response_model=JobOut)
def moderate_job(job_id: uuid.UUID, payload: JobStatusUpdate, admin: AdminUser, db: DBSession) -> JobOut:
    job = db.scalar(select(Job).options(*ADMIN_JOB_OPTIONS).where(Job.id == job_id))
    if job is None:
        raise NotFoundError("Job not found")
    job.status = payload.status
    notify(
        db,
        job.recruiter_id,
        title="Job status updated by admin",
        message=f"{job.title} is now {payload.status.value}.",
        notification_type=NotificationType.JOB,
        link=f"/recruiter/jobs/{job.id}/edit",
    )
    record_audit(
        db,
        admin,
        "admin.job_status_updated",
        "job",
        str(job.id),
        {"status": payload.status.value},
    )
    db.commit()
    db.refresh(job)
    return JobOut.model_validate(job)


@router.get("/applications", response_model=Page[ApplicationOut])
def list_applications(
    _: AdminUser,
    db: DBSession,
    q: str | None = Query(default=None, max_length=160),
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    job_id: uuid.UUID | None = None,
    student_id: uuid.UUID | None = None,
    recruiter_id: uuid.UUID | None = None,
    company_id: uuid.UUID | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[ApplicationOut]:
    """Read-only platform-wide application monitoring for administrators."""
    conditions = []
    if status_filter:
        conditions.append(Application.status == status_filter)
    if job_id:
        conditions.append(Application.job_id == job_id)
    if student_id:
        conditions.append(Application.student_id == student_id)
    if recruiter_id:
        conditions.append(Job.recruiter_id == recruiter_id)
    if company_id:
        conditions.append(Job.company_id == company_id)
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(
            or_(
                Application.student.has(
                    or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
                ),
                Job.title.ilike(pattern),
                Job.company.has(Company.name.ilike(pattern)),
            )
        )
    total = (
        db.scalar(
            select(func.count(Application.id))
            .join(Job, Job.id == Application.job_id)
            .where(*conditions)
        )
        or 0
    )
    applications = db.scalars(
        select(Application)
        .join(Job, Job.id == Application.job_id)
        .options(*ADMIN_APPLICATION_OPTIONS)
        .where(*conditions)
        .order_by(Application.updated_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page(
        [ApplicationOut.model_validate(app) for app in applications], total, page, size
    )


@router.get("/audit-logs", response_model=Page[AuditLogOut])
def list_audit_logs(
    _: AdminUser,
    db: DBSession,
    action: str | None = Query(default=None, max_length=80),
    entity_type: str | None = Query(default=None, max_length=60),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=30, ge=1, le=100),
) -> Page[AuditLogOut]:
    conditions = []
    if action:
        conditions.append(AuditLog.action.ilike(f"%{action.strip()}%"))
    if entity_type:
        conditions.append(AuditLog.entity_type == entity_type)
    total = db.scalar(select(func.count(AuditLog.id)).where(*conditions)) or 0
    logs = db.scalars(
        select(AuditLog)
        .where(*conditions)
        .order_by(AuditLog.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([AuditLogOut.model_validate(log) for log in logs], total, page, size)
