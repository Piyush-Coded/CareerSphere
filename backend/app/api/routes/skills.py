"""Public skill catalogue."""

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.deps import DBSession
from app.models.profile import Skill
from app.schemas.profile import SkillOut

router = APIRouter(prefix="/skills", tags=["Skills"])


@router.get("", response_model=list[SkillOut])
def list_skills(
    db: DBSession,
    q: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[SkillOut]:
    stmt = select(Skill).order_by(Skill.name).limit(limit)
    if q:
        stmt = select(Skill).where(Skill.name.ilike(f"%{q.strip()}%")).order_by(Skill.name).limit(limit)
    skills = db.scalars(stmt).all()
    return [SkillOut.model_validate(skill) for skill in skills]
