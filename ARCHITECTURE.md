# CareerSphere — Architecture

AI-powered career and recruitment platform connecting students, recruiters and administrators.

## 1. System overview

```
┌────────────────────────────┐        ┌─────────────────────────────┐
│  React + TypeScript SPA    │  HTTPS │  FastAPI application        │
│  Vite · Tailwind · Query   │ ─────▶ │  JWT auth · RBAC · services │
│  React Router · Recharts   │        │  SQLAlchemy 2.0             │
└────────────────────────────┘        └───────────┬─────────────────┘
                                                  │ psycopg 3
                                      ┌───────────▼─────────────────┐
                                      │  PostgreSQL 16              │
                                      │  normalized relational data │
                                      └─────────────────────────────┘
                                                  │
                                      ┌───────────▼─────────────────┐
                                      │  Local filesystem (resumes) │
                                      │  Pluggable LLM provider     │
                                      │  (local heuristics default) │
                                      └─────────────────────────────┘
```

- **Backend**: layered FastAPI service — API routers → service layer → SQLAlchemy models.
- **Frontend**: single-page React application, role-aware routing, server state via TanStack Query.
- **Database**: PostgreSQL, schema managed by Alembic migrations. Test suite runs against a dedicated PostgreSQL database.
- **AI**: deterministic, explainable local engine (resume parsing/scoring, TF-IDF matching, skill-gap,
  interview rubric) with an optional OpenAI-compatible provider used only to enrich summaries when configured.
  The product is fully functional without any paid API key.

## 2. Backend structure

```
backend/
├── app/
│   ├── main.py                 # app factory, middleware, routers, exception handlers
│   ├── core/
│   │   ├── config.py           # pydantic-settings, environment validation
│   │   ├── security.py         # password hashing, JWT encode/decode
│   │   ├── rate_limit.py       # in-process sliding-window limiter
│   │   └── errors.py           # domain exceptions + handlers
│   ├── db/
│   │   ├── base.py             # DeclarativeBase, naming conventions
│   │   └── session.py          # engine, SessionLocal, get_db
│   ├── models/                 # SQLAlchemy ORM entities
│   ├── schemas/                # Pydantic v2 request/response contracts
│   ├── api/
│   │   ├── deps.py             # current user, role guards, pagination
│   │   └── routes/             # auth, students, companies, jobs, resumes, ...
│   ├── services/               # business logic (parsing, scoring, analytics, ...)
│   ├── ai/                     # provider abstraction + local inference helpers
│   └── seed.py                 # idempotent demo data
├── alembic/                    # migrations (single initial revision + evolution)
├── tests/                      # pytest: unit + API integration (real PostgreSQL)
├── requirements.txt
└── Dockerfile
```

### Design rules

1. Routers stay thin: validate input, enforce authorization, call services, return schemas.
2. Services accept a SQLAlchemy `Session` and have no FastAPI dependencies (directly unit-testable).
3. ORM entities never cross the API boundary; Pydantic response models are explicit.
4. All timestamps are UTC (`DateTime(timezone=True)`); UUID primary keys for entities exposed in URLs.
5. Enums are stored as portable `VARCHAR` (SQLAlchemy `Enum(native_enum=False)`) for clean migration paths.
6. Files are never trusted: size, extension and MIME checked; stored under UUID names outside the web root and
   served only through authenticated endpoints.
7. The AI provider is optional: every feature has a deterministic local implementation with clear explanations.

## 3. Data model (entities)

