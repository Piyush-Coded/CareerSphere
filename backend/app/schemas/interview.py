"""Interview assistant and recruiter-scheduled interview schemas."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.models.enums import (
    ApplicationStatus,
    InterviewMode,
    InterviewStatus,
    ScheduledInterviewStatus,
)
from app.schemas.application import ApplicationJobBrief, StudentBrief
from app.schemas.common import ORMModel


class InterviewCreate(BaseModel):
    job_id: UUID | None = None
    role_title: str = Field(min_length=2, max_length=160)
    difficulty: str = Field(default="mid", pattern="^(entry|mid|senior)$")


class InterviewAnswerRequest(BaseModel):
    question_id: int
    answer: str = Field(min_length=1, max_length=8000)


class InterviewOut(ORMModel):
    id: UUID
    job_id: UUID | None = None
    role_title: str
    difficulty: str
    status: InterviewStatus
    questions: list[dict[str, Any]]
    answers: list[dict[str, Any]]
    feedback: dict[str, Any] | None = None
    overall_score: float | None = None
    created_at: datetime
    updated_at: datetime


class ScheduledInterviewApplication(ORMModel):
    id: UUID
    status: ApplicationStatus
    student: StudentBrief
    job: ApplicationJobBrief


class ScheduledInterviewCreate(BaseModel):
    application_id: UUID
    scheduled_at: datetime
    duration_minutes: int = Field(default=45, ge=15, le=480)
    mode: InterviewMode = InterviewMode.VIDEO
    location: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("scheduled_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("scheduled_at must include a timezone offset")
        return value


class ScheduledInterviewUpdate(BaseModel):
    scheduled_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=15, le=480)
    mode: InterviewMode | None = None
    location: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)
    status: ScheduledInterviewStatus | None = None

    @field_validator("scheduled_at")
    @classmethod
    def require_timezone(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is None:
            raise ValueError("scheduled_at must include a timezone offset")
        return value


class ScheduledInterviewOut(ORMModel):
    id: UUID
    application_id: UUID
    recruiter_id: UUID
    student_id: UUID
    scheduled_at: datetime
    duration_minutes: int
    mode: InterviewMode
    location: str | None = None
    notes: str | None = None
    status: ScheduledInterviewStatus
    application: ScheduledInterviewApplication
    created_at: datetime
    updated_at: datetime
