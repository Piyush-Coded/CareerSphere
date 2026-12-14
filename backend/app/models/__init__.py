"""Import every model so SQLAlchemy and Alembic see the full metadata."""

from app.models.application import Application, ApplicationEvent
from app.models.audit import AuditLog
from app.models.company import Company
from app.models.interview import InterviewSession
from app.models.job import Job, JobSkill, SavedJob
from app.models.notification import Notification
from app.models.profile import Education, Experience, Skill, StudentProfile, StudentSkill
from app.models.resume import Resume, ResumeAnalysis
from app.models.scheduled_interview import ScheduledInterview
from app.models.user import RefreshToken, User

__all__ = [
    "Application",
    "ApplicationEvent",
    "AuditLog",
    "Company",
    "Education",
    "Experience",
    "InterviewSession",
    "Job",
    "JobSkill",
    "Notification",
    "RefreshToken",
    "Resume",
    "ResumeAnalysis",
    "SavedJob",
    "ScheduledInterview",
    "Skill",
    "StudentProfile",
    "StudentSkill",
    "User",
]
