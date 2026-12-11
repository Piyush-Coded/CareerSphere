"""Company management."""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DBSession, RecruiterUser
from app.api.pagination import build_page
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError
from app.models.company import Company
from app.models.enums import UserRole
from app.schemas.common import MessageResponse, Page
from app.schemas.company import CompanyCreate, CompanyOut, CompanyUpdate
from app.services.audit import record_audit

router = APIRouter(prefix="/companies", tags=["Companies"])


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug[:150] or "company"


def _unique_slug(db: DBSession, name: str, exclude_id: uuid.UUID | None = None) -> str:
    base = _slugify(name)
    candidate = base
    suffix = 2
    while True:
        stmt = select(Company.id).where(Company.slug == candidate)
        if exclude_id:
            stmt = stmt.where(Company.id != exclude_id)
        if db.scalar(stmt) is None:
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def _company_out(company: Company) -> CompanyOut:
    return CompanyOut.model_validate(company)


def _load_company(db: DBSession, company_id: uuid.UUID) -> Company | None:
    return db.scalar(
        select(Company)
        .options(selectinload(Company.owner), selectinload(Company.jobs))
        .where(Company.id == company_id)
    )


@router.get("", response_model=Page[CompanyOut])
def list_companies(
    db: DBSession,
    q: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[CompanyOut]:
    conditions = []
    if q:
        pattern = f"%{q.strip()}%"
        conditions.append(or_(Company.name.ilike(pattern), Company.industry.ilike(pattern)))
    total = db.scalar(select(func.count(Company.id)).where(*conditions)) or 0
    companies = db.scalars(
        select(Company)
        .options(selectinload(Company.owner), selectinload(Company.jobs))
        .where(*conditions)
        .order_by(Company.is_verified.desc(), Company.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([_company_out(company) for company in companies], total, page, size)


@router.get("/mine", response_model=list[CompanyOut])
def list_my_companies(user: RecruiterUser, db: DBSession) -> list[CompanyOut]:
    companies = db.scalars(
        select(Company)
        .options(selectinload(Company.owner), selectinload(Company.jobs))
        .where(Company.owner_id == user.id)
        .order_by(Company.created_at.desc())
    ).all()
    return [_company_out(company) for company in companies]


@router.post("", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def create_company(payload: CompanyCreate, user: RecruiterUser, db: DBSession) -> CompanyOut:
    existing = db.scalar(select(func.count(Company.id)).where(Company.owner_id == user.id)) or 0
    if existing >= 5:
        raise ConflictError("You can own up to 5 companies")
    company = Company(
        owner_id=user.id,
        slug=_unique_slug(db, payload.name),
        **payload.model_dump(),
    )
    db.add(company)
    db.flush()
    record_audit(db, user, "company.created", "company", str(company.id), {"name": payload.name})
    db.commit()
    loaded = _load_company(db, company.id)
    assert loaded is not None
    return _company_out(loaded)


@router.get("/{company_id}", response_model=CompanyOut)
def get_company(company_id: uuid.UUID, db: DBSession) -> CompanyOut:
    company = _load_company(db, company_id)
    if company is None:
        raise NotFoundError("Company not found")
    return _company_out(company)


@router.put("/{company_id}", response_model=CompanyOut)
def update_company(
    company_id: uuid.UUID, payload: CompanyUpdate, user: CurrentUser, db: DBSession
) -> CompanyOut:
    company = _load_company(db, company_id)
    if company is None:
        raise NotFoundError("Company not found")
    if user.role != UserRole.ADMIN and company.owner_id != user.id:
        raise PermissionDeniedError("You can only edit your own company")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(company, field, value)
    if payload.name:
        company.slug = _unique_slug(db, payload.name, exclude_id=company.id)
    db.commit()
    loaded = _load_company(db, company_id)
    assert loaded is not None
    return _company_out(loaded)


@router.delete("/{company_id}", response_model=MessageResponse)
def delete_company(company_id: uuid.UUID, user: CurrentUser, db: DBSession) -> MessageResponse:
    company = _load_company(db, company_id)
    if company is None:
        raise NotFoundError("Company not found")
    if user.role != UserRole.ADMIN and company.owner_id != user.id:
        raise PermissionDeniedError("You can only delete your own company")
    if company.jobs_count > 0:
        raise ConflictError("Delete or close the company's jobs before removing the company")
    db.delete(company)
    db.add(record_audit(db, user, "company.deleted", "company", str(company_id)))
    db.commit()
    return MessageResponse(message="Company deleted")
