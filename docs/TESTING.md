# Testing Guide

## Scope
Milestone 6 adds automated E2E coverage (Playwright) on top of the existing backend pytest suite and frontend Vitest unit tests.

## Prerequisites
- Python venv at `backend/.venv` (or project venv) with backend deps installed.
- Node.js 18+ and frontend deps installed (`npm ci` in `frontend/`).
- PostgreSQL running and reachable via `backend/.env` `DATABASE_URL`.
- For E2E: backend can start on `127.0.0.1:8000`; frontend on `127.0.0.1:5173` (Playwright `webServer` starts them automatically unless already running).

## Backend (pytest)
```powershell
cd D:\CareerSphere\backend
..\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
..\.venv\Scripts\python.exe -m ruff check .
```
Notes:
- Tests use the configured test DB; do not run overlapping pytest processes against the same test DB.
- Security regression coverage includes: auth refresh rotation/reuse/logout/CSRF header, deactivated account blocking, object-level resume/application access, duplicate applications, invalid status transitions, concurrent refresh/status handling, upload restrictions.

## Frontend unit tests (Vitest)
```powershell
cd D:\CareerSphere\frontend
npm run test
npm run typecheck
npm run lint
npm run format:check
```
Vitest excludes `e2e/**` (Playwright specs run separately).

## E2E (Playwright)
```powershell
cd D:\CareerSphere\frontend
npx playwright install chromium   # first time
npm run test:e2e
```
Config: `frontend/playwright.config.ts`.
- `webServer` starts backend (`uvicorn`, `RATE_LIMIT_PER_MINUTE=1000`) and frontend (`vite`) with `reuseExistingServer: true`.
- `globalSetup` seeds disposable E2E data via real backend API (unique runId; student/recruiter/admin users, company, jobs, application, resume). Data is written to gitignored `frontend/e2e/.data/e2e.json`.
- `globalTeardown` closes jobs, deletes empty companies, deactivates disposable accounts.
- Specs: `auth`, `public`, `student`, `recruiter`, `admin`, `authorization` (RBAC/object isolation/CSRF/refresh/deactivation/invalid transitions), `responsive` (390/768/1440).

## Build / performance check
```powershell
cd D:\CareerSphere\frontend
npm run build
```
Confirm initial app entry chunk gzip size (<250 KB target) and that role workspaces are lazy-loaded route chunks.

## Manual smoke (optional)
- Start backend: `uvicorn app.main:app --host 127.0.0.1 --port 8000`
- Start frontend: `npm run dev -- --host 127.0.0.1 --port 5173`
- Demo logins (password `DemoPass123!`): `student@careersphere.dev`, `recruiter@careersphere.dev`, `admin@careersphere.dev`.
