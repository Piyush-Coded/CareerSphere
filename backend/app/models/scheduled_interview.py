"""Recruiter-scheduled interviews tied to an application."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import InterviewMode, ScheduledInterviewStatus
from app.models.fields import enum_type

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.user import User


class ScheduledInterview(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "scheduled_interviews"

    application_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recruiter_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=45, nullable=False)
    mode: Mapped[InterviewMode] = mapped_column(
        enum_type(InterviewMode, 20), default=InterviewMode.VIDEO, nullable=False
    )
    location: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[ScheduledInterviewStatus] = mapped_column(
        enum_type(ScheduledInterviewStatus, 20),
        default=ScheduledInterviewStatus.SCHEDULED,
        nullable=False,
        index=True,
    )

    application: Mapped[Application] = relationship()
    recruiter: Mapped[User] = relationship(foreign_keys=[recruiter_id])
    student: Mapped[User] = relationship(foreign_keys=[student_id])

    __table_args__ = (
        CheckConstraint(
            "duration_minutes >= 15 AND duration_minutes <= 480",
            name="duration_between_15_and_480",
        ),
        Index("ix_scheduled_interviews_recruiter_time", "recruiter_id", "scheduled_at"),
        Index("ix_scheduled_interviews_student_time", "student_id", "scheduled_at"),
    )
