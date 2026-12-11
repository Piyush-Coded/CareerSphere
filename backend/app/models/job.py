"""Job postings, their skill requirements, and saved jobs."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import EmploymentType, ExperienceLevel, JobStatus
from app.models.fields import enum_type

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.company import Company
    from app.models.profile import Skill
    from app.models.user import User


class Job(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "jobs"

    company_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True
    )
    recruiter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(180), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    responsibilities: Mapped[str | None] = mapped_column(Text, nullable=True)
    requirements: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str | None] = mapped_column(String(160), index=True, nullable=True)
    is_remote: Mapped[bool] = mapped_column(default=False, nullable=False)
    employment_type: Mapped[EmploymentType] = mapped_column(
        enum_type(EmploymentType, 20), default=EmploymentType.FULL_TIME, nullable=False
    )
    experience_level: Mapped[ExperienceLevel] = mapped_column(
        enum_type(ExperienceLevel, 20), default=ExperienceLevel.MID, nullable=False
    )
    salary_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    salary_max: Mapped[int | None] = mapped_column(Integer, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    status: Mapped[JobStatus] = mapped_column(
        enum_type(JobStatus, 20), default=JobStatus.DRAFT, nullable=False, index=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    view_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    company: Mapped[Company] = relationship(back_populates="jobs")
    recruiter: Mapped[User] = relationship()
    job_skills: Mapped[list[JobSkill]] = relationship(
        back_populates="job", cascade="all, delete-orphan", passive_deletes=True
    )
    applications: Mapped[list[Application]] = relationship(
        back_populates="job", cascade="all, delete-orphan", passive_deletes=True
    )
    saved_by: Mapped[list[SavedJob]] = relationship(
        back_populates="job", cascade="all, delete-orphan", passive_deletes=True
    )

    __table_args__ = (
        CheckConstraint("salary_min IS NULL OR salary_min >= 0", name="salary_min_nonnegative"),
        CheckConstraint(
            "salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min", name="salary_range"
        ),
        CheckConstraint("view_count >= 0", name="view_count_nonnegative"),
        Index("ix_jobs_status_created_at", "status", "created_at"),
        Index("ix_jobs_company_status", "company_id", "status"),
    )

    @property
    def skills(self) -> list[Skill]:
        return [link.skill for link in self.job_skills if link.skill is not None]

    @property
    def company_name(self) -> str:
        return self.company.name

    @property
    def company_logo_url(self) -> str | None:
        return self.company.logo_url


class JobSkill(TimestampMixin, Base):
    __tablename__ = "job_skills"

    job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    is_required: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    weight: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    job: Mapped[Job] = relationship(back_populates="job_skills")
    skill: Mapped[Skill] = relationship(back_populates="job_links")

    __table_args__ = (CheckConstraint("weight >= 0", name="weight_nonnegative"),)


class SavedJob(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "saved_jobs"

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    job: Mapped[Job] = relationship(back_populates="saved_by")

    __table_args__ = (UniqueConstraint("student_id", "job_id", name="uq_saved_jobs_student_job"),)
