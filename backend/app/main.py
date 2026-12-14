"""CareerSphere FastAPI application factory."""

from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    admin,
    analytics,
    applications,
    auth,
    companies,
    health,
    interviews,
    jobs,
    notifications,
    recommendations,
    resumes,
    scheduled_interviews,
    skills,
    students,
)
from app.core.config import settings
from app.core.errors import register_exception_handlers

logger = logging.getLogger("careersphere")


@asynccontextmanager
async def lifespan(_: FastAPI):
    logging.basicConfig(
        level=getattr(logging, settings.log_level.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s :: %(message)s",
    )
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    (settings.upload_path / "resumes").mkdir(parents=True, exist_ok=True)
    if settings.is_production and settings.enable_docs:
        logger.warning("API docs are enabled in production; consider setting ENABLE_DOCS=false")
    logger.info(
        "CareerSphere API ready (environment=%s, ai_provider=%s)",
        settings.environment,
        settings.ai_provider,
    )
    yield


def create_app() -> FastAPI:
    docs_enabled = settings.enable_docs
    app = FastAPI(
        title=settings.app_name,
        description=(
            "AI-powered career and recruitment platform. Students build profiles, upload resumes, "
            "receive AI evaluations, job recommendations and skill-gap plans, apply to jobs and "
            "prepare with an AI interview assistant. Recruiters manage companies, jobs and applicant "
            "pipelines. Admins moderate the platform and review analytics and audit logs."
        ),
        version=settings.app_version,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url=f"{settings.api_v1_prefix}/openapi.json" if docs_enabled else None,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    @app.middleware("http")
    async def security_and_logging(request: Request, call_next):
        request_id = uuid.uuid4().hex
        started = time.perf_counter()
        response = await call_next(request)
        duration_ms = (time.perf_counter() - started) * 1000
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.headers.setdefault("X-Request-ID", request_id)
        if settings.is_production:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.url.path.startswith(f"{settings.api_v1_prefix}/auth"):
            response.headers.setdefault("Cache-Control", "no-store")
        if request.url.path not in {f"{settings.api_v1_prefix}/health"}:
            logger.info(
                "%s %s -> %s (%.1f ms) [%s]",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                request_id,
            )
        return response

    register_exception_handlers(app)

    for module in (
        health,
        auth,
        students,
        skills,
        companies,
        jobs,
        resumes,
        applications,
        recommendations,
        interviews,
        scheduled_interviews,
        notifications,
        analytics,
        admin,
    ):
        app.include_router(module.router, prefix=settings.api_v1_prefix)

    @app.get("/", include_in_schema=False)
    def root() -> JSONResponse:
        return JSONResponse(
            {
                "name": settings.app_name,
                "version": settings.app_version,
                "docs": "/docs" if docs_enabled else None,
                "health": f"{settings.api_v1_prefix}/health",
            }
        )

    return app


app = create_app()
