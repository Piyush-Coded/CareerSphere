# Rollback Plan (Staging/Production)

## Principles
- No destructive DB operations without owner decision.
- Do not delete storage objects during rollback.
- Preserve evidence (logs, deployment IDs, timestamps).

## Frontend (Vercel)
- Trigger: frontend errors, broken routing, bad A1 rewrite.
- Action: promote previous successful Vercel deployment.
- Verify: home/login loads, `/api/v1/health` or app API calls resolve through rewrite, auth refresh works.
- Note: if rollback crosses an API contract change, rollback backend in lockstep.

## Backend (Render)
- Trigger: 5xx on health/ready, migration/startup failure, auth/regression.
- Action: redeploy previous known-good commit/build.
- Verify: `/health`, `/health/ready`, login, `/auth/me`, resume download.
- If failure is env-related: revert env var change (record old/new names only, never secret values).

## Database / migrations
- Current migrations are additive (`initial_schema`, `refresh_token_families`, `scheduled_interviews`); no destructive migration detected in this audit.
- Preferred rollback: app rollback first; keep schema forward-compatible.
- If a future migration causes issue: stop and require owner decision; use Neon backup/restore/PITR only when authorized and impact understood.

## R2 storage
- If R2 errors: switch `STORAGE_BACKEND` only if safe (local not suitable for Render ephemeral disk). Prefer fixing credentials/bucket config.
- Never delete objects to "fix" rollback.
- If DB/object inconsistency suspected: use storage consistency logs and reconcile manually.

## Decision points requiring owner
- Any DB restore/PITR/destructive action.
- Any paid plan change to enable backup/retention.
- Switching providers or changing auth/security model.
