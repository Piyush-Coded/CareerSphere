# A1 Proxy Spec (BLOCKED - DO NOT APPLY WITHOUT REAL URL + AUTHORIZATION)

## Status
- **Blocked / not authorized to implement.**
- `frontend/vercel.json` must NOT be created until:
  1. A real backend URL exists (Render service deployed and verified), and
  2. The owner explicitly authorizes A1 implementation.

## Why
Frontend uses `VITE_API_BASE_URL=/api/v1` and cookie-based refresh (`withCredentials`). For split Vercel frontend + Render backend, same-origin `/api/*` rewrite is required so refresh cookies are first-party and CORS/cookie behavior is stable.

## Exact file to create when authorized
Path: `frontend/vercel.json`

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://<REAL-BACKEND-HOST>/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

## Required checks before applying
- Replace `<REAL-BACKEND-HOST>` with the actual deployed backend origin (HTTPS). No placeholder may be committed.
- Confirm backend `CORS_ORIGINS` includes the real frontend origin.
- Confirm backend `COOKIE_SECURE=true`, `FRONTEND_URL` is the real frontend origin.
- Confirm `VITE_API_BASE_URL=/api/v1` remains set.
- After deploy: verify login, refresh, logout, resume upload/download through the frontend.

## Security notes
- Do not use wildcard CORS.
- Do not expose backend secrets in Vercel env.
- Do not point rewrite to an HTTP backend.
