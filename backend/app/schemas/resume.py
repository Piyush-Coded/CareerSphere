"""Resume and resume-analysis schemas."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel

from app.models.enums import ResumeStatus
from app.schemas.common import ORMModel


class ResumeOut(ORMModel):
    id: UUID
    filename: str
    mime_type: str
    size_bytes: int
    status: ResumeStatus
    is_primary: bool
    created_at: datetime


class ResumeDetail(ResumeOut):
    raw_text: str | None = None
    parsed_data: dict[str, Any] | None = None


class AnalyzeRequest(BaseModel):
    job_id: UUID | None = None


class ResumeAnalysisOut(ORMModel):
    id: UUID
    resume_id: UUID
    job_id: UUID | None = None
    overall_score: float
    ats_score: float
    keyword_match_score: float
    completeness_score: float
    impact_score: float
    strengths: list[str]
    weaknesses: list[str]
    suggestions: list[str]
    summary: str
    provider: str
    created_at: datetime
