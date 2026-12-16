# CareerSphere — ChatGPT Review Loop Log

> Loop protocol: **Inspect → Plan → Implement → Verify → Report → Wait**.
> Reviewer: ChatGPT conversation “Review CareerSphere Backend”.
> Rules: no secrets, credentials, personal data or private file contents are sent to the browser;
> every reviewer instruction is validated against the repository before it is applied.
> One entry per milestone. Each entry records the instruction, what changed, verification evidence,
> reviewer verdict and the next prompt. Paste-ready reports live in [docs/REVIEW_REPORTS.md](docs/REVIEW_REPORTS.md).

| Date | Milestone | Verdict |
|---|---|---|
| 2026-12-11 | Backend milestone 1 — security & API review | Conditional approval; 3 blocking + 5 medium findings |
| 2026-12-12 | Backend hardening (H1–H3, M1) | All blocking findings fixed and tested |
| 2026-12-12 | Frontend milestone 1 — auth, design system, role shell | Accepted |
| 2026-12-12 | Frontend milestone 2 — public website | Accepted |
| 2026-12-14 | Frontend milestone 3 — student dashboard | Accepted |
| 2026-12-14 | Frontend milestone 4 — recruiter workspace | Accepted |
| 2026-12-14 | Frontend milestone 5 - admin workspace | Accepted |
| 2026-12-14 | Milestone 6 - E2E, recommendations, performance, release | In progress |

## 1. Backend milestone 1 review (2026-12-11)

**Scope sent:** auth/token lifecycle, RBAC, application pipeline, resume upload/parsing, API error contracts.
**Verdict:** “NO — conditional approval” before treating the backend as frontend-ready.

Blocking findings:

- **H1 — Refresh rotation race.** Two concurrent refreshes of the same token could both pass the
  revocation check and mint two live sessions. Fix: row-level `SELECT … FOR UPDATE`, token families,
  `replaced_by_jti`, and whole-family revocation on reuse detection.
- **H2 — Application status race.** Concurrent status updates could both validate against the same
  previous state and fork the event timeline. Fix: row-locked application load for the transition,
  so exactly one transition wins and the loser receives `409`.
- **H3 — Resume parsing resource exhaustion.** Unbounded PDF pages, DOCX ZIP expansion and extracted
  text could exhaust memory/CPU. Fix: page cap, extracted-character cap, DOCX entry/size/compression
  limits, required OOXML parts, controlled `ResumeParseError` responses and cleanup.

Medium findings accepted: **M1** resume-count race (serialized uploads per student), **M4** CORS/CSRF
assumptions (documented + XHR guard tests), **M5** authz regression matrix (object-level tests).
M2/M3 were informational and applied where relevant.

**Remediation commit:** `e6aca18 fix(backend): harden auth rotation, app concurrency and document parsing`.
Tests added: concurrent refresh single-winner, rotated-token reuse revokes family, concurrent status
transitions do not fork the timeline, invalid DOCX/ZIP bomb rejection, PDF page cap, text cap,
upload-cap serialization. Backend suite: **189 passed**, Ruff clean. Migration
`3e9a41eac8a6_harden_refresh_token_families` applied with backfill for existing sessions.

## 2. Frontend milestone 1 — auth foundation (2026-12-12)

ChatGPT instruction: React/TS/Vite/Tailwind shell, in-memory access token, single-flight refresh,
role guards, auth screens, error normalization; no backend changes.

Delivered in `346a9d2`: design tokens, UI primitives, public/auth/app layouts, login, student and
recruiter registration, unauthorized/404/session-loading screens, route guards, role-safe redirects,
`docs/FRONTEND_INTEGRATION.md`, generated OpenAPI contract.

Verified: typecheck, lint, 6 tests, production build; live browser login for all three roles, session
survives reload via refresh cookie, cross-role access blocked, logout revokes the session.
**Verdict: accepted.** Next: Milestone 2 — public website.

## 3. Frontend milestone 2 — public website (2026-12-12)

Delivered in `87e267e`: Home, Features, How It Works, For Students, For Recruiters, About; responsive
public header/footer; reusable section components; no fabricated statistics, logos or testimonials.

Verified: typecheck, lint, 12 tests, build; all six routes at 1440×900 and 390×844, no horizontal
overflow, mobile drawer navigation, authenticated header shows the correct dashboard, no console
errors. **Verdict: accepted.** Next: Milestone 3 — student dashboard.

## 4. Frontend milestone 3 — student dashboard (2026-12-14)

Scope: profile, resumes, job discovery, applications, interviews, notifications, real backend only.

