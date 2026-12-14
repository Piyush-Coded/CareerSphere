"""Recruiter-scheduled interviews with role-scoped access."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import CurrentUser, DBSession, RecruiterUser
from app.api.pagination import build_page
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.application import Application
from app.models.enums import (
    ApplicationStatus,
    InterviewMode,
    NotificationType,
    ScheduledInterviewStatus,
    UserRole,
)
from app.models.job import Job
from app.models.scheduled_interview import ScheduledInterview
from app.schemas.common import MessageResponse, Page
from app.schemas.interview import (
    ScheduledInterviewCreate,
    ScheduledInterviewOut,
    ScheduledInterviewUpdate,
)
from app.services.notifications import notify

router = APIRouter(prefix="/interview-schedules", tags=["Scheduled interviews"])

OPTIONS = (
    selectinload(ScheduledInterview.application).selectinload(Application.job).selectinload(Job.company),
    selectinload(ScheduledInterview.application).selectinload(Application.student),
)

TERMINAL_APPLICATION_STATUSES = {
    ApplicationStatus.WITHDRAWN,
    ApplicationStatus.REJECTED,
    ApplicationStatus.HIRED,
}

ALLOWED_SCHEDULE_TRANSITIONS = {
    ScheduledInterviewStatus.SCHEDULED: {
        ScheduledInterviewStatus.SCHEDULED,
        ScheduledInterviewStatus.COMPLETED,
        ScheduledInterviewStatus.CANCELLED,
        ScheduledInterviewStatus.NO_SHOW,
    },
    ScheduledInterviewStatus.COMPLETED: {ScheduledInterviewStatus.COMPLETED},
    ScheduledInterviewStatus.CANCELLED: {ScheduledInterviewStatus.CANCELLED},
    ScheduledInterviewStatus.NO_SHOW: {ScheduledInterviewStatus.NO_SHOW},
}

MODE_LABELS = {
    InterviewMode.VIDEO: "video call",
    InterviewMode.PHONE: "phone call",
    InterviewMode.ONSITE: "on-site interview",
}


def _load(db: Session, interview_id: uuid.UUID) -> ScheduledInterview:
    interview = db.scalar(
        select(ScheduledInterview).options(*OPTIONS).where(ScheduledInterview.id == interview_id)
    )
    if interview is None:
        raise NotFoundError("Scheduled interview not found")
    return interview


def _authorize(interview: ScheduledInterview, user) -> None:
    if user.role == UserRole.ADMIN:
        return
    if user.role == UserRole.RECRUITER and interview.recruiter_id == user.id:
        return
    if user.role == UserRole.STUDENT and interview.student_id == user.id:
        return
    raise PermissionDeniedError("You cannot access this interview")


def _format_when(value: datetime) -> str:
    return value.astimezone(UTC).strftime("%b %d, %Y at %H:%M UTC")


def _notify_student(
    db: Session,
    interview: ScheduledInterview,
    title: str,
    message: str,
    link: str = "/student/interviews",
) -> None:
    notify(
        db,
        interview.student_id,
        title=title,
        message=message,
        notification_type=NotificationType.INTERVIEW,
        link=link,
    )


@router.post("", response_model=ScheduledInterviewOut, status_code=status.HTTP_201_CREATED)
def schedule_interview(
    payload: ScheduledInterviewCreate, user: RecruiterUser, db: DBSession
) -> ScheduledInterviewOut:
    application = db.scalar(
        select(Application)
        .options(selectinload(Application.job).selectinload(Job.company))
        .where(Application.id == payload.application_id)
    )
    if application is None:
        raise NotFoundError("Application not found")
    if application.job.recruiter_id != user.id:
        raise PermissionDeniedError("You can only schedule interviews for your own applications")
    if application.status in TERMINAL_APPLICATION_STATUSES:
        raise ConflictError(
            f"Cannot schedule an interview for an application in {application.status.value} status"
        )
    if payload.scheduled_at <= datetime.now(UTC):
        raise ValidationError("The interview must be scheduled in the future")

    active = db.scalar(
        select(ScheduledInterview.id).where(
            ScheduledInterview.application_id == application.id,
            ScheduledInterview.status == ScheduledInterviewStatus.SCHEDULED,
        )
    )
    if active is not None:
        raise ConflictError("This application already has a scheduled interview; reschedule it instead")

    interview = ScheduledInterview(
        application_id=application.id,
        recruiter_id=user.id,
        student_id=application.student_id,
        scheduled_at=payload.scheduled_at,
        duration_minutes=payload.duration_minutes,
        mode=payload.mode,
        location=payload.location,
        notes=payload.notes,
        status=ScheduledInterviewStatus.SCHEDULED,
    )
    db.add(interview)
    _notify_student(
        db,
        interview,
        title=f"Interview scheduled: {application.job.title}",
        message=(
            f"{application.job.company.name if application.job.company else 'The company'} "
            f"scheduled a {MODE_LABELS[interview.mode]} for {_format_when(interview.scheduled_at)}."
        ),
    )
    db.commit()
    return ScheduledInterviewOut.model_validate(_load(db, interview.id))


@router.get("", response_model=Page[ScheduledInterviewOut])
def list_interviews(
    user: CurrentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    status_filter: ScheduledInterviewStatus | None = Query(default=None, alias="status"),
    application_id: uuid.UUID | None = None,
    upcoming: bool = False,
) -> Page[ScheduledInterviewOut]:
    conditions = []
    if user.role == UserRole.RECRUITER:
        conditions.append(ScheduledInterview.recruiter_id == user.id)
    elif user.role == UserRole.STUDENT:
        conditions.append(ScheduledInterview.student_id == user.id)
    if status_filter is not None:
        conditions.append(ScheduledInterview.status == status_filter)
    if application_id is not None:
        conditions.append(ScheduledInterview.application_id == application_id)
    if upcoming:
        conditions.append(ScheduledInterview.status == ScheduledInterviewStatus.SCHEDULED)
        conditions.append(ScheduledInterview.scheduled_at >= datetime.now(UTC))

    total = db.scalar(select(func.count(ScheduledInterview.id)).where(*conditions)) or 0
    order = (
        ScheduledInterview.scheduled_at.asc()
        if upcoming
        else ScheduledInterview.scheduled_at.desc()
    )
    interviews = db.scalars(
        select(ScheduledInterview)
        .options(*OPTIONS)
        .where(*conditions)
        .order_by(order)
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page(
        [ScheduledInterviewOut.model_validate(item) for item in interviews], total, page, size
    )


@router.get("/{interview_id}", response_model=ScheduledInterviewOut)
def get_interview(interview_id: uuid.UUID, user: CurrentUser, db: DBSession) -> ScheduledInterviewOut:
    interview = _load(db, interview_id)
    _authorize(interview, user)
    return ScheduledInterviewOut.model_validate(interview)


@router.patch("/{interview_id}", response_model=ScheduledInterviewOut)
def update_interview(
    interview_id: uuid.UUID, payload: ScheduledInterviewUpdate, user: RecruiterUser, db: DBSession
) -> ScheduledInterviewOut:
    interview = _load(db, interview_id)
    if interview.recruiter_id != user.id:
        raise PermissionDeniedError("You can only manage interviews you scheduled")

    changes = payload.model_dump(exclude_unset=True)
    new_status = changes.get("status", interview.status)
    if new_status not in ALLOWED_SCHEDULE_TRANSITIONS[interview.status]:
        raise ConflictError(
            f"Cannot change a {interview.status.value} interview to {new_status.value}"
        )

    terminal = interview.status != ScheduledInterviewStatus.SCHEDULED
    timing_fields = {"scheduled_at", "duration_minutes", "mode", "location"}
    if terminal and timing_fields.intersection(changes):
        raise ConflictError("Completed, cancelled and no-show interviews can no longer be changed")

    rescheduled = False
    if "scheduled_at" in changes:
        if changes["scheduled_at"] <= datetime.now(UTC):
            raise ValidationError("The new time must be in the future")
        rescheduled = changes["scheduled_at"] != interview.scheduled_at

    for field, value in changes.items():
        setattr(interview, field, value)

    application = interview.application
    job_title = application.job.title
    if new_status == ScheduledInterviewStatus.CANCELLED:
        _notify_student(
            db,
            interview,
            title=f"Interview cancelled: {job_title}",
            message=(
                f"Your interview for {job_title} on {_format_when(interview.scheduled_at)} "
                "was cancelled."
            ),
        )
    elif new_status == ScheduledInterviewStatus.COMPLETED:
        _notify_student(
            db,
            interview,
            title=f"Interview completed: {job_title}",
            message=f"Your interview for {job_title} is marked complete. The recruiter will follow up.",
        )
    elif new_status == ScheduledInterviewStatus.NO_SHOW:
        _notify_student(
            db,
            interview,
            title=f"Interview marked as no-show: {job_title}",
            message=(
                f"The recruiter marked the {_format_when(interview.scheduled_at)} interview "
                "as a no-show."
            ),
        )
    elif rescheduled:
        _notify_student(
            db,
            interview,
            title=f"Interview rescheduled: {job_title}",
            message=(
                f"Your {MODE_LABELS[interview.mode]} for {job_title} moved to "
                f"{_format_when(interview.scheduled_at)}."
            ),
        )

    db.commit()
    return ScheduledInterviewOut.model_validate(_load(db, interview.id))


@router.delete("/{interview_id}", response_model=MessageResponse)
def cancel_interview(
    interview_id: uuid.UUID, user: RecruiterUser, db: DBSession
) -> MessageResponse:
    interview = _load(db, interview_id)
    if interview.recruiter_id != user.id:
        raise PermissionDeniedError("You can only manage interviews you scheduled")
    if interview.status != ScheduledInterviewStatus.SCHEDULED:
        raise ConflictError("Only scheduled interviews can be cancelled")
    interview.status = ScheduledInterviewStatus.CANCELLED
    db.commit()
    return MessageResponse(message="Interview cancelled")
