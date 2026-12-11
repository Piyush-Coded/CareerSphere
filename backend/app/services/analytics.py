"""Aggregated analytics for students, recruiters and administrators."""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.company import Company
from app.models.enums import ApplicationStatus, JobStatus, UserRole
from app.models.interview import InterviewSession
from app.models.job import Job, SavedJob
from app.models.notification import Notification
from app.models.profile import Skill, StudentProfile, StudentSkill
from app.models.resume import Resume
from app.models.user import User

DAYS_WINDOW = 30


def _since() -> datetime:
    today = datetime.now(UTC).date()
    return datetime.combine(today - timedelta(days=DAYS_WINDOW - 1), time.min, tzinfo=UTC)


def _timeline(db: Session, column, extra_conditions=()) -> list[dict[str, Any]]:
    start = _since()
    rows = db.execute(
        select(func.date(column).label("day"), func.count())
        .where(column >= start, *extra_conditions)
        .group_by("day")
        .order_by("day")
    ).all()
    counts = {row[0]: row[1] for row in rows}
    return [
        {
            "date": start.date() + timedelta(days=offset),
            "count": int(counts.get(start.date() + timedelta(days=offset), 0)),
        }
        for offset in range(DAYS_WINDOW)
    ]


def _status_counts(db: Session, column, enum_cls, extra_conditions=()) -> list[dict[str, Any]]:
    rows = db.execute(select(column, func.count()).where(*extra_conditions).group_by(column)).all()
    counts: dict[str, int] = {}
    for status, count in rows:
        key = status.value if hasattr(status, "value") else str(status)
        counts[key] = int(count)
    return [{"status": member.value, "count": counts.get(member.value, 0)} for member in enum_cls]


def student_analytics(db: Session, user: User, profile: StudentProfile | None) -> dict[str, Any]:
    application_rows = db.execute(
        select(Application.status, func.count())
        .where(Application.student_id == user.id)
        .group_by(Application.status)
    ).all()
    status_counts = {status.value: int(count) for status, count in application_rows}
    application_total = sum(status_counts.values())

    resume_count = db.scalar(select(func.count(Resume.id)).where(Resume.student_id == user.id)) or 0
    saved_jobs = db.scalar(select(func.count(SavedJob.id)).where(SavedJob.student_id == user.id)) or 0

    interview_count = (
        db.scalar(select(func.count(InterviewSession.id)).where(InterviewSession.student_id == user.id)) or 0
    )
    average_score = db.scalar(
        select(func.avg(InterviewSession.overall_score)).where(
            InterviewSession.student_id == user.id, InterviewSession.overall_score.is_not(None)
        )
    )

    offer_count = status_counts.get(ApplicationStatus.OFFER.value, 0) + status_counts.get(
        ApplicationStatus.HIRED.value, 0
    )

    return {
        "profile_completeness": profile.profile_completeness if profile else 0,
        "resume_count": int(resume_count),
        "application_count": application_total,
        "applications_by_status": [
            {"status": member.value, "count": status_counts.get(member.value, 0)}
            for member in ApplicationStatus
        ],
        "saved_jobs": int(saved_jobs),
        "interview_sessions": int(interview_count),
        "average_interview_score": round(float(average_score), 1) if average_score is not None else None,
        "skill_count": len(profile.student_skills) if profile else 0,
        "offer_count": int(offer_count),
        "application_timeline": _timeline(db, Application.created_at, (Application.student_id == user.id,)),
    }


