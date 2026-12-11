# CareerSphere — Development Plan & Status

> Maintained continuously. Legend: ✅ done · 🚧 in progress · ⬜ pending · ⚠️ blocked
> Last updated: 2026-12-11

## Environment baseline

| Requirement | Status | Notes |
|---|---|---|
| Node.js / npm | ✅ | Node v26.15.0, npm 11.21.3 |
| Python 3.12 | ✅ | Python 3.12.10 in backend virtualenv |
| Git | ✅ | Git 2.56.1 (not on system PATH in current shell; full path available) |
| PostgreSQL 16 | ✅ | PostgreSQL 16.16 portable cluster on `127.0.0.1:5432`; `careersphere` + `careersphere_test` |
| Docker | ⬜ | Not installed; Dockerfiles + Compose delivered, build verified only if runtime becomes available |
| Playwright | ⬜ | Installed with frontend dev dependencies |
| OpenCode Browse MCP | ⚠️ | Relay online, Brave extension reconnecting — ChatGPT review deferred until connected |

## Phase plan

### Phase 1 — Environment inspection & architecture ✅
- Inspect OS, drives, runtimes, network, browser automation.
- Create `ARCHITECTURE.md`, `DEVELOPMENT_PLAN.md`, README skeleton.
- Provision missing runtimes.

### Phase 2 — Project initialization 🚧
- ✅ Backend venv, pinned requirements, FastAPI app factory, settings, logging, health checks.
- ✅ Git repository, `.gitignore`, `.env.example` (initial commit pending).
- ⬜ Frontend Vite + TS + Tailwind setup, design tokens, routing shell.

### Phase 3 — Database schema & migrations ✅
- SQLAlchemy 2.1 models for all 13 modules.
- Alembic initial migration generated and applied; fresh-database migration verified.
- Idempotent seed script with demo admin/recruiter/students, companies, jobs, skills, resumes, applications and interview session.

### Phase 4 — Authentication & users ✅
- Register/login/refresh/logout/me endpoints, refresh rotation, password policy.
- RBAC guards, rate limiting, profile management, education/experience/skills CRUD.
- Tests: auth lifecycle, role enforcement, profile completeness.

### Phase 5 — Core recruitment ✅
- Companies CRUD + verification, jobs CRUD/search/filter/publish, saved jobs.
- Applications pipeline with status events and ownership checks.
- Notifications on relevant events.
- Tests: company/job lifecycle, search, application rules, notifications.

### Phase 6 — AI features (backend) ✅
- Resume upload + secure storage + PDF/DOCX/TXT parsing.
- Resume analysis rubric + optional LLM enrichment.
- Recommendation engine (TF-IDF + skills hybrid).
- Skill gap analysis with learning plan.
- AI interview assistant (question generation + answer rubric).
- Tests: parsing fixtures, scoring invariants, recommendations, skill gap, interviews.

### Phase 7 — Frontend ⬜
- Design system, auth flow with silent refresh, role-aware shell.
- Public: landing, job search/detail, company pages.
- Student: dashboard, profile, resumes/analysis, recommendations, skill gap, applications, interview, notifications, analytics.
- Recruiter: dashboard, company, jobs, applicants pipeline, analytics.
- Admin: dashboard, users, companies, jobs moderation, analytics.
- Loading/error/empty states throughout; responsive layout.

### Phase 8 — Integration & automated testing 🚧
- ✅ Backend pytest suite green on PostgreSQL (184 tests), Ruff clean.
- ⬜ Playwright E2E: auth, job browse/apply, recruiter pipeline, admin smoke.
- ⬜ Manual integration verification (API ↔ UI).
- ✅ Seed/reset scripts validated from a fresh database.

### Phase 9 — Security & performance review 🚧
- RBAC/object-level authorization matrix, upload hardening, JWT configuration.
- Security headers, CORS, rate limits, dependency audit.
- Query/index review, pagination, N+1 checks.
- ChatGPT reviewer round(s) via browser when available; validate and apply corrections.

### Phase 10 — Documentation & deployment ⬜
- README, API reference, deployment guide, security notes, review log.
- Dockerfiles, Compose, nginx config, production env checklist.
- Final full test run and demo instructions.

## Module tracker

| # | Module | Backend | Frontend | Tests | Status |
|---|---|---|---|---|---|
| 1 | Authentication & authorization | ✅ | ⬜ | ✅ | Backend done |
| 2 | Student profiles | ✅ | ⬜ | ✅ | Backend done |
| 3 | Recruiter & company management | ✅ | ⬜ | ✅ | Backend done |
| 4 | Job posting & management | ✅ | ⬜ | ✅ | Backend done |
| 5 | Resume upload & parsing | ✅ | ⬜ | ✅ | Backend done |
| 6 | AI resume evaluation | ✅ | ⬜ | ✅ | Backend done |
| 7 | Job recommendations | ✅ | ⬜ | ✅ | Backend done |
| 8 | Skill gap analysis | ✅ | ⬜ | ✅ | Backend done |
| 9 | Application tracking | ✅ | ⬜ | ✅ | Backend done |
| 10 | Interview preparation & AI assistant | ✅ | ⬜ | ✅ | Backend done |
| 11 | Notifications | ✅ | ⬜ | ✅ | Backend done |
| 12 | Admin dashboard | ✅ | ⬜ | ✅ | Backend done |
| 13 | Analytics & reporting | ✅ | ⬜ | ✅ | Backend done |

## Current bugs / blockers

- Brave/browse extension offline at inspection time; ChatGPT review to resume when connected.
- Docker unavailable locally; container files will be provided and statically validated, not built here.
- Frontend not started yet; backend API is feature-complete and tested.

## Technical decisions log

1. Sync SQLAlchemy 2.1 + psycopg 3 for reliability and straightforward testing.
2. Local-first deterministic AI; optional OpenAI-compatible enrichment behind env config.
3. httpOnly refresh cookie + in-memory access token (refresh rotation, revocation).
4. PostgreSQL for both app and test databases (no SQLite divergence).
5. React 18 + Vite + TanStack Query + Tailwind 3.4.
6. Versioned API under `/api/v1`; OpenAPI is the contract source for docs/Postman.

## Next task queue

1. Initialize Git repository and commit the tested backend baseline.
2. Scaffold the React + TypeScript + Tailwind frontend and role-aware shell.
3. Build public, student, recruiter and admin experiences against the live API.
4. Add Playwright E2E coverage and verify full-stack integration manually.
5. Resume ChatGPT milestone review when the browser reconnects; record it in `REVIEW_LOG.md`.
6. Deliver Docker/Compose, nginx, Postman collection, README and security notes.

