"""Company schemas."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class CompanyVerification(BaseModel):
    is_verified: bool
    note: str | None = Field(default=None, max_length=500)


class CompanyBase(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    tagline: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=8000)
    industry: str | None = Field(default=None, max_length=100)
    company_size: str | None = Field(default=None, max_length=40)
    website: str | None = Field(default=None, max_length=300)
    location: str | None = Field(default=None, max_length=120)
    logo_url: str | None = Field(default=None, max_length=500)


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    tagline: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=8000)
    industry: str | None = Field(default=None, max_length=100)
    company_size: str | None = Field(default=None, max_length=40)
    website: str | None = Field(default=None, max_length=300)
    location: str | None = Field(default=None, max_length=120)
    logo_url: str | None = Field(default=None, max_length=500)


class CompanySummary(ORMModel):
    id: UUID
    name: str
    slug: str
    logo_url: str | None = None
    location: str | None = None
    is_verified: bool


class CompanyOut(CompanySummary):
    owner_id: UUID
    owner_name: str | None = None
    tagline: str | None = None
    description: str | None = None
    industry: str | None = None
    company_size: str | None = None
    website: str | None = None
    jobs_count: int = 0
    created_at: datetime
