"""Resume upload, secure storage, parsing, analysis and downloads."""

from __future__ import annotations

import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import CurrentUser, DBSession, StudentUser
from app.core.config import settings
from app.core.errors import ConflictError, NotFoundError, PermissionDeniedError, ValidationError
from app.models.application import Application
from app.models.enums import JobStatus, ResumeStatus, UserRole
from app.models.job import Job, JobSkill
from app.models.profile import StudentProfile
from app.models.resume import Resume, ResumeAnalysis
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.resume import AnalyzeRequest, ResumeAnalysisOut, ResumeDetail, ResumeOut
from app.services.profiles import get_or_create_profile, sync_resume_skills
from app.services.resume_analyzer import analyze_resume
from app.services.resume_parser import (
    ALLOWED_EXTENSIONS,
    EXTENSION_MIME,
    ResumeParseError,
    extract_text,
    parse_resume_text,
)
from app.services.storage import (
    EmptyUploadError,
    ObjectNotFoundError,
    StagedUpload,
    StorageConsistencyError,
    StorageError,
    UploadTooLargeError,
    build_storage_backend,
)

router = APIRouter(prefix="/resumes", tags=["Resumes"])

logger = logging.getLogger("careersphere.resumes")
MAX_PER_STUDENT = 10


def get_storage_backend():
    """Build the configured storage backend for a request."""
    return build_storage_backend(settings)


def _owned_resume(db: Session, resume_id: uuid.UUID, user: User) -> Resume:
    resume = db.get(Resume, resume_id)
    if resume is None:
        raise NotFoundError("Resume not found")
    if resume.student_id != user.id:
        raise PermissionDeniedError("You can only access your own resumes")
    return resume


def _can_access(db: Session, resume: Resume, user: User) -> bool:
    if user.role == UserRole.ADMIN or resume.student_id == user.id:
        return True
    if user.role == UserRole.RECRUITER:
        return (
            db.scalar(
                select(Application.id)
                .join(Job, Job.id == Application.job_id)
                .where(Application.resume_id == resume.id, Job.recruiter_id == user.id)
                .limit(1)
            )
            is not None
        )
    return False


def _parse_and_store(resume: Resume, path: Path) -> None:
    text = extract_text(path)
    parsed = parse_resume_text(text)
    resume.raw_text = text
    resume.parsed_data = parsed
    resume.status = ResumeStatus.PARSED


