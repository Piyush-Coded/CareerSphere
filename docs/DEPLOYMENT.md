# Deployment Guide (CareerSphere)

## Status / honesty
- This document is a deployment-readiness runbook. It does **not** mean staging/production is deployed.
- No cloud resources were created by this audit. No GitHub remote/push was performed.
- Real R2 integration is **not** runtime-verified (A2 local private-storage adapter was verified with mocks; PostgreSQL-backed resume flow verified separately). Live cloud staging requires separate authorization.

## Target architecture (owner-approved direction, pending provider/eligibility confirmation)
- Frontend: Vercel (or equivalent static host that supports same-origin `/api` rewrites). Target cost 0.
- Backend: Render FastAPI web service (or equivalent). Target cost 0.
- Database: Neon PostgreSQL. Target cost 0.
- Resume storage: Cloudflare R2 private bucket (optional for MVP; local storage is dev-only). Target cost 0.
- Constraint: total monthly cost 0; verify free-tier eligibility/quota/billing before creating resources. Do not add paid subscriptions.

## Non-negotiable deployment requirements
- Backend must run with `ENVIRONMENT=production`.
- `SECRET_KEY` must be a long random value (>=32 chars), not a placeholder.
- `COOKIE_SECURE=true` in production (HTTPS only).
- `CORS_ORIGINS` must contain explicit deployed frontend origin(s) only (no `*`).
- `FRONTEND_URL` must be the deployed frontend origin.
- Keep auth model unchanged: HS256 access JWT, refresh-token rotation/reuse detection, HttpOnly refresh cookie, `SameSite=Lax`, Secure production cookie, DB-backed role checks.
- Resume storage must remain private (no public bucket/object URLs). Downloads go through authenticated backend endpoint.
- Do not expose secrets/DB URLs/JWTs/passwords/private resume contents/provider credentials in logs, docs, or commits.

## Pre-deploy gates (owner action/decision required)
1. **GitHub (G1):** create private repo / confirm remote / authorize push. No remote exists currently.
2. **Hosting eligibility/budget (G6/G8):** confirm $0 eligibility and no payment method requirement for chosen providers.
3. **Provider selection:** confirm Neon/Render/Vercel/R2 (or alternatives) after eligibility check.
4. **Cloud resources:** create Neon DB, Render service, Vercel project, R2 bucket/keys only when authorized.
5. **A1 (frontend-backend connection):** implement `frontend/vercel.json` same-origin `/api` rewrite ONLY after real backend URL exists and A1 is explicitly authorized. No placeholder URL.
6. **Staging deploy (G7):** only after explicit authorization.
7. **Production promotion:** only after staging verification and explicit authorization.

## Backend (Render) configuration
### Build / start
- Root: `backend`
- Python runtime: 3.12 (matches Dockerfile/tests).
- Build command:
  ```bash
  pip install -r requirements.txt
  ```
- Start command:
  ```bash
  python -m alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```
- Health check path: `/health` (liveness) or `/health/ready` (readiness; checks DB).

### Required environment variables (production)
Set in Render dashboard (never commit values):
- `ENVIRONMENT=production`
- `SECRET_KEY=<long-random-32+-chars>`
- `DATABASE_URL=<neon-postgresql-connection-string>`
- `CORS_ORIGINS=https://<real-frontend-domain>`
- `FRONTEND_URL=https://<real-frontend-domain>`
- `COOKIE_SECURE=true`
- `ENABLE_DOCS=false` (recommended)
- `LOG_LEVEL=INFO`
- `ACCESS_TOKEN_EXPIRE_MINUTES=30`
- `REFRESH_TOKEN_EXPIRE_DAYS=7`
- `RATE_LIMIT_PER_MINUTE=10` (tune as needed)
- `MAX_UPLOAD_MB=5`

Storage (choose one):
- Local (NOT recommended for Render ephemeral disk; only for controlled single-instance/dev):
  - `STORAGE_BACKEND=local`
  - `UPLOAD_DIR=uploads`
