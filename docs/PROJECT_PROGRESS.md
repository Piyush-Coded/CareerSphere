# PROJECT PROGRESS

## Snapshot (2026-12-15, local)
- Project: CareerSphere (RC1, feature-frozen). Branch `main` @ `e148c81`.
- Working tree: DIRTY. Pre-existing uncommitted work preserved; A2 touched only the five authorized backend files plus review docs.
- Communication bridge: VERIFIED end-to-end (real send/capture/verbatim handoff).
- Cloud-first direction: approved in principle. Local Docker removed/not required.

## Status
| Item | Status |
|---|---|
| Dev milestones 1-6 | COMPLETE |
| Phase 7 static config | APPROVED (ChatGPT) |
| Local Docker runtime | SUPERSEDED (not required; no Docker used) |
| Option A implementation specification | APPROVED (spec only) |
| A2 backend storage implementation | ACCEPTED — ChatGPT final approval |
| A2 key-prefix hardening | APPROVED (ChatGPT) |
| A2 Ruff full backend | PASS |
| A2 dependency-free unit checks | PASS — 19 passed |
| A2 storage tests collected | 25 (included in the 46-test DB run) |
| A2 DB-backed pytest | PASS — 46 tests, exit 0, isolated PostgreSQL 16.16 |
| A2 final acceptance | APPROVED (ChatGPT, verified bridge) |
| A1 `frontend/vercel.json` | NOT CREATED — waiting for actual backend hosting URL |
| ChatGPT owner/OpenCode plan | RECEIVED — PLAN, saved verbatim |
| Read-only status report | COMPLETE — main @ e148c81; 55 modified + 23 untracked paths preserved; no remote |
| Temporary PostgreSQL execution plan | EXECUTED — checksum verified, loopback DB isolated, server stopped, temp data removed |
| A2 PostgreSQL verification report | COMPLETE — evidence saved in `docs/review-packets/` |
| A2 final acceptance response | SAVED VERBATIM — `docs/review-packets/a2-final-acceptance-response.txt` |
| Hosting decision report | PREPARED — Vercel/Cloudflare/Render/Neon/R2 research; no owner decision yet |
| Cloud deployment | NOT STARTED |
| GitHub remote/commit/push | NOT AUTHORIZED (no remote configured) |
| Cloud resources/DB/migrations | NOT AUTHORIZED |

## A2 implementation details
- Added `backend/app/services/storage.py` with `LocalStorageBackend` (default) and private `R2StorageBackend`.
- Added R2 settings to `backend/app/core/config.py`; local storage remains default.
- Updated `backend/app/api/routes/resumes.py` to use streamed temp-file staging, guaranteed cleanup, streamed downloads, temp-object reparse and delete backup/restore.
- Preserved `Resume.file_path` format (`resumes/<uuid><extension>`), `MAX_UPLOAD_MB=5`, `_owned_resume()` and `_can_access()`.
- Sync routes keep synchronous boto3 operations in FastAPI's worker thread, off the async event loop.
- No public R2 URLs; no credential or resume-content logging.
- Compensating storage failures raise `StorageConsistencyError` for explicit reconciliation instead of silent logging.
- Centralized `validate_resume_key()` now enforces `resumes/<safe-filename>` on every local and R2 storage operation.
- Added `boto3>=1.34,<2` to `backend/requirements.txt`; no install or cloud credential was used.

## Verification evidence
- `compileall`: `compile_ok`.
- Ruff changed files and full backend: `All checks passed!`.
- `pytest --collect-only`: 25 storage tests collected; no import errors.
- Dependency-free pytest outside the DB-backed suite: `19 passed in 0.77s`.
- DB-backed pytest: PASS — `pytest tests/test_resume_storage.py tests/test_resumes.py -q` exited 0 with 46 passing tests against isolated PostgreSQL 16.16 on `127.0.0.1:55432`.
- Warnings: two Starlette deprecations and one pytest cache permission warning; none caused test failures or tracked-file changes.
- Temporary PostgreSQL: checksum verified, version confirmed 16.16, single loopback listener confirmed, test DB identity confirmed, server stopped, no leftover process, port released, temp root removed.
- `git diff --check` on A2 files and updated docs: PASS.