@router.post("", response_model=ResumeDetail, status_code=status.HTTP_201_CREATED)
def upload_resume(
    user: StudentUser,
    db: DBSession,
    file: UploadFile = File(...),
    sync_skills: bool = Form(default=False),
) -> ResumeDetail:
    original_name = Path(file.filename or "resume").name[:255]
    extension = Path(original_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValidationError("Upload a PDF, DOCX, TXT or MD file")

    # Serialize uploads per student so concurrent requests cannot exceed the cap.
    db.execute(select(User.id).where(User.id == user.id).with_for_update())
    existing_count = db.scalar(select(func.count(Resume.id)).where(Resume.student_id == user.id)) or 0
    if existing_count >= MAX_PER_STUDENT:
        raise ConflictError(f"You can store up to {MAX_PER_STUDENT} resumes")

    stored_name = f"{uuid.uuid4().hex}{extension}"
    key = f"resumes/{stored_name}"
    content_type = EXTENSION_MIME[extension]
    max_bytes = settings.max_upload_mb * 1024 * 1024
    storage = get_storage_backend()
    staged: StagedUpload | None = None
    commit_attempted = False
    cleanup_failed = False

    def remove_object_best_effort() -> None:
        nonlocal cleanup_failed
        try:
            storage.delete(key)
        except ObjectNotFoundError:
            pass
        except StorageError:
            cleanup_failed = True
            logger.exception("Failed to roll back a resume object")

    def raise_after_cleanup(exc: Exception) -> None:
        if cleanup_failed:
            raise StorageConsistencyError(
                "Object rollback failed; manual reconciliation is required"
            ) from exc
        raise exc

    try:
        staged = storage.stage_upload(file.file, key, max_bytes, content_type)
        size = staged.size

        with staged.path.open("rb") as handle:
            head = handle.read(8)
        if extension == ".pdf" and not head.startswith(b"%PDF"):
            raise ValidationError("The file does not look like a valid PDF")
        if extension == ".docx" and not head.startswith(b"PK"):
            raise ValidationError("The file does not look like a valid DOCX")

        parsed_text = extract_text(staged.path)
        parsed = parse_resume_text(parsed_text)

        storage.commit(staged, key)
        commit_attempted = True

        resume = Resume(
            student_id=user.id,
            filename=original_name,
            stored_filename=stored_name,
            file_path=key,
            mime_type=content_type,
            size_bytes=size,
            raw_text=parsed_text,
            parsed_data=parsed,
            status=ResumeStatus.PARSED,
            is_primary=existing_count == 0,
        )
        db.add(resume)
        try:
            db.flush()
            if sync_skills:
                profile = get_or_create_profile(db, user)
                sync_resume_skills(db, profile, parsed.get("skills", []))
            db.commit()
        except Exception:
            db.rollback()
            raise
    except (UploadTooLargeError, EmptyUploadError) as exc:
        db.rollback()
        raise ValidationError(str(exc)) from exc
    except StorageError as exc:
        db.rollback()
        if commit_attempted:
            remove_object_best_effort()
            raise_after_cleanup(exc)
        raise exc
    except ResumeParseError as exc:
        db.rollback()
        if commit_attempted:
            remove_object_best_effort()
            if cleanup_failed:
                raise StorageConsistencyError(
                    "Object rollback failed; manual reconciliation is required"
                ) from exc
        raise ValidationError(str(exc)) from exc
    except Exception as exc:
        db.rollback()
        if commit_attempted:
            remove_object_best_effort()
            raise_after_cleanup(exc)
        raise
    finally:
        if staged is not None:
            staged.cleanup()

    db.refresh(resume)
    return ResumeDetail.model_validate(resume)


@router.get("", response_model=list[ResumeOut])
def list_resumes(user: StudentUser, db: DBSession) -> list[ResumeOut]:
    resumes = db.scalars(
        select(Resume).where(Resume.student_id == user.id).order_by(Resume.created_at.desc())
    ).all()
    return [ResumeOut.model_validate(resume) for resume in resumes]


@router.get("/{resume_id}", response_model=ResumeDetail)
def get_resume(resume_id: uuid.UUID, user: CurrentUser, db: DBSession) -> ResumeDetail:
    resume = db.get(Resume, resume_id)
    if resume is None:
        raise NotFoundError("Resume not found")
    if not _can_access(db, resume, user):
        raise PermissionDeniedError("You cannot access this resume")
    return ResumeDetail.model_validate(resume)


@router.get("/{resume_id}/download")
def download_resume(resume_id: uuid.UUID, user: CurrentUser, db: DBSession) -> StreamingResponse:
    resume = db.get(Resume, resume_id)
    if resume is None:
        raise NotFoundError("Resume not found")
    if not _can_access(db, resume, user):
        raise PermissionDeniedError("You cannot access this resume")

    storage = get_storage_backend()
    if not storage.exists(resume.file_path):
        raise NotFoundError("Resume file is missing")
    safe_filename = resume.filename.replace("\\", "\\\\").replace('"', '\\"')
    headers = {"Content-Disposition": f'attachment; filename="{safe_filename}"'}
    return StreamingResponse(
        storage.iter_download(resume.file_path),
        media_type=resume.mime_type,
        headers=headers,
    )


@router.post("/{resume_id}/parse", response_model=ResumeDetail)
def reparse_resume(resume_id: uuid.UUID, user: StudentUser, db: DBSession) -> ResumeDetail:
    resume = _owned_resume(db, resume_id, user)
    storage = get_storage_backend()
    try:
        with storage.temp_object(resume.file_path, suffix=Path(resume.file_path).suffix) as path:
            _parse_and_store(resume, path)
    except ObjectNotFoundError as exc:
        raise NotFoundError("Resume file is missing") from exc
    except ResumeParseError as exc:
        resume.status = ResumeStatus.FAILED
        db.commit()
        raise ValidationError(str(exc)) from exc
    db.commit()
    db.refresh(resume)
    return ResumeDetail.model_validate(resume)


@router.post("/{resume_id}/sync-skills", response_model=MessageResponse)
def sync_skills(resume_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    resume = _owned_resume(db, resume_id, user)
    skills = (resume.parsed_data or {}).get("skills", [])
    if not skills:
        raise ValidationError("No skills were detected in this resume; re-parse it first")
    profile = get_or_create_profile(db, user)
    added = sync_resume_skills(db, profile, skills)
    db.commit()
    return MessageResponse(message=f"{added} new skill(s) added to your profile")


@router.put("/{resume_id}/primary", response_model=ResumeOut)
def set_primary_resume(resume_id: uuid.UUID, user: StudentUser, db: DBSession) -> ResumeOut:
    resume = _owned_resume(db, resume_id, user)
    db.query(Resume).filter(Resume.student_id == user.id, Resume.is_primary.is_(True)).update(
        {"is_primary": False}
    )
    resume.is_primary = True
    db.commit()
    db.refresh(resume)
    return ResumeOut.model_validate(resume)


@router.delete("/{resume_id}", response_model=MessageResponse)
def delete_resume(resume_id: uuid.UUID, user: StudentUser, db: DBSession) -> MessageResponse:
    resume = _owned_resume(db, resume_id, user)
    was_primary = resume.is_primary
    key = resume.file_path
    mime_type = resume.mime_type
    storage = get_storage_backend()

    with storage.temp_object(key, suffix=Path(key).suffix) as backup:
        try:
            storage.delete(key)
        except ObjectNotFoundError as exc:
            raise NotFoundError("Resume file is missing") from exc

        try:
            db.delete(resume)
            db.flush()
            if was_primary:
                replacement = db.scalar(
                    select(Resume)
                    .where(Resume.student_id == user.id)
                    .order_by(Resume.created_at.desc())
                    .limit(1)
                )
                if replacement:
                    replacement.is_primary = True
            db.commit()
        except Exception as exc:
            db.rollback()
            try:
                storage.restore(key, backup, mime_type)
            except StorageError as restore_exc:
                logger.exception("Failed to restore a resume object after a database failure")
                raise StorageConsistencyError(
                    "Object restore failed; manual reconciliation is required"
                ) from restore_exc
            raise exc

    return MessageResponse(message="Resume deleted")


@router.post("/{resume_id}/analyze", response_model=ResumeAnalysisOut)
def analyze(
    resume_id: uuid.UUID, payload: AnalyzeRequest, user: StudentUser, db: DBSession
) -> ResumeAnalysisOut:
    resume = _owned_resume(db, resume_id, user)
    if not resume.raw_text:
        raise ValidationError("Parse the resume before analyzing it")

    job: Job | None = None
    if payload.job_id:
        job = db.scalar(
            select(Job)
            .options(selectinload(Job.company), selectinload(Job.job_skills).selectinload(JobSkill.skill))
            .where(Job.id == payload.job_id)
        )
        if job is None:
            raise NotFoundError("Job not found")
        if job.status != JobStatus.PUBLISHED:
            raise ValidationError("You can only analyze against a published job")

    profile = db.get(StudentProfile, user.id) or get_or_create_profile(db, user)
    result = analyze_resume(resume, job=job, profile=profile)
    analysis = ResumeAnalysis(
        resume_id=resume.id,
        job_id=job.id if job else None,
        overall_score=result["overall_score"],
        ats_score=result["ats_score"],
        keyword_match_score=result["keyword_match_score"],
        completeness_score=result["completeness_score"],
        impact_score=result["impact_score"],
        strengths=result["strengths"],
        weaknesses=result["weaknesses"],
        suggestions=result["suggestions"],
        summary=result["summary"],
        provider=result["provider"],
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    return ResumeAnalysisOut.model_validate(analysis)


@router.get("/{resume_id}/analyses", response_model=list[ResumeAnalysisOut])
def list_analyses(
    resume_id: uuid.UUID,
    user: StudentUser,
    db: DBSession,
    limit: int = Query(default=20, ge=1, le=100),
) -> list[ResumeAnalysisOut]:
    resume = _owned_resume(db, resume_id, user)
    analyses = db.scalars(
        select(ResumeAnalysis)
        .where(ResumeAnalysis.resume_id == resume.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .limit(limit)
    ).all()
    return [ResumeAnalysisOut.model_validate(analysis) for analysis in analyses]
