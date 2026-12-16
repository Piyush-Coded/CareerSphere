# Staging Smoke Checklist (Run Only After Authorized Deploy)

## Preconditions
- [ ] Owner authorized staging deploy.
- [ ] Real backend URL and frontend URL recorded.
- [ ] A1 rewrite applied with real backend URL (authorized).
- [ ] Test accounts available (or register flow used).

## Backend health
- [ ] `GET /health` => 200 JSON status ok.
- [ ] `GET /health/ready` => 200 DB connected.
- [ ] No stack traces/secrets in responses.

## Auth / security
- [ ] Register student works.
- [ ] Login works; response returns access token; refresh cookie set.
- [ ] Refresh cookie is HttpOnly, Secure, SameSite=Lax (browser devtools).
- [ ] `GET /api/v1/auth/me` works with access token.
- [ ] Refresh flow works after access token expiry/401.
- [ ] Logout revokes refresh; protected call fails after logout.
- [ ] CORS blocks non-allowed origin (manual check).

## Core flows
- [ ] Student profile create/update.
- [ ] Resume upload (allowed type, <=5MB) succeeds.
- [ ] Resume download works for owner; unauthorized access denied.
- [ ] Resume delete works.
- [ ] Recruiter can create company/job (as designed).
- [ ] Student can apply to published job.
- [ ] Recruiter can view/update application status.

## Storage (R2 mode only)
- [ ] Uploaded object exists in private bucket (operator check).
- [ ] No public URL access.
- [ ] Download served via backend authorized endpoint only.

## Observability / rollback readiness
- [ ] Render logs show clean startup/migrations.
- [ ] Rollback target identified (previous Vercel/Render deploy).
- [ ] DB backup/restore point confirmed (Neon plan capability).

## Evidence to capture
- URLs tested, timestamps, HTTP results, screenshots/log snippets (no secrets), pass/fail per item.
