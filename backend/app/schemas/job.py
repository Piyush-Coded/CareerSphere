"""Job schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.enums import EmploymentType, ExperienceLevel, JobStatus
from app.schemas.common import ORMModel
from app.schemas.company import CompanySummary
from app.schemas.profile import SkillOut


class JobSkillInput(BaseModel):
    skill_name: str = Field(min_length=1, max_length=80)
    is_required: bool = True
    weight: float = Field(default=1.0, ge=0, le=5)


class JobSkillOut(ORMModel):
    skill: SkillOut
    is_required: bool
    weight: float


class JobBase(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(min_length=20, max_length=20000)
    responsibilities: str | None = Field(default=None, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    location: str | None = Field(default=None, max_length=160)
    is_remote: bool = False
    employment_type: EmploymentType = EmploymentType.FULL_TIME
    experience_level: ExperienceLevel = ExperienceLevel.MID
    salary_min: int | None = Field(default=None, ge=0, le=100_000_000)
    salary_max: int | None = Field(default=None, ge=0, le=100_000_000)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    expires_at: datetime | None = None
    skills: list[JobSkillInput] = []

    @field_validator("currency")
    @classmethod
    def uppercase_currency(cls, value: str) -> str:
        return value.upper()

    @model_validator(mode="after")
    def validate_salary(self) -> "JobBase":
        if self.salary_min is not None and self.salary_max is not None and self.salary_max < self.salary_min:
            raise ValueError("Maximum salary cannot be lower than minimum salary")
        return self


class JobCreate(JobBase):
    company_id: UUID


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=180)
    description: str | None = Field(default=None, min_length=20, max_length=20000)
    responsibilities: str | None = Field(default=None, max_length=10000)
    requirements: str | None = Field(default=None, max_length=10000)
    location: str | None = Field(default=None, max_length=160)
    is_remote: bool | None = None
    employment_type: EmploymentType | None = None
    experience_level: ExperienceLevel | None = None
    salary_min: int | None = Field(default=None, ge=0, le=100_000_000)
    salary_max: int | None = Field(default=None, ge=0, le=100_000_000)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    expires_at: datetime | None = None
    skills: list[JobSkillInput] | None = None

    @field_validator("currency")
    @classmethod
    def uppercase_currency(cls, value: str | None) -> str | None:
        return value.upper() if value else value


class JobStatusUpdate(BaseModel):
    status: JobStatus


class JobOut(ORMModel):
    id: UUID
    company_id: UUID
    recruiter_id: UUID
    title: str
    description: str
    responsibilities: str | None = None
    requirements: str | None = None
    location: str | None = None
    is_remote: bool
    employment_type: EmploymentType
    experience_level: ExperienceLevel
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str
    status: JobStatus
    expires_at: datetime | None = None
    view_count: int
    company: CompanySummary
    job_skills: list[JobSkillOut] = []
    created_at: datetime
    updated_at: datetime

    # Request-scoped enrichments supplied by routes.
    is_saved: bool = False
    has_applied: bool = False
    application_count: int = 0
