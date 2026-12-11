"""Analytics, reporting and shared aggregation schemas."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel

from app.models.enums import JobStatus


class StatusCount(BaseModel):
    status: str
    count: int


class NamedCount(BaseModel):
    name: str
    count: int


class TimePoint(BaseModel):
    date: date
    count: int


class StudentAnalytics(BaseModel):
    profile_completeness: int
    resume_count: int
    application_count: int
    applications_by_status: list[StatusCount]
    saved_jobs: int
    interview_sessions: int
    average_interview_score: float | None = None
    skill_count: int
    offer_count: int
    application_timeline: list[TimePoint]


class RecruiterJobPerformance(BaseModel):
    job_id: UUID
    title: str
    status: JobStatus
    views: int
    applications: int


class RecruiterAnalytics(BaseModel):
    companies: int
    jobs: int
    published_jobs: int
    applications: int
    unique_applicants: int
    hired: int
    average_match_score: float | None = None
    applications_by_status: list[StatusCount]
    top_jobs: list[RecruiterJobPerformance]
    application_timeline: list[TimePoint]


class PlatformTotals(BaseModel):
    users: int
    students: int
    recruiters: int
    companies: int
    jobs: int
    published_jobs: int
    applications: int
    resumes: int
    interviews: int


class AdminAnalytics(BaseModel):
    totals: PlatformTotals
    users_by_role: list[NamedCount]
    applications_by_status: list[StatusCount]
    jobs_by_status: list[StatusCount]
    top_skills: list[NamedCount]
    signups_timeline: list[TimePoint]
    application_timeline: list[TimePoint]
