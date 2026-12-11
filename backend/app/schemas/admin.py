"""Admin schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.enums import UserRole
from app.schemas.auth import UserResponse
from app.schemas.common import ORMModel


class AdminUserOut(UserResponse):
    last_login_at: datetime | None = None


class AdminUserUpdate(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None
    is_verified: bool | None = None


class AuditLogOut(ORMModel):
    id: UUID
    actor_id: UUID | None = None
    action: str
    entity_type: str
    entity_id: str
    meta: dict | None = None
    created_at: datetime


class AuditLogPage(BaseModel):
    items: list[AuditLogOut]
    total: int
    page: int
    size: int
    pages: int


class AdminNote(BaseModel):
    reason: str = Field(min_length=1, max_length=500)