## Current gates / unresolved items
- A2 final acceptance: COMPLETE. ChatGPT decision `APPROVE — A2 FINAL ACCEPTANCE` captured through the verified bridge.
- Real Cloudflare R2 integration remains untested; A2 acceptance covers implementation and mocked R2 behavior only. Future live R2 verification requires separate cloud authorization.
- Owner must separately authorize: hosting provider selection, cloud resource/bucket creation, payment method, DB creation/migration, GitHub remote/commit/push, deployment, Vercel plan/use decision.
- Vercel Hobby public/commercial eligibility remains unresolved; likely ToS risk for public/commercial CareerSphere use.
- R2 payment method and overage risk require owner acceptance.
- Same-origin proxy behavior for Set-Cookie, multipart uploads and request-body limits remains to be verified in remote staging after authorization.

## PostgreSQL testing result
- Owner explicitly authorized temporary portable PostgreSQL testing for A2 only.
- PostgreSQL 16.16 EDB Windows x64 build 16.16-4 was downloaded from the official source, matched the published SHA-256 exactly, and was extracted only into `C:\Users\piyus\AppData\Local\Temp\opencode\cs-pg16-verify`.
- An isolated `careersphere_test` database was initialized on loopback `127.0.0.1:55432`; no existing, cloud or production database was touched.
- After testing, the server was stopped, all temporary binaries/data/log files were removed, and the port was released.
- Full evidence: `docs/review-packets/a2-postgresql-verification-report.txt` and `docs/review-packets/a2-postgresql-test-output.txt`.

## Last decisions
- ChatGPT: **APPROVE** — revised Option A implementation specification only (not implementation).
- Owner: **APPROVE A2** — private R2 storage adapter, local backend implementation authorized with strict boundaries.
- ChatGPT A2 report review: **INVESTIGATE** — preliminary report accepted; audit required.
- ChatGPT A2 audit decision: **MODIFY** — key-prefix hardening required; A2 conditionally accepted pending PostgreSQL integration verification.
- ChatGPT key-hardening review: **APPROVE — key-hardening correction**. A2 overall remains **CONDITIONAL** until PostgreSQL-backed tests pass.
- ChatGPT loop continuation: **APPROVE / STOP** — no further in-scope action can satisfy the remaining gate without owner authorization.
- ChatGPT full-handoff plan: **PLAN** — phased owner/OpenCode execution plan with separate approval gates.
- ChatGPT final A2 review: **APPROVE — A2 FINAL ACCEPTANCE** — PostgreSQL verification accepted; A2 status is ACCEPTED.

## Next action
- A2 is accepted. Documentation has been updated with the verification evidence and the verbatim ChatGPT decision.
- Provide a read-only status report and STOP.
- Next owner task: review `docs/review-packets/hosting-decision-report.txt` and settle provider eligibility, monthly budget and billing exposure.
- Do not create accounts or cloud resources through OpenCode yet.
- A1 remains blocked until an actual backend URL exists and A1 is explicitly authorized.
- No GitHub remote, commit, push, staging deployment, production deployment, auth/security change or unrelated project change is authorized.

## 2026-12-16 — Student UAT (live)
- Result: **BLOCKED** (deployment routing). Homepage renders; /login /register /features /jobs and /api/v1/* on Vercel return 404. Student authenticated flows not testable.
- Fix needed before retest: push rontend/vercel.json and redeploy Vercel; confirm Render CORS/FRONTEND_URL/COOKIE_SECURE.
- Report: docs/review-packets/student-user-acceptance-report.md.

## 2026-12-16 — CS-AUTH-001 release state
- Commit/push: `e9a4eb0` pushed normally to origin/main; unrelated dirty/untracked files preserved.
- Deployment: Vercel status on e9a4eb0 = success; backend defensive 503 handler confirmed live.
- PASS: `/register` redirect, `/register/student` render, invalid registration 422, health/ready 200 connected, safe JSON DB errors (no plain-text 500/SQL leak).
- BLOCKED: all successful auth/session flows (register 201, duplicate 409, login 200/401, refresh, logout, protected route) because DB-backed endpoints return 503 in production.
- ChatGPT decision after post-deploy report: **INVESTIGATE — READ-ONLY ONLY**.
- Read-only investigation result: Render start command, deployment logs, production schema, alembic version and exact production exception are not accessible from here; no confirmation of missing migrations. Report saved: docs/review-packets/cs-auth-001-readonly-investigation-report.txt.
- Current gate: **HOLD — owner-side verification required** (ChatGPT decision after investigation). No further changes authorized.
- Owner evidence needed: Render actual Start Command and latest deployment logs (`alembic upgrade head` success/failure), confirmation app/migration target same intended DB (no secrets), and Neon read-only results for `alembic_version` table/version plus expected application tables.
- Verbatim decision: docs/review-packets/cs-auth-001-readonly-investigation-chatgpt-response-20261216.txt.