- R2 private bucket (recommended when authorized/configured):
  - `STORAGE_BACKEND=r2`
  - `R2_ACCOUNT_ID=<account-id>` (or provide `R2_ENDPOINT_URL`)
  - `R2_BUCKET=<private-bucket-name>`
  - `R2_ACCESS_KEY_ID=<key-id>`
  - `R2_SECRET_ACCESS_KEY=<secret>`
  - `R2_ENDPOINT_URL=<optional explicit endpoint>`

Optional AI enrichment:
- `AI_PROVIDER=local` (default, no external key)
- or `AI_PROVIDER=openai` + `AI_API_KEY` + optional `AI_BASE_URL`/`AI_MODEL` (only if owner approves external service/cost/data flow)

Do not set `SEED_DEMO_PASSWORD` in production. Do not run seed in production.

## Database (Neon)
- Create a PostgreSQL database/role in Neon (authorized action only).
- Use the Neon connection string as `DATABASE_URL`.
- Ensure the URL is PostgreSQL (app normalizes `postgres://`/`postgresql://` to `postgresql+psycopg://`).
- Run migrations on deploy/start via `python -m alembic upgrade head` (already in start command).
- Backups/retention/PITR: confirm Neon plan capabilities before relying on them; document actual settings in the deploy report.

## Frontend (Vercel)
### Build settings
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci` (or default)

### Environment variables
- `VITE_API_BASE_URL=/api/v1` (default; works with same-origin rewrite)

### Same-origin API routing (A1 - BLOCKED until real backend URL exists)
The frontend uses cookie-based refresh + `Authorization: Bearer` access tokens. For split frontend/backend hosting, use a same-origin rewrite so browser requests go to the frontend origin and are proxied to backend `/api/*`.
- Required file: `frontend/vercel.json` (NOT created yet; gated).
- Required value: real Render backend origin (https).
- See `docs/review-packets/a1-proxy-spec.md` for the exact required config shape. Do not apply with a placeholder.

## R2 private resume storage (authorized setup only)
1. Create a private R2 bucket (no public access).
2. Create least-privilege S3-compatible credentials for the bucket.
3. Set backend env vars listed above.
4. Verify upload/download/delete through the CareerSphere API (authenticated). Do not use public object URLs.
5. Confirm size limit (app enforces 5 MB) and allowed types (`.pdf`, `.docx`, `.txt`, `.md`).
6. Confirm rollback: switching back to local requires moving objects and is not automatic; prefer deciding backend before real uploads.

## Minimal smoke test (after authorized deploy)
- `GET https://<backend>/health` returns 200.
- `GET https://<backend>/health/ready` returns 200 with DB connected.
- Frontend loads over HTTPS.
- Register/login works; refresh cookie is set with Secure + HttpOnly + SameSite=Lax.
- Authenticated `/api/v1/auth/me` works.
- Student resume upload/download/delete works (R2 mode if enabled).
- CORS allows only deployed frontend origin.
- No secrets in browser-visible config beyond intended public API base.

## Rollback
- **Frontend (Vercel):** roll back to previous deployment in Vercel dashboard; verify `/api` rewrite still points to intended backend.
- **Backend (Render):** redeploy previous commit/image; keep DB migrations backward-compatible. If a migration is destructive, stop and require owner decision (none planned).
- **DB:** use Neon restore/branch/backup capability per actual plan; confirm before production. Do not run destructive DB operations.
- **Storage:** do not delete R2 objects during rollback. If reverting storage backend, reconcile object keys before enabling.

## Local development (reference)
1. PostgreSQL running; create DB/user and set `backend/.env` (see `backend/.env.example`).
2. Backend:
   ```powershell
   cd D:\CareerSphere\backend
   .\.venv\Scripts\python.exe -m alembic upgrade head
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```
3. Frontend:
   ```powershell
   cd D:\CareerSphere\frontend
   npm ci
   npm run dev -- --host 127.0.0.1 --port 5173
   ```
4. Open `http://127.0.0.1:5173`.

## Docker templates
- `docker-compose.yml` is a local/demo HTTP profile (not production TLS). Not runtime-validated in this environment.
- `docker-compose.prod.yml` is a template requiring operator-supplied secrets/HTTPS/reverse proxy. Not runtime-validated.
- For real production, prefer managed Neon/Render/Vercel per owner plan; do not introduce Docker as a new deployment dependency without authorization.
