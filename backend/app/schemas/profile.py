"""Student profile, education, experience and skills schemas."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import ORMModel


class SkillOut(ORMModel):
    id: int
    name: str
    category: str


class StudentSkillOut(ORMModel):
    proficiency: int
    years_experience: float
    skill: SkillOut


class StudentSkillCreate(BaseModel):
    skill_name: str = Field(min_length=1, max_length=80)
    proficiency: int = Field(default=3, ge=1, le=5)
    years_experience: float = Field(default=0, ge=0, le=60)


class StudentSkillUpdate(BaseModel):
    proficiency: int = Field(ge=1, le=5)
    years_experience: float = Field(default=0, ge=0, le=60)


class EducationBase(BaseModel):
    institution: str = Field(min_length=2, max_length=200)
    degree: str = Field(min_length=2, max_length=160)
    field_of_study: str | None = Field(default=None, max_length=160)
    start_year: int | None = Field(default=None, ge=1950, le=2100)
    end_year: int | None = Field(default=None, ge=1950, le=2100)
    grade: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_years(self) -> "EducationBase":
        if self.start_year and self.end_year and self.end_year < self.start_year:
            raise ValueError("End year cannot be earlier than start year")
        return self


class EducationCreate(EducationBase):
    pass


class EducationUpdate(BaseModel):
    institution: str | None = Field(default=None, min_length=2, max_length=200)
    degree: str | None = Field(default=None, min_length=2, max_length=160)
    field_of_study: str | None = Field(default=None, max_length=160)
    start_year: int | None = Field(default=None, ge=1950, le=2100)
    end_year: int | None = Field(default=None, ge=1950, le=2100)
    grade: str | None = Field(default=None, max_length=40)
    description: str | None = Field(default=None, max_length=2000)


class EducationOut(ORMModel):
    id: UUID
    institution: str
    degree: str
    field_of_study: str | None = None
    start_year: int | None = None
    end_year: int | None = None
    grade: str | None = None
    description: str | None = None


class ExperienceBase(BaseModel):
    company: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=160)
    start_date: date
    end_date: date | None = None
    is_current: bool = False
    description: str | None = Field(default=None, max_length=4000)

    @model_validator(mode="after")
    def validate_dates(self) -> "ExperienceBase":
        if self.is_current and self.end_date is not None:
            raise ValueError("Current roles cannot have an end date")
        if self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be earlier than start date")
        return self


class ExperienceCreate(ExperienceBase):
    pass


class ExperienceUpdate(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=200)
    title: str | None = Field(default=None, min_length=1, max_length=160)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None
    description: str | None = Field(default=None, max_length=4000)


class ExperienceOut(ORMModel):
    id: UUID
    company: str
    title: str
    start_date: date
    end_date: date | None = None
    is_current: bool
    description: str | None = None


class StudentProfileUpdate(BaseModel):
    headline: str | None = Field(default=None, max_length=160)
    bio: str | None = Field(default=None, max_length=4000)
    location: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=32)
    linkedin_url: str | None = Field(default=None, max_length=500)
    github_url: str | None = Field(default=None, max_length=500)
    portfolio_url: str | None = Field(default=None, max_length=500)
    current_title: str | None = Field(default=None, max_length=160)
    years_experience: float | None = Field(default=None, ge=0, le=60)
    education_level: str | None = Field(default=None, max_length=80)


class StudentProfileOut(ORMModel):
    user_id: UUID
    full_name: str
    email: str
    headline: str | None = None
    bio: str | None = None
    location: str | None = None
    phone: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    current_title: str | None = None
    years_experience: float
    education_level: str | None = None
    profile_completeness: int = 0
    education: list[EducationOut] = []
    experience: list[ExperienceOut] = []
    skills: list[StudentSkillOut] = []
    created_at: datetime
    updated_at: datetime


class PublicStudentProfile(ORMModel):
    user_id: UUID
    full_name: str
    headline: str | None = None
    bio: str | None = None
    location: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    current_title: str | None = None
    years_experience: float
    education_level: str | None = None
    profile_completeness: int = 0
    education: list[EducationOut] = []
    experience: list[ExperienceOut] = []
    skills: list[StudentSkillOut] = []
