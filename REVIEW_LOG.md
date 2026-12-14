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
| 2026-12-14 | Frontend milestone 3 — student dashboard | Complete, submitted |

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

## Open review threads

1. Milestone 4 instruction to be issued by the reviewer.
2. Playwright end-to-end suite is planned for Milestone 6; not installed yet.
3. Production bundle currently warns about a >500 kB chunk; route-level code splitting is queued for
   the performance milestone.
4. Docker build remains unverifiable locally (Docker not installed); artifacts will be static-validated.