| Entity | Purpose | Key relationships |
|---|---|---|
| `User` | identity, role, credentials, verification | 1–1 student profile, 1–N jobs, notifications |
| `RefreshToken` | refresh-token rotation/revocation | N–1 user |
| `StudentProfile` | candidate profile | 1–1 user; 1–N education, experience, skills, resumes |
| `Education`, `Experience` | structured profile entries | N–1 profile |
| `Skill`, `StudentSkill` | normalized skill catalogue + proficiency | M–N profiles, jobs |
| `Company` | employer organisation | 1–N jobs; N–1 recruiter owner |
| `Job`, `JobSkill` | job postings with required/preferred skills | N–1 company/recruiter; M–N skills |
| `Resume` | uploaded file + extracted text + parsed JSON | N–1 student; 1–N analyses |
| `ResumeAnalysis` | scored AI evaluation | N–1 resume, optional job |
| `SavedJob` | bookmarks | student + job unique pair |
| `Application`, `ApplicationEvent` | application pipeline + audit trail | student + job unique pair; N–1 resume |
| `InterviewSession` | AI interview questions, answers, feedback | N–1 student, optional job |
| `Notification` | in-app notifications | N–1 user |
| `AuditLog` | administrative/security actions | optional user |

**Integrity rules**: unique email (case-insensitive), unique company slug, unique application per
(student, job), one primary resume per student, cascade deletes for owned children, restricted deletes
for referenced records.

## 4. Authentication & authorization

- Access token: JWT HS256, 30 min, contains `sub` (user UUID), `role`, `type=access`, `jti`, `exp`, `iat`.
- Refresh token: JWT 7 days, `type=refresh`, persisted (hashed jti tracked in `refresh_tokens`) and rotated on
  every use. Delivered as an **httpOnly, SameSite=Lax cookie** (Secure in production); browser keeps the access
  token in memory only, so tokens are not exposed to XSS via localStorage.
- Silent refresh on app load / 401 responses; logout revokes the refresh token server-side and clears the cookie.
- Passwords: Argon2id via `pwdlib`; policy ≥ 8 chars with upper, lower and digit; no password ever logged.
- RBAC: `student`, `recruiter`, `admin` enforced by dependency guards on every protected route. Object-level
  checks (job owner, application parties, resume owner) are enforced in routers/services.
- Auth endpoints are rate-limited (`429` after 10 attempts/minute/IP). Responses are generic to prevent user
  enumeration.
- CORS restricted to configured origins; security headers (`nosniff`, frame denial, referrer policy) added by
  middleware. OpenAPI docs can be disabled in production via env.

## 5. AI design

### Resume parsing (`services/resume_parser.py`)
1. Extract text: PDF (`pypdf`), DOCX (`python-docx`), TXT/MD.
2. Normalize whitespace; detect sections (summary, skills, experience, education, projects, certifications).
3. Extract email/phone/links with validated regexes; build structured lists with date ranges.
4. Extract skill tokens against the curated skill catalogue using word-boundary matching.
5. Persist `parsed_data` JSON; optionally sync extracted skills to the student profile (explicit flag).

### Resume evaluation (`services/resume_analyzer.py`)
Explainable rubric, each 0–100:
- **Completeness (25%)** — contact, summary, skills, experience, education, quantified achievements.
- **ATS readiness (25%)** — parseable structure, section headings, contact block, length, no tables/images reliance.
- **Keyword match (30%)** — when a job is supplied: required/preferred skill coverage + TF-IDF cosine similarity
  of resume and job text. Without a job: coverage against the student's target skills/profile.
- **Impact (20%)** — action verbs, numbers/metrics, result-oriented phrasing.
Output: overall score, component scores, strengths, weaknesses, prioritized suggestions, summary. An optional
LLM summary is appended when `AI_PROVIDER=openai`; failure falls back silently to local output.

### Job recommendations (`services/recommendations.py`)
Hybrid ranker over published, non-expired jobs:
- 45% TF-IDF cosine similarity (resume text or profile text ↔ job description/requirements)
- 35% skill coverage (required skills weighted double)
- 10% location/remote fit
- 10% recency + experience-level alignment
Each recommendation returns a score and human-readable reasons. Missing resume falls back to profile text.

### Skill gap (`services/skill_gap.py`)
Compares job required/preferred skills with student proficiencies: `matched`, `weak`, `missing`, readiness score,
prioritized learning plan with curated resources and estimated effort.

### Interview assistant (`services/interview.py`)
- Generates role-category-specific question sets by difficulty (behavioral, technical, role-specific), optionally
  enriched by LLM. Deterministic bank guarantees offline operation.
