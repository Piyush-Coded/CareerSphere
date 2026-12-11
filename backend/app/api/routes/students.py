"""Student profile, education, experience and skill endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DBSession, StudentUser
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.enums import UserRole
from app.models.profile import Education, Experience, StudentProfile, StudentSkill
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.profile import (
    EducationCreate,
    EducationOut,
    EducationUpdate,
    ExperienceCreate,
    ExperienceOut,
    ExperienceUpdate,
    PublicStudentProfile,
    StudentProfileOut,
    StudentProfileUpdate,
    StudentSkillCreate,
    StudentSkillOut,
    StudentSkillUpdate,
)
from app.services.profiles import get_or_create_profile, upsert_student_skill

router = APIRouter(prefix="/students", tags=["Student profiles"])


def _load_profile(db: DBSession, user_id: uuid.UUID) -> StudentProfile | None:
    return db.scalar(
        select(StudentProfile)
        .options(
            selectinload(StudentProfile.education),
            selectinload(StudentProfile.experience),
            selectinload(StudentProfile.student_skills).selectinload(StudentSkill.skill),
            selectinload(StudentProfile.user),
        )
        .where(StudentProfile.user_id == user_id)
    )


@router.get("/me/profile", response_model=StudentProfileOut)
def get_my_profile(user: StudentUser, db: DBSession) -> StudentProfileOut:
    get_or_create_profile(db, user)
    db.commit()
    loaded = _load_profile(db, user.id)
    assert loaded is not None
    return StudentProfileOut.model_validate(loaded)


@router.put("/me/profile", response_model=StudentProfileOut)
def update_my_profile(payload: StudentProfileUpdate, user: StudentUser, db: DBSession) -> StudentProfileOut:
    profile = get_or_create_profile(db, user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    loaded = _load_profile(db, user.id)
    assert loaded is not None
    return StudentProfileOut.model_validate(loaded)


@router.get("/{user_id}/profile", response_model=PublicStudentProfile)
def get_public_profile(user_id: uuid.UUID, viewer: CurrentUser, db: DBSession) -> PublicStudentProfile:
    if viewer.role == UserRole.STUDENT and viewer.id != user_id:
        raise PermissionDeniedError("Students can only view their own profile here")
    target = db.get(User, user_id)
    if target is None or target.role != UserRole.STUDENT:
        raise NotFoundError("Student profile not found")
    profile = _load_profile(db, user_id)
    if profile is None:
        raise NotFoundError("Student profile not found")
    return PublicStudentProfile.model_validate(profile)


@router.post("/me/education", response_model=EducationOut, status_code=status.HTTP_201_CREATED)
def add_education(payload: EducationCreate, user: StudentUser, db: DBSession) -> EducationOut:
    profile = get_or_create_profile(db, user)
    existing = db.scalar(select(Education.id).where(Education.profile_id == profile.user_id).limit(1))
    if existing is not None and len(profile.education) >= 15:
        raise ConflictError("You can add up to 15 education entries")
    entry = Education(profile_id=profile.user_id, **payload.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return EducationOut.model_validate(entry)


@router.put("/me/education/{education_id}", response_model=EducationOut)
def update_education(
    education_id: uuid.UUID, payload: EducationUpdate, user: StudentUser, db: DBSession
) -> EducationOut:
    entry = db.get(Education, education_id)
    if entry is None or entry.profile_id != user.id:
        raise NotFoundError("Education entry not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(entry, field, value)
    if entry.start_year and entry.end_year and entry.end_year < entry.start_year:
        raise ValidationError("End year cannot be earlier than start year")
    db.commit()
    db.refresh(entry)
    return EducationOut.model_validate(entry)


@router.delete("/me/education/{education_id}", response_model=MessageResponse)
def delete_education(education_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    entry = db.get(Education, education_id)
    if entry is None or entry.profile_id != user.id:
        raise NotFoundError("Education entry not found")
    db.delete(entry)
    db.commit()
    return MessageResponse(message="Education entry removed")


@router.post("/me/experience", response_model=ExperienceOut, status_code=status.HTTP_201_CREATED)
def add_experience(payload: ExperienceCreate, user: StudentUser, db: DBSession) -> ExperienceOut:
    profile = get_or_create_profile(db, user)
    if len(profile.experience) >= 20:
        raise ConflictError("You can add up to 20 experience entries")
    entry = Experience(profile_id=profile.user_id, **payload.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return ExperienceOut.model_validate(entry)


@router.put("/me/experience/{experience_id}", response_model=ExperienceOut)
def update_experience(
    experience_id: uuid.UUID, payload: ExperienceUpdate, user: StudentUser, db: DBSession
) -> ExperienceOut:
    entry = db.get(Experience, experience_id)
    if entry is None or entry.profile_id != user.id:
        raise NotFoundError("Experience entry not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(entry, field, value)
    if entry.is_current and entry.end_date is not None:
        raise ValidationError("Current roles cannot have an end date")
    if entry.end_date and entry.end_date < entry.start_date:
        raise ValidationError("End date cannot be earlier than start date")
    db.commit()
    db.refresh(entry)
    return ExperienceOut.model_validate(entry)


@router.delete("/me/experience/{experience_id}", response_model=MessageResponse)
def delete_experience(experience_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    entry = db.get(Experience, experience_id)
    if entry is None or entry.profile_id != user.id:
        raise NotFoundError("Experience entry not found")
    db.delete(entry)
    db.commit()
    return MessageResponse(message="Experience entry removed")


@router.get("/me/skills", response_model=list[StudentSkillOut])
def list_my_skills(user: StudentUser, db: DBSession) -> list[StudentSkillOut]:
    profile = get_or_create_profile(db, user)
    links = db.scalars(
        select(StudentSkill)
        .options(selectinload(StudentSkill.skill))
        .where(StudentSkill.profile_id == profile.user_id)
    ).all()
    return [StudentSkillOut.model_validate(link) for link in links]


@router.post("/me/skills", response_model=StudentSkillOut)
def add_or_update_skill(payload: StudentSkillCreate, user: StudentUser, db: DBSession) -> StudentSkillOut:
    profile = get_or_create_profile(db, user)
    if len(profile.student_skills) >= 50:
        raise ConflictError("You can add up to 50 skills")
    link = upsert_student_skill(
        db,
        profile,
        payload.skill_name,
        payload.proficiency,
        payload.years_experience,
    )
    db.commit()
    db.refresh(link)
    return StudentSkillOut.model_validate(link)


@router.put("/me/skills/{skill_id}", response_model=StudentSkillOut)
def update_skill(
    skill_id: int, payload: StudentSkillUpdate, user: StudentUser, db: DBSession
) -> StudentSkillOut:
    link = db.get(StudentSkill, (user.id, skill_id))
    if link is None:
        raise NotFoundError("Skill not found on your profile")
    link.proficiency = payload.proficiency
    link.years_experience = payload.years_experience
    db.commit()
    db.refresh(link)
    return StudentSkillOut.model_validate(link)


@router.delete("/me/skills/{skill_id}", response_model=MessageResponse)
def delete_skill(skill_id: int, user: StudentUser, db: DBSession) -> MessageResponse:
    link = db.get(StudentSkill, (user.id, skill_id))
    if link is None:
        raise NotFoundError("Skill not found on your profile")
    db.delete(link)
    db.commit()
    return MessageResponse(message="Skill removed")


@router.get("/{user_id}/skills", response_model=list[StudentSkillOut])
def get_public_skills(
    user_id: uuid.UUID,
    viewer: CurrentUser,
    db: DBSession,
    q: str | None = Query(default=None, max_length=80),
) -> list[StudentSkillOut]:
    if viewer.role != UserRole.ADMIN and viewer.role != UserRole.RECRUITER and viewer.id != user_id:
        raise PermissionDeniedError("You cannot view this student's skills")
    stmt = (
        select(StudentSkill)
        .options(selectinload(StudentSkill.skill))
        .where(StudentSkill.profile_id == user_id)
    )
    links = db.scalars(stmt).all()
    if q:
        query = q.lower()
        links = [link for link in links if query in link.skill.name.lower()]
    return [StudentSkillOut.model_validate(link) for link in links]
