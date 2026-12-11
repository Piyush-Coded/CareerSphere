"""AI interview preparation sessions."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import DBSession, StudentUser
from app.api.pagination import build_page
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.enums import InterviewStatus, JobStatus
from app.models.interview import InterviewSession
from app.models.job import Job
from app.schemas.common import MessageResponse, Page
from app.schemas.interview import InterviewAnswerRequest, InterviewCreate, InterviewOut
from app.services.interview import evaluate_interview, generate_questions

router = APIRouter(prefix="/interviews", tags=["Interview assistant"])


def _owned_session(db: Session, session_id: uuid.UUID, user_id: uuid.UUID) -> InterviewSession:
    session = db.get(InterviewSession, session_id)
    if session is None:
        raise NotFoundError("Interview session not found")
    if session.student_id != user_id:
        raise PermissionDeniedError("You can only access your own interview sessions")
    return session


@router.post("", response_model=InterviewOut, status_code=status.HTTP_201_CREATED)
def start_interview(payload: InterviewCreate, user: StudentUser, db: DBSession) -> InterviewOut:
    job: Job | None = None
    if payload.job_id:
        job = db.get(Job, payload.job_id)
        if job is None or job.status != JobStatus.PUBLISHED:
            raise NotFoundError("Job not found")
    questions = generate_questions(payload.role_title, payload.difficulty)
    session = InterviewSession(
        student_id=user.id,
        job_id=job.id if job else None,
        role_title=payload.role_title,
        difficulty=payload.difficulty,
        questions=questions,
        answers=[],
        status=InterviewStatus.IN_PROGRESS,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return InterviewOut.model_validate(session)


@router.get("", response_model=Page[InterviewOut])
def list_interviews(
    user: StudentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
) -> Page[InterviewOut]:
    conditions = [InterviewSession.student_id == user.id]
    total = db.scalar(select(func.count(InterviewSession.id)).where(*conditions)) or 0
    sessions = db.scalars(
        select(InterviewSession)
        .where(*conditions)
        .order_by(InterviewSession.created_at.desc())
        .offset((page - 1) * size)
        .limit(size)
    ).all()
    return build_page([InterviewOut.model_validate(session) for session in sessions], total, page, size)


@router.get("/{session_id}", response_model=InterviewOut)
def get_interview(session_id: uuid.UUID, user: StudentUser, db: DBSession) -> InterviewOut:
    session = _owned_session(db, session_id, user.id)
    return InterviewOut.model_validate(session)


@router.post("/{session_id}/answers", response_model=InterviewOut)
def submit_answer(
    session_id: uuid.UUID, payload: InterviewAnswerRequest, user: StudentUser, db: DBSession
) -> InterviewOut:
    session = _owned_session(db, session_id, user.id)
    if session.status == InterviewStatus.COMPLETED:
        raise ConflictError("This interview is already completed")
    valid_ids = {int(question["id"]) for question in session.questions}
    if payload.question_id not in valid_ids:
        raise ValidationError("Unknown question id")

    answers = [dict(item) for item in session.answers]
    record = {
        "question_id": payload.question_id,
        "answer": payload.answer.strip(),
        "submitted_at": datetime.now(UTC).isoformat(),
    }
    for index, existing in enumerate(answers):
        if int(existing.get("question_id", 0)) == payload.question_id:
            answers[index] = record
            break
    else:
        answers.append(record)
    session.answers = answers
    db.commit()
    db.refresh(session)
    return InterviewOut.model_validate(session)


@router.post("/{session_id}/complete", response_model=InterviewOut)
def complete_interview(session_id: uuid.UUID, user: StudentUser, db: DBSession) -> InterviewOut:
    session = _owned_session(db, session_id, user.id)
    if session.status == InterviewStatus.COMPLETED and session.feedback:
        return InterviewOut.model_validate(session)
    if not session.answers:
        raise ValidationError("Answer at least one question before completing the interview")
    feedback = evaluate_interview(session.role_title, session.difficulty, session.questions, session.answers)
    session.feedback = feedback
    session.overall_score = feedback["overall_score"]
    session.status = InterviewStatus.COMPLETED
    db.commit()
    db.refresh(session)
    return InterviewOut.model_validate(session)


@router.delete("/{session_id}", response_model=MessageResponse)
def delete_interview(session_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    session = _owned_session(db, session_id, user.id)
    db.delete(session)
    db.commit()
    return MessageResponse(message="Interview session deleted")
