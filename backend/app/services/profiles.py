"""Student profile management helpers."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.profile import Skill, StudentProfile, StudentSkill
from app.models.user import User
from app.services.resume_parser import COMMON_SKILLS

CANONICAL_SKILLS = {name.lower(): name for name in COMMON_SKILLS}


def canonical_skill_name(raw_name: str) -> str:
    cleaned = " ".join(raw_name.split()).strip()[:80]
    return CANONICAL_SKILLS.get(cleaned.lower(), cleaned)


def get_or_create_profile(db: Session, user: User) -> StudentProfile:
    profile = db.get(StudentProfile, user.id)
    if profile is None:
        profile = StudentProfile(user_id=user.id, user=user)
        db.add(profile)
        db.flush()
    return profile


def get_or_create_skill(db: Session, raw_name: str, category: str = "General") -> Skill:
    name = canonical_skill_name(raw_name)
    skill = db.scalar(select(Skill).where(func.lower(Skill.name) == name.lower()))
    if skill is None:
        skill = Skill(name=name, category=category)
        db.add(skill)
        db.flush()
    return skill


def upsert_student_skill(
    db: Session,
    profile: StudentProfile,
    skill_name: str,
    proficiency: int,
    years_experience: float,
    category: str = "General",
) -> StudentSkill:
    skill = get_or_create_skill(db, skill_name, category)
    link = db.get(StudentSkill, (profile.user_id, skill.id))
    if link is None:
        link = StudentSkill(
            profile_id=profile.user_id,
            skill_id=skill.id,
            proficiency=proficiency,
            years_experience=years_experience,
        )
        db.add(link)
    else:
        link.proficiency = proficiency
        link.years_experience = years_experience
    db.flush()
    return link


def sync_resume_skills(
    db: Session,
    profile: StudentProfile,
    skill_names: list[str],
    proficiency: int = 3,
) -> int:
    added = 0
    for name in skill_names:
        skill = get_or_create_skill(db, name)
        if db.get(StudentSkill, (profile.user_id, skill.id)) is None:
            db.add(
                StudentSkill(
                    profile_id=profile.user_id,
                    skill_id=skill.id,
                    proficiency=proficiency,
                    years_experience=0,
                )
            )
            added += 1
    db.flush()
    return added
