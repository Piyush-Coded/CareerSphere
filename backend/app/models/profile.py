"""Student profiles, education, experience and skills."""

from __future__ import annotations

import uuid
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.job import JobSkill
    from app.models.user import User


class StudentProfile(TimestampMixin, Base):
    __tablename__ = "student_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    headline: Mapped[str | None] = mapped_column(String(160), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[str | None] = mapped_column(String(120), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    linkedin_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    github_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    portfolio_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    current_title: Mapped[str | None] = mapped_column(String(160), nullable=True)
    years_experience: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    education_level: Mapped[str | None] = mapped_column(String(80), nullable=True)

    user: Mapped[User] = relationship(back_populates="profile")
    education: Mapped[list[Education]] = relationship(
        back_populates="profile", cascade="all, delete-orphan", passive_deletes=True
    )
    experience: Mapped[list[Experience]] = relationship(
        back_populates="profile", cascade="all, delete-orphan", passive_deletes=True
    )
    student_skills: Mapped[list[StudentSkill]] = relationship(
        back_populates="profile", cascade="all, delete-orphan", passive_deletes=True
    )

    __table_args__ = (CheckConstraint("years_experience >= 0", name="years_experience_nonnegative"),)

    @property
    def skills(self) -> list[StudentSkill]:
        """Skill links with proficiency, as exposed by the profile API."""
        return list(self.student_skills)

    @property
    def full_name(self) -> str:
        return self.user.full_name

    @property
    def email(self) -> str:
        return self.user.email

    @property
    def profile_completeness(self) -> int:
        """Weighted completeness used by dashboards and recommendations."""
        checks = [
            bool(self.headline),
            bool(self.bio),
            bool(self.location),
            bool(self.linkedin_url or self.github_url or self.portfolio_url),
            bool(self.education),
            bool(self.experience),
            len(self.student_skills) >= 3,
            bool(self.current_title),
        ]
        return round(100 * sum(checks) / len(checks))


class Education(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "education"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("student_profiles.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    institution: Mapped[str] = mapped_column(String(200), nullable=False)
    degree: Mapped[str] = mapped_column(String(160), nullable=False)
    field_of_study: Mapped[str | None] = mapped_column(String(160), nullable=True)
    start_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    end_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    grade: Mapped[str | None] = mapped_column(String(40), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    profile: Mapped[StudentProfile] = relationship(back_populates="education")

    __table_args__ = (
        CheckConstraint(
            "start_year IS NULL OR end_year IS NULL OR end_year >= start_year", name="year_range"
        ),
    )


class Experience(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "experience"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("student_profiles.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    company: Mapped[str] = mapped_column(String(200), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_current: Mapped[bool] = mapped_column(default=False, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    profile: Mapped[StudentProfile] = relationship(back_populates="experience")


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="General", nullable=False)

    student_links: Mapped[list[StudentSkill]] = relationship(back_populates="skill")
    job_links: Mapped[list[JobSkill]] = relationship(back_populates="skill")


class StudentSkill(TimestampMixin, Base):
    __tablename__ = "student_skills"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("student_profiles.user_id", ondelete="CASCADE"), primary_key=True
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.id", ondelete="CASCADE"), primary_key=True
    )
    proficiency: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    years_experience: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    profile: Mapped[StudentProfile] = relationship(back_populates="student_skills")
    skill: Mapped[Skill] = relationship(back_populates="student_links")

    __table_args__ = (
        CheckConstraint("proficiency BETWEEN 1 AND 5", name="proficiency_range"),
        CheckConstraint("years_experience >= 0", name="skill_years_nonnegative"),
    )
