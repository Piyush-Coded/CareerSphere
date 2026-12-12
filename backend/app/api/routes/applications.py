"""Application tracking with a status timeline and ownership enforcement."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import CurrentUser, DBSession, RecruiterUser, StudentUser
from app.api.pagination import build_page
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.application import Application, ApplicationEvent
from app.models.enums import ApplicationStatus, JobStatus, NotificationType, UserRole
from app.models.job import Job
from app.models.profile import StudentProfile
from app.models.resume import Resume
from app.models.user import User
from app.schemas.application import ApplicationCreate, ApplicationOut, ApplicationStatusUpdate
from app.schemas.common import Page
from app.services.notifications import notify
from app.services.recommendations import score_single_job

router = APIRouter(prefix="/applications", tags=["Applications"])

APPLICATION_OPTIONS = (
    selectinload(Application.job).selectinload(Job.company),
    selectinload(Application.student).selectinload(User.profile),
    selectinload(Application.events).selectinload(ApplicationEvent.actor),
)

ALLOWED_TRANSITIONS: dict[ApplicationStatus, set[ApplicationStatus]] = {
    ApplicationStatus.APPLIED: {
        ApplicationStatus.SCREENING,
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    },
    ApplicationStatus.SCREENING: {
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.OFFER,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    },
    ApplicationStatus.INTERVIEW: {
        ApplicationStatus.OFFER,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    },
    ApplicationStatus.OFFER: {
        ApplicationStatus.HIRED,
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
    },
    ApplicationStatus.HIRED: set(),
    ApplicationStatus.REJECTED: set(),
    ApplicationStatus.WITHDRAWN: set(),
}


def _load_application(
    db: Session, application_id: uuid.UUID, *, for_update: bool = False
) -> Application | None:
    stmt = select(Application).options(*APPLICATION_OPTIONS).where(Application.id == application_id)
    if for_update:
        # Serialize status transitions so the event timeline cannot fork.
        stmt = stmt.with_for_update()
    return db.scalar(stmt)


def _authorize(db: Session, application: Application, user: User) -> None:
    if user.role == UserRole.ADMIN:
        return
    if application.student_id == user.id:
        return
    if user.role == UserRole.RECRUITER and application.job.recruiter_id == user.id:
        return
    raise PermissionDeniedError("You cannot access this application")


@router.post("", response_model=ApplicationOut, status_code=status.HTTP_201_CREATED)
def create_application(payload: ApplicationCreate, user: StudentUser, db: DBSession) -> ApplicationOut:
    job = db.scalar(
        select(Job)
        .options(selectinload(Job.company), selectinload(Job.job_skills))
        .where(Job.id == payload.job_id)
    )
    if job is None or job.status != JobStatus.PUBLISHED:
        raise NotFoundError("Job not found")
    if job.expires_at and job.expires_at <= datetime.now(UTC):
        raise ValidationError("This job is no longer accepting applications")
    if db.scalar(
        select(Application.id).where(Application.job_id == job.id, Application.student_id == user.id)
    ):
        raise ConflictError("You have already applied to this job")

    resume: Resume | None = None
    if payload.resume_id:
        resume = db.get(Resume, payload.resume_id)
        if resume is None or resume.student_id != user.id:
            raise NotFoundError("Resume not found")
    else:
        resume = db.scalar(
            select(Resume)
            .where(Resume.student_id == user.id)
            .order_by(Resume.is_primary.desc(), Resume.created_at.desc())
            .limit(1)
        )

    profile = db.get(StudentProfile, user.id)
    match_score = None
    if profile is not None:
        try:
            match_score = score_single_job(db, user, profile, job)["score"]
        except Exception:
            match_score = None

    application = Application(
        job_id=job.id,
        student_id=user.id,
        resume_id=resume.id if resume else None,
        cover_letter=payload.cover_letter,
        status=ApplicationStatus.APPLIED,
        match_score=match_score,
    )
    application.events.append(
        ApplicationEvent(
            from_status=None,
            to_status=ApplicationStatus.APPLIED,
            actor_id=user.id,
            note="Application submitted",
        )
    )
    db.add(application)
    notify(
        db,
        job.recruiter_id,
        title=f"New application: {job.title}",
        message=f"{user.full_name} applied for {job.title}.",
        notification_type=NotificationType.APPLICATION,
        link=f"/recruiter/applicants?job={job.id}",
    )
    db.commit()
    loaded = _load_application(db, application.id)
    assert loaded is not None
    return ApplicationOut.model_validate(loaded)


@router.get("/mine", response_model=Page[ApplicationOut])
def my_applications(
    user: StudentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
) -> Page[ApplicationOut]:
    conditions = [Application.student_id == user.id]
    if status_filter:
        conditions.append(Application.status == status_filter)
    total = db.scalar(select(func.count(Application.id)).where(*conditions)) or 0
    applications = db.scalars(
        select(Application)
        .options(*APPLICATION_OPTIONS)
        .where(*conditions)
        .order_by(Application.updated_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([ApplicationOut.model_validate(app) for app in applications], total, page, size)


@router.get("/recruiter", response_model=Page[ApplicationOut])
def recruiter_applications(
    user: RecruiterUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    job_id: uuid.UUID | None = None,
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=120),
) -> Page[ApplicationOut]:
    conditions = [Job.recruiter_id == user.id]
    if job_id:
        conditions.append(Application.job_id == job_id)
    if status_filter:
        conditions.append(Application.status == status_filter)
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(
            Application.student.has(or_(User.full_name.ilike(pattern), User.email.ilike(pattern)))
        )
    total = (
        db.scalar(
            select(func.count(Application.id)).join(Job, Job.id == Application.job_id).where(*conditions)
        )
        or 0
    )
    applications = db.scalars(
        select(Application)
        .join(Job, Job.id == Application.job_id)
        .options(*APPLICATION_OPTIONS)
        .where(*conditions)
        .order_by(Application.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([ApplicationOut.model_validate(app) for app in applications], total, page, size)


@router.get("/job/{job_id}", response_model=Page[ApplicationOut])
def job_applications(
    job_id: uuid.UUID,
    user: CurrentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[ApplicationOut]:
    job = db.get(Job, job_id)
    if job is None:
        raise NotFoundError("Job not found")
    if user.role != UserRole.ADMIN and job.recruiter_id != user.id:
        raise PermissionDeniedError("You can only view applications for your own jobs")
    conditions = [Application.job_id == job_id]
    total = db.scalar(select(func.count(Application.id)).where(*conditions)) or 0
    applications = db.scalars(
        select(Application)
        .options(*APPLICATION_OPTIONS)
        .where(*conditions)
        .order_by(Application.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([ApplicationOut.model_validate(app) for app in applications], total, page, size)


@router.get("/{application_id}", response_model=ApplicationOut)
def get_application(application_id: uuid.UUID, user: CurrentUser, db: DBSession) -> ApplicationOut:
    application = _load_application(db, application_id)
    if application is None:
        raise NotFoundError("Application not found")
    _authorize(db, application, user)
    return ApplicationOut.model_validate(application)


@router.patch("/{application_id}/status", response_model=ApplicationOut)
def update_application_status(
    application_id: uuid.UUID,
    payload: ApplicationStatusUpdate,
    user: CurrentUser,
    db: DBSession,
) -> ApplicationOut:
    application = _load_application(db, application_id, for_update=True)
    if application is None:
        raise NotFoundError("Application not found")
    _authorize(db, application, user)

    new_status = payload.status
    current = application.status
    if new_status == current:
        raise ValidationError("The application is already in this status")
    if new_status not in ALLOWED_TRANSITIONS[current]:
        raise ConflictError(f"Cannot move an application from {current.value} to {new_status.value}")

    if user.role == UserRole.STUDENT:
        if application.student_id != user.id or new_status != ApplicationStatus.WITHDRAWN:
            raise PermissionDeniedError("Students can only withdraw their own applications")
    elif user.role == UserRole.RECRUITER:
        if application.job.recruiter_id != user.id or new_status == ApplicationStatus.WITHDRAWN:
            raise PermissionDeniedError("Recruiters can only manage applications for their own jobs")
    elif user.role == UserRole.ADMIN and new_status == ApplicationStatus.WITHDRAWN:
        raise PermissionDeniedError("Admins cannot withdraw applications on behalf of candidates")

    application.status = new_status
    application.events.append(
        ApplicationEvent(
            from_status=current,
            to_status=new_status,
            actor_id=user.id,
            note=payload.note,
        )
    )

    employer = application.job.company.name if application.job.company else "the company"
    if user.role == UserRole.STUDENT:
        notify(
            db,
            application.job.recruiter_id,
            title="Candidate withdrew an application",
            message=f"{application.student.full_name} withdrew from {application.job.title}.",
            notification_type=NotificationType.STATUS,
            link=f"/recruiter/applicants?job={application.job_id}",
        )
    else:
        notify(
            db,
            application.student_id,
            title=f"Application update: {new_status.value.title()}",
            message=(
                f"Your application for {application.job.title} at {employer} is now "
                f"{new_status.value.replace('_', ' ')}."
            ),
            notification_type=NotificationType.STATUS,
            link="/applications",
        )

    db.commit()
    loaded = _load_application(db, application_id)
    assert loaded is not None
    return ApplicationOut.model_validate(loaded)