Delivered: `features/student/*` (API client, schemas, utils, 9 pages, apply/confirm dialogs, job card),
`components/data/*` (page header, pagination, status badge), `EmptyState`, `ErrorState`, `Progress`,
`Select`, `Textarea`, `Dialog`, `lib/files.ts`; router/nav/layout/type updates.
Fixed during browser verification: `Button` now uses `forwardRef` so Radix `Slot` triggers no longer
emit “function components cannot be given refs” console errors.

Live verification against PostgreSQL-backed FastAPI (student `student@careersphere.dev`):

- Dashboard renders real profile, 2 applications, 1 resume, 0→1 interview sessions, notifications.
- Profile edit saved, reflected after reload, then reverted.
- Resume upload/parse/download/delete; download returns `200`, correct `Content-Disposition` and bytes.
- Job search `React` → 1 role; job detail; apply with primary resume + cover letter → application
  detail with event timeline; duplicate apply → `409`; withdraw with reason → status + event recorded.
- Interview: 6 questions, save answer (17%), complete → 4/100 with per-question feedback.
- Notifications: mark read 1 → 0 unread.
- Object-level isolation: second student receives `403` for another student’s application, resume
  download and interview, and sees empty lists; forbidden application renders a safe “unavailable” screen.
- Console: **0 errors** across all student pages after the `Button` fix.
- Mobile 390×844: no horizontal overflow on dashboard, jobs, profile.

**Verdict: submitted, awaiting reviewer response.**

## 5. Frontend milestone 4 — recruiter workspace (2026-12-14)

Scope: recruiter dashboard, recruiter/company profile, job management and publishing, applicant
pipeline, resume access, scheduled interviews, notifications, real analytics.

Backend extension (required for M4): scheduled-interview module (`/api/v1/interview-schedules`) with
one active interview per application, terminal/past-time guards, notifications, seed data and 9 tests;
`/jobs/mine` gained `q`, `employment_type` and `experience_level` filters. Migration
`b6f5daf4d3c0_scheduled_interviews` applied.

Delivered: `features/recruiter/*` (API client, schemas, utils, 7 pages, schedule/status dialogs),
route-level lazy loading for every recruiter page, recruiter navigation, shared `ConfirmDialog`
in `components/feedback`, recruiter bell/notifications in `AppLayout`.

Live verification against PostgreSQL-backed FastAPI (recruiter `recruiter@careersphere.dev`):

- Created and published a job from the form (4 skills, salary, expiry, remote) → appeared in job list
  and public job API with status `published`.
- Student applied → recruiter applicant list, detail profile, cover letter, timeline, resume metadata.
- Resume detail/download: owner `200`, 1233 bytes, `text/plain`; second recruiter `403`.
- Status update `applied → screening` with note → timeline event, student notification, dashboard activity.
- Scheduled interview from the applicant page → candidate notified, appears in applicant panel,
  interview schedule page and dashboard. Marked completed → removed from upcoming, visible in history.
- Cross-recruiter isolation: second recruiter got `403` for the application, resume detail/download,
  job update and empty interview list; owner job update `200`.
- Analytics: 8 jobs / 8 published, 7 applications, 64% average match, pipeline breakdown, upcoming
  interviews and recent activity all from `/analytics/recruiter` and related endpoints.
- Console: 0 errors; mobile 390×844: no horizontal overflow on the interview schedule page.

Fixed during verification: schedule dialog on the applicant page now locks the application selector
(`lockApplication`), which previously rendered an empty selector.

**Verdict: accepted.** Next: Milestone 5 — admin workspace.

## 6. Frontend milestone 5 — admin workspace (2026-12-14)

Scope: platform overview, user management, company verification, job moderation, read-only
application monitoring, audit log and platform analytics — all from real backend data.

Backend additions required for complete monitoring (verified by a new 5-test module):
`GET /admin/users/{id}`; `GET /admin/jobs/{id}`; `GET /admin/applications` with search, status,
job, student, recruiter and company filters; `owner_id` filter on `/admin/companies`;
`recruiter_id`/`company_id` filters on `/admin/jobs`. No schema or migration changes.

Delivered: `features/admin/*` (API client, utils, distribution/activity components, 8 pages),
lazy routes for every admin page, admin navigation with seven sections, audit action formatting,
and live charts/timelines built only from actual aggregates.

Live verification against PostgreSQL-backed FastAPI (admin `admin@careersphere.dev`):

- Overview: 6 users (4 students, 1 recruiter), 3 companies, 7 jobs (all published), 6 applications,
  2 resumes, 2 interview sessions, 6 active accounts — matched `/admin/stats` exactly.