- Evaluates answers with a rubric: structure (STAR markers), specificity (metrics/examples), relevance (keyword
  coverage vs question focus), and clarity (length/readability). Returns per-answer feedback and next steps.

### Provider abstraction (`ai/provider.py`)
`AIProvider.complete(system, user) -> str | None`. `LocalProvider` is a no-op (features already deterministic);
`OpenAIProvider` calls an OpenAI-compatible chat-completions endpoint with timeout/retry guard. Configured via
`AI_PROVIDER`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`. No key is required or committed.

## 6. API design

- Base path `/api/v1`; JSON; bearer auth; standard error envelope `{"detail": "..."}`.
- Pagination: `page` (≥1), `size` (1–100) with `{items, total, page, size, pages}`.
- OpenAPI at `/api/v1/openapi.json`, Swagger UI at `/docs` (non-production), ReDoc at `/redoc`.
- Postman collection generated from the OpenAPI document and committed under `docs/`.
- Full endpoint catalogue: `docs/API.md` and the live OpenAPI schema.

## 7. Frontend architecture

```
frontend/src/
├── api/            # axios client, typed endpoint modules, DTOs
├── components/     # design system + layout + feedback states
├── context/        # AuthProvider (access token in memory, silent refresh)
├── hooks/          # reusable query/mutation hooks
├── pages/          # public, student, recruiter, admin areas
├── lib/            # formatting, constants, query client
└── types/          # shared TypeScript types mirroring API contracts
```

- Vite + React + TypeScript, Tailwind CSS design system (indigo/violet brand, slate neutrals).
- TanStack Query for caching/loading/error handling; Axios interceptor performs silent token refresh once.
- Role-aware navigation and route guards; protected pages render skeleton loaders and actionable error states.
- Responsive: mobile drawer navigation, fluid grids, accessible focus states, WCAG-friendly contrast.
- Forms use client validation mirroring backend rules; server errors mapped to fields/global banner.

## 8. Testing strategy

- **Unit**: password/JWT security, resume parsing, analyzer scoring, recommendation ranking, skill-gap, interview
  evaluation, rate limiter.
- **API integration**: real FastAPI app + real PostgreSQL test database; isolated transaction/database per test run;
  covers auth/RBAC, profiles, companies/jobs, resume upload/parse/analyze, recommendations, applications pipeline,
  notifications, admin, analytics.
- **E2E**: Playwright against Vite dev server + FastAPI backend, using seeded demo accounts and unique users.
- CI-ready commands documented in README; coverage target ≥ 80% for backend services/routes.

## 9. Security summary

See `docs/SECURITY.md`. Highlights: Argon2id, rotated httpOnly refresh cookies, RBAC + object-level checks,
rate limiting, strict upload validation, ORM parameterization, no secrets in repo, configurable CORS/HTTPS,
audit logging for admin actions, generic auth errors, Pydantic validation everywhere.

## 10. Deployment

`docker-compose.yml` provisions PostgreSQL 16, the FastAPI container (uvicorn/gunicorn) and an Nginx-served
frontend build. Migrations run before application start. Environment is supplied via `.env` (never committed).
Production notes (TLS, secrets, reverse proxy, backups, scaling, AI provider) in `docs/DEPLOYMENT.md`.

## 11. Key decisions & trade-offs

| Decision | Rationale |
|---|---|
| Sync SQLAlchemy + psycopg 3 | Simple, robust, threadpool-friendly for this workload; fewer async footguns in services/tests. |
| Local-first AI with optional LLM | Deterministic, testable, zero-cost demo; paid dependency never required for core functionality. |
| Refresh token cookie + in-memory access token | Reduces XSS token theft surface vs localStorage; silent refresh keeps UX seamless. |
| TF-IDF instead of embeddings by default | No network dependency, explainable, fast for catalogue sizes; embeddings can be added behind provider interface. |
| Portable PostgreSQL for local dev | No Docker requirement; production uses managed PostgreSQL/Compose. |
| Tailwind CSS 3.4 | Mature, predictable plugin ecosystem and build output. |