def recruiter_analytics(db: Session, user: User) -> dict[str, Any]:
    job_ids = list(db.scalars(select(Job.id).where(Job.recruiter_id == user.id)).all())
    company_count = db.scalar(select(func.count(Company.id)).where(Company.owner_id == user.id)) or 0
    job_count = len(job_ids)
    published = (
        db.scalar(
            select(func.count(Job.id)).where(Job.recruiter_id == user.id, Job.status == JobStatus.PUBLISHED)
        )
        or 0
    )

    applications = 0
    unique_applicants = 0
    hired = 0
    average_match = None
    status_counts = {member.value: 0 for member in ApplicationStatus}
    timeline: list[dict[str, Any]] = []

    if job_ids:
        rows = db.execute(
            select(Application.status, func.count())
            .where(Application.job_id.in_(job_ids))
            .group_by(Application.status)
        ).all()
        for status, count in rows:
            status_counts[status.value] = int(count)
        applications = sum(status_counts.values())
        unique_applicants = (
            db.scalar(
                select(func.count(func.distinct(Application.student_id))).where(
                    Application.job_id.in_(job_ids)
                )
            )
            or 0
        )
        hired = status_counts.get(ApplicationStatus.HIRED.value, 0)
        average_match = db.scalar(
            select(func.avg(Application.match_score)).where(
                Application.job_id.in_(job_ids), Application.match_score.is_not(None)
            )
        )
        timeline = _timeline(db, Application.created_at, (Application.job_id.in_(job_ids),))

    top_rows = db.execute(
        select(Job.id, Job.title, Job.status, Job.view_count, func.count(Application.id))
        .outerjoin(Application, Application.job_id == Job.id)
        .where(Job.recruiter_id == user.id)
        .group_by(Job.id, Job.title, Job.status, Job.view_count)
        .order_by(func.count(Application.id).desc(), Job.created_at.desc())
        .limit(5)
    ).all()
    top_jobs = [
        {
            "job_id": row[0],
            "title": row[1],
            "status": row[2],
            "views": int(row[3]),
            "applications": int(row[4]),
        }
        for row in top_rows
    ]

    return {
        "companies": int(company_count),
        "jobs": job_count,
        "published_jobs": int(published),
        "applications": applications,
        "unique_applicants": int(unique_applicants),
        "hired": int(hired),
        "average_match_score": round(float(average_match), 1) if average_match is not None else None,
        "applications_by_status": [
            {"status": member.value, "count": status_counts.get(member.value, 0)}
            for member in ApplicationStatus
        ],
        "top_jobs": top_jobs,
        "application_timeline": timeline,
    }


def admin_analytics(db: Session) -> dict[str, Any]:
    user_total = db.scalar(select(func.count(User.id))) or 0
    students = db.scalar(select(func.count(User.id)).where(User.role == UserRole.STUDENT)) or 0
    recruiters = db.scalar(select(func.count(User.id)).where(User.role == UserRole.RECRUITER)) or 0
    companies = db.scalar(select(func.count(Company.id))) or 0
    jobs = db.scalar(select(func.count(Job.id))) or 0
    published_jobs = db.scalar(select(func.count(Job.id)).where(Job.status == JobStatus.PUBLISHED)) or 0
    applications = db.scalar(select(func.count(Application.id))) or 0
    resumes = db.scalar(select(func.count(Resume.id))) or 0
    interviews = db.scalar(select(func.count(InterviewSession.id))) or 0

    skill_rows = db.execute(
        select(Skill.name, func.count(StudentSkill.skill_id))
        .join(StudentSkill, StudentSkill.skill_id == Skill.id)
        .group_by(Skill.name)
        .order_by(func.count(StudentSkill.skill_id).desc())
        .limit(8)
    ).all()

    return {
        "totals": {
            "users": int(user_total),
            "students": int(students),
            "recruiters": int(recruiters),
            "companies": int(companies),
            "jobs": int(jobs),
            "published_jobs": int(published_jobs),
            "applications": int(applications),
            "resumes": int(resumes),
            "interviews": int(interviews),
        },
        "users_by_role": [
            {
                "name": role.value,
                "count": db.scalar(select(func.count(User.id)).where(User.role == role)) or 0,
            }
            for role in UserRole
        ],
        "applications_by_status": _status_counts(db, Application.status, ApplicationStatus),
        "jobs_by_status": _status_counts(db, Job.status, JobStatus),
        "top_skills": [{"name": name, "count": int(count)} for name, count in skill_rows],
        "signups_timeline": _timeline(db, User.created_at),
        "application_timeline": _timeline(db, Application.created_at),
    }


def admin_totals(db: Session) -> dict[str, Any]:
    """Lightweight totals for the admin dashboard header."""
    analytics = admin_analytics(db)
    notifications = db.scalar(select(func.count(Notification.id))) or 0
    analytics["totals"]["notifications"] = int(notifications)
    return analytics["totals"]