- Users: search returned the single matching account; opened a student detail with public profile,
  skills, experience, education and application history; deactivated and reactivated a test account,
  confirming the immediate action-state change and audit entries.
- Companies: verified and then unverified `PixelForge Studio` (state restored); success notices,
  confirm dialog, and audit entries recorded for both actions.
- Jobs: status filter produced the expected empty state; opened `Backend Python Engineer`, closed it
  through the confirmation dialog, then reopened it — public moderation state restored.
- Applications: six live applications with candidate/job context; opened a scored application
  showing status `Screening`, 75% match, cover letter, resume-metadata notice and full timeline.
- Audit log: six entries from the verification session; filtering by entity type `company` returned
  exactly two entries; actor links resolve to user detail.
- Analytics: totals, role distribution (4/1/1), application status distribution, job status (7/7
  published), top student skills and both timelines all matched live records.
- Non-admin access remains blocked by route guards; backend admin endpoints return `403` for students
  and recruiters (covered by tests).
- Console: 0 errors across all eight admin routes; mobile 390×844: no horizontal overflow on overview,
  users and analytics.

Backend: 203 pytest tests green; Ruff clean. Frontend: typecheck PASS, lint PASS (0 errors, two
pre-existing fast-refresh warnings), 32 tests PASS, production build PASS with admin page chunks.

Fixed during verification: corrected user-count pluralisation and replaced a misleading
“pipeline events tracked” subtitle with an accurate application total.

**Verdict: accepted.** Next: Milestone 6 — E2E, missing student features, performance and release polish.

## 7. Milestone 6 — E2E, recommendations, performance and release (2026-12-14)

Reviewer directive: Playwright E2E infrastructure and workflows, complete student recommendations and
skill-gap features from existing endpoints, security regression tests, bundle/performance work,
responsive polish, and release documentation.

_Work in progress._

## Open review threads

1. Milestone 6 instruction to be issued by the reviewer.
2. Student recommendations and skill-gap pages remain to be built.
3. Playwright end-to-end suite is planned for the testing milestone; not installed yet.
4. Production bundle still emits a chunk-size advisory; recruiter and admin routes are split, shared
   vendor chunks remain for the performance milestone.
5. Docker build remains unverifiable locally (Docker not installed); artifacts will be static-validated.
## 7) Milestone 6 — E2E, student recommendations/skill-gap, responsive/polish, docs

### Prompt given (summary)
- Complete M6: Playwright E2E infra + specs (auth/public/student/recruiter/admin/authorization/responsive), complete student recommendations + skill-gap from existing endpoints, security regression tests, performance optimization (initial JS <250KB gzip), responsive polish 1440/768/390, docs updates (FRONTEND_INTEGRATION/openapi/TESTING/DEPLOYMENT), run required commands with real outputs. No weakening backend protections. Stop after report.

### Actions taken
- Added Playwright config (rontend/playwright.config.ts) with webServer (backend+frontend), global setup/teardown seeding disposable data via real API (rontend/e2e/global-setup.ts, global-teardown.ts, helpers). Specs: auth, public, student, recruiter, admin, authorization, responsive.
- Student recommendations + skill-gap pages already wired to existing endpoints; routes lazy-loaded.
- Fixed responsive overflow at 390px (AppLayout min-w/overflow handling, PageHeader wrap/min-w-0, button max-width, admin/recruiter/student card/list wrapping). 
- Fixed Vitest picking up Playwright e2e specs by excluding e2e/** in ite.config.ts.
- Fixed Ruff import ordering in ackend/alembic/env.py.
- Added docs: docs/TESTING.md, docs/DEPLOYMENT.md; updated DEVELOPMENT_PLAN.md.

### Verification (real outputs)
- backend pytest -q -p no:cacheprovider: 203 passed, 0 failed (2 deprecation warnings: Starlette httpx testclient note; 422 constant name). Clean run after stopping overlapping pytest processes.
- backend uff check .: All checks passed.
- frontend 
pm run typecheck: pass.
- frontend 
pm run lint: pass (2 warnings, pre-existing uth-context fast-refresh only-export-components).
- frontend 
pm run test: 5 files passed, 32 tests passed.
- frontend 
pm run build: pass; initial entry index-BMrTYWv8.js 495.43 kB / gzip 150.46 kB (<250 KB gzip target); role workspaces lazy-loaded.
- frontend 
pm run test:e2e: 31 passed (1.6m).
- frontend 
pm run format:check: pass.

### Notes / blockers
- Docker unavailable locally; Docker runtime validation not executed (static only).
- No backend protections weakened; E2E uses disposable seeded data.
