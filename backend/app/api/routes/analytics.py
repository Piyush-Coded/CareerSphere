"""Role-scoped analytics endpoints."""

from fastapi import APIRouter

from app.api.deps import AdminUser, DBSession, RecruiterUser, StudentUser
from app.models.profile import StudentProfile
from app.schemas.analytics import AdminAnalytics, RecruiterAnalytics, StudentAnalytics
from app.services.analytics import admin_analytics, recruiter_analytics, student_analytics
from app.services.profiles import get_or_create_profile

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/student", response_model=StudentAnalytics)
def my_student_analytics(user: StudentUser, db: DBSession) -> StudentAnalytics:
    profile = db.get(StudentProfile, user.id) or get_or_create_profile(db, user)
    db.commit()
    return StudentAnalytics.model_validate(student_analytics(db, user, profile))


@router.get("/recruiter", response_model=RecruiterAnalytics)
def my_recruiter_analytics(user: RecruiterUser, db: DBSession) -> RecruiterAnalytics:
    return RecruiterAnalytics.model_validate(recruiter_analytics(db, user))


@router.get("/admin", response_model=AdminAnalytics)
def platform_analytics(_: AdminUser, db: DBSession) -> AdminAnalytics:
    return AdminAnalytics.model_validate(admin_analytics(db))
