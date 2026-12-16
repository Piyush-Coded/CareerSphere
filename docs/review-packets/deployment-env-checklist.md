# Deployment Environment Checklist (Templates Only - No Values)

## Backend (Render) required
- [ ] `ENVIRONMENT=production`
- [ ] `SECRET_KEY` = long random value (>=32 chars), unique
- [ ] `DATABASE_URL` = Neon PostgreSQL connection string
- [ ] `CORS_ORIGINS` = `https://<real-frontend-domain>` (explicit, no wildcard)
- [ ] `FRONTEND_URL` = `https://<real-frontend-domain>`
- [ ] `COOKIE_SECURE=true`
- [ ] `ENABLE_DOCS=false`
- [ ] `LOG_LEVEL=INFO`
- [ ] `API_V1_PREFIX=/api/v1`

## Backend storage
- [ ] `STORAGE_BACKEND=r2` (recommended) or `local` (dev/single-instance only)
- [ ] `MAX_UPLOAD_MB=5`
- [ ] If R2: `R2_ACCOUNT_ID` or `R2_ENDPOINT_URL`
- [ ] If R2: `R2_BUCKET`
- [ ] If R2: `R2_ACCESS_KEY_ID`
- [ ] If R2: `R2_SECRET_ACCESS_KEY`

## Backend optional
- [ ] `ACCESS_TOKEN_EXPIRE_MINUTES=30`
- [ ] `REFRESH_TOKEN_EXPIRE_DAYS=7`
- [ ] `RATE_LIMIT_PER_MINUTE=10`
- [ ] `AI_PROVIDER=local` (default) or `openai` with owner-approved key
- [ ] `SEED_DEMO_PASSWORD` NOT set in production

## Frontend (Vercel)
- [ ] `VITE_API_BASE_URL=/api/v1`
- [ ] A1 rewrite configured with real backend URL (BLOCKED until authorized)

## Pre-deploy verification
- [ ] No secrets committed (`.env` ignored)
- [ ] Neon DB created and reachable (authorized)
- [ ] `alembic upgrade head` succeeds against target DB
- [ ] `/health` and `/health/ready` return 200
- [ ] Real CORS origin matches deployed frontend exactly
- [ ] R2 bucket private; credentials least-privilege (if used)

## Do not
- Do not use placeholders in production env.
- Do not set wildcard CORS.
- Do not enable public resume bucket access.
- Do not run seed in production.
