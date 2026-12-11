"""Recommendation and skill-gap schemas."""

from uuid import UUID

from pydantic import BaseModel

from app.schemas.job import JobOut


class RecommendedJob(BaseModel):
    job: JobOut
    score: float
    reasons: list[str]
    matched_skills: list[str]
    missing_skills: list[str]


class RecommendationResponse(BaseModel):
    items: list[RecommendedJob]
    generated_for: str


class SkillGapItem(BaseModel):
    skill_id: int
    name: str
    required: bool
    proficiency: int | None = None
    gap: int = 0


class LearningResource(BaseModel):
    title: str
    url: str
    type: str


class LearningPlanItem(BaseModel):
    skill: str
    priority: int
    current_proficiency: int
    target_proficiency: int
    estimated_weeks: float
    resources: list[LearningResource]


class SkillGapOut(BaseModel):
    job_id: UUID
    job_title: str
    company_name: str
    readiness_score: float
    matched: list[SkillGapItem]
    weak: list[SkillGapItem]
    missing: list[SkillGapItem]
    learning_plan: list[LearningPlanItem]
    summary: str
