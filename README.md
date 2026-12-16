# CareerSphere

CareerSphere is an AI-assisted career platform connecting students and recruiters.

- **Backend:** FastAPI + SQLAlchemy + PostgreSQL (Alembic migrations, JWT auth)
- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **AI:** Local-first deterministic analysis with optional OpenAI-compatible enrichment (`AI_PROVIDER=local` by default)
- **Tests:** Pytest (backend), Vitest (frontend unit), Playwright (E2E)

## Repository layout

```
backend/    FastAPI app, Alembic migrations, pytest suite
frontend/   React/Vite app, Vitest unit tests, Playwright E2E
docs/       API summary, frontend integration contract, testing, deployment, OpenAPI export
deploy/     nginx example config
```

## Prerequisites

- Python 3.12+ (3.11+ should work)
- Node.js 18+ and npm
- PostgreSQL 14+ (local or remote)
- (Optional) Docker + Docker Compose for containerized run

## Quick start (non-Docker, Windows PowerShell)

### 1) PostgreSQL

Create a database and user (adjust names/passwords as you like):

```sql
CREATE USER careersphere WITH PASSWORD 'change_me';
CREATE DATABASE careersphere OWNER careersphere;
-- test DB (used by pytest)
CREATE DATABASE careersphere_test OWNER careersphere;
GRANT ALL PRIVILEGES ON DATABASE careersphere TO careersphere;
GRANT ALL PRIVILEGES ON DATABASE careersphere_test TO careersphere;
```

> The app reads `DATABASE_URL` / `TEST_DATABASE_URL` from `backend/.env`.

### 2) Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env: set DATABASE_URL, TEST_DATABASE_URL, SECRET_KEY (long random string)
```

Run migrations:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

(Optional) seed deterministic demo data (idempotent; requires `SEED_DEMO_PASSWORD` in `.env`):

```powershell
.\.venv\Scripts\python.exe -m app.seed
```

Start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- API: http://127.0.0.1:8000/api/v1
- Health: http://127.0.0.1:8000/api/v1/health
- OpenAPI (dev): http://127.0.0.1:8000/docs (when `ENABLE_DOCS=true`)

### 3) Frontend

```powershell
cd frontend
npm ci
Copy-Item .env.example .env   # optional; default points to /api/v1
npm run dev -- --host 127.0.0.1 --port 5173
```

Open http://127.0.0.1:5173.

Vite proxies `/api` to `http://127.0.0.1:8000` (see `frontend/vite.config.ts`).

## Demo accounts (only after running `python -m app.seed`)

Password is the value of `SEED_DEMO_PASSWORD` (default in `.env.example`: `DemoPass123!`).

| Role | Email |
|---|---|
| Student | student@careersphere.dev |
| Student | jamie@careersphere.dev |
| Recruiter | recruiter@careersphere.dev |
| Admin | admin@careersphere.dev |

> Do not use demo credentials in production. Change/remove seeded accounts and rotate secrets.

## Environment configuration

### Backend (`backend/.env`)

| Variable | Purpose |
|---|---|
| `ENVIRONMENT` | `development` / `production` / `test` |
| `SECRET_KEY` | **Required.** Long random secret for JWT signing (min 32 chars). |
| `DATABASE_URL` | PostgreSQL DSN (`postgresql+psycopg://user:pass@host:5432/db`) |
| `TEST_DATABASE_URL` | Separate DB used by pytest |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `FRONTEND_URL` | Public frontend URL (used for links/CORS context) |
| `ENABLE_DOCS` | Expose `/docs`/`/redoc` (disable in production if desired) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT access token lifetime (default 30) |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh token lifetime (default 7) |
| `COOKIE_SECURE` | `true` in production (HTTPS only) |
| `COOKIE_DOMAIN` | Set to your domain in production if needed |
| `RATE_LIMIT_PER_MINUTE` | Auth-sensitive rate limit |
| `UPLOAD_DIR` | Resume upload storage path (must be writable/persistent) |
| `MAX_UPLOAD_MB` | Upload size cap |
| `AI_PROVIDER` | `local` (default) or OpenAI-compatible provider |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | Only for optional external AI provider |
| `SEED_DEMO_PASSWORD` | Password used by `python -m app.seed` (dev only) |

### Frontend (`frontend/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API base (default `/api/v1`; proxied in dev, reverse-proxied in prod) |

## Database migrations & seeding

- Apply migrations: `python -m alembic upgrade head` (from `backend/`)
- Create a new migration (dev): `python -m alembic revision --autogenerate -m "message"`
- Seed demo data: `python -m app.seed` (idempotent; safe to re-run). Requires `SEED_DEMO_PASSWORD`.

## Tests & quality checks

See [docs/TESTING.md](docs/TESTING.md) for full details.

```powershell
# Backend
cd backend
.\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m ruff check .

# Frontend
cd frontend
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
npm run format:check
```

## Docker (local/demo profile; static-validated, runtime not verified here)

Docker runtime was **not available** in this environment, so compose was not executed. Docker files are statically validated against actual ports/envs/commands. `docker-compose.yml` is a **local/demo HTTP profile** (not production TLS).

```bash
# set a real secret first (required; no placeholder default)
# PowerShell: $env:SECRET_KEY = python -c "import secrets; print(secrets.token_hex(32))"
# bash: export SECRET_KEY="$(openssl rand -hex 32)"
docker compose up --build
```

- Frontend: http://localhost:5173 (nginx serving built SPA, proxies `/api` to backend)
- Backend: http://localhost:8000/api/v1
- Local profile uses `ENVIRONMENT=development` + `COOKIE_SECURE=false` for HTTP localhost; for production use HTTPS + `ENVIRONMENT=production` + `COOKIE_SECURE=true` + restricted CORS/secret manager.

Before release, run on a Docker-capable machine and smoke core flows (register/login, student apply, recruiter pipeline, admin overview).

## Production notes (summary)

- Set a strong random `SECRET_KEY`; set `COOKIE_SECURE=true` behind HTTPS.
- Set `CORS_ORIGINS` to your real frontend origin(s) only.
- Serve frontend as static build (`frontend/dist`) behind nginx; proxy `/api` to backend.
- Run `alembic upgrade head` on deploy; keep `UPLOAD_DIR` on persistent storage.
- Disable/limit docs as appropriate; keep rate limits enabled.
- Do not deploy demo seed credentials. Review [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [docs/TESTING.md](docs/TESTING.md) — test commands & E2E details
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — deployment & production checklist
- [docs/FRONTEND_INTEGRATION.md](docs/FRONTEND_INTEGRATION.md) — frontend/backend contract
- [docs/openapi.json](docs/openapi.json) — exported OpenAPI spec
- [ARCHITECTURE.md](ARCHITECTURE.md) — architecture overview
- [REVIEW_LOG.md](REVIEW_LOG.md) — milestone/review record

## Production-readiness checklist

- [ ] Strong `SECRET_KEY` set; no secrets committed
- [ ] `COOKIE_SECURE=true`, HTTPS enabled, CORS restricted to real origins
- [ ] PostgreSQL provisioned; `alembic upgrade head` applied
- [ ] `UPLOAD_DIR` persistent; upload limits configured
- [ ] Demo/seed credentials removed or rotated
- [ ] Backend tests pass (`pytest -q`)
- [ ] Frontend checks pass (typecheck/lint/test/build/test:e2e/format)
- [ ] Docker compose smoke run completed in a Docker-capable environment
- [ ] Monitoring/logging configured per your platform
