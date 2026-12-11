"""Interview assistant schemas."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.enums import InterviewStatus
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
