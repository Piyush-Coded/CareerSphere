"""Application tracking schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.enums import ApplicationStatus, EmploymentType, JobStatus
from app.schemas.common import ORMModel


class ApplicationCreate(BaseModel):
    job_id: UUID
    resume_id: UUID | None = None
    cover_letter: str | None = Field(default=None, max_length=4000)


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
    note: str | None = Field(default=None, max_length=2000)


class ApplicationJobBrief(ORMModel):
    id: UUID
    title: str
    company_name: str
    location: str | None = None
    employment_type: EmploymentType
    is_remote: bool
    status: JobStatus


class StudentBrief(ORMModel):
    id: UUID
    full_name: str
    email: str
    headline: str | None = None
    location: str | None = None


class ApplicationEventOut(ORMModel):
    id: UUID
    from_status: ApplicationStatus | None = None
    to_status: ApplicationStatus
    note: str | None = None
    actor_name: str | None = None
    created_at: datetime


class ApplicationOut(ORMModel):
    id: UUID
    job: ApplicationJobBrief
    student: StudentBrief
    resume_id: UUID | None = None
    cover_letter: str | None = None
    status: ApplicationStatus
    match_score: float | None = None
    events: list[ApplicationEventOut] = []
    created_at: datetime
    updated_at: datetime
