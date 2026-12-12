# CareerSphere — Frontend Integration Contract

Source of truth: the FastAPI application and `docs/openapi.json` (generated from the app).
Frontend base URL: `VITE_API_BASE_URL=/api/v1` (Vite proxies `/api` to `http://127.0.0.1:8000`).

## Authentication

| Method | Path | Body | Response | Notes |
|---|---|---|---|---|
| POST | `/auth/register` | `RegisterRequest` | `TokenResponse` | Roles `student` / `recruiter` only |
| POST | `/auth/login` | `LoginRequest` | `TokenResponse` | JSON login |
| POST | `/auth/refresh` | — | `TokenResponse` | Requires refresh cookie + `X-Requested-With: XMLHttpRequest` |
| POST | `/auth/logout` | — | `MessageResponse` | Requires `X-Requested-With`, revokes session |
| GET | `/auth/me` | — | `User` | Bearer access token |
| PATCH | `/auth/me` | `{ full_name }` | `User` | Bearer access token |
| POST | `/auth/change-password` | `ChangePasswordRequest` | `MessageResponse` | Bearer access token |

### Token model

- Access token: JWT HS256, 30 minutes, kept **in memory only** (`src/lib/api/client.ts`).
- Refresh token: HttpOnly `SameSite=Lax` cookie scoped to `/api/v1/auth`, rotated on every refresh.
- A 401 triggers one single-flight refresh, then one retry of the original request.
- Refresh failure clears in-memory state and routes the user to sign in.
- `X-Requested-With: XMLHttpRequest` is required for refresh and logout.

## Response contracts

Pagination (`Page<T>`):

```json
{ "items": [], "total": 0, "page": 1, "size": 20, "pages": 0 }
```

Errors are `{ "detail": "message" }`; Pydantic 422 bodies use
`{ "detail": [{ "loc": ["body", "field"], "msg": "...", "type": "..." }] }`.
`src/lib/api/errors.ts` normalizes both into `{ status, message, fieldErrors, isNetwork }`.

## Endpoint map

| Area | Endpoints |
|---|---|
| Students | `GET/PUT /students/me/profile`, CRUD `/students/me/education`, `/students/me/experience`, `/students/me/skills`, `GET /students/{user_id}/profile` |
| Skills | `GET /skills?q=&limit=` |
| Companies | `GET /companies`, `GET /companies/mine`, `POST /companies`, `GET/PUT/DELETE /companies/{id}` |
| Jobs | `GET /jobs` (q, location, remote, employment_type, experience_level, skills, company_id, page, size, sort), `GET /jobs/mine`, `GET /jobs/saved`, `GET/PUT/DELETE /jobs/{id}`, `PATCH /jobs/{id}/status`, `POST/DELETE /jobs/{id}/save` |
| Resumes | `GET/POST /resumes`, `GET/DELETE /resumes/{id}`, `GET /resumes/{id}/download`, `POST /resumes/{id}/parse`, `POST /resumes/{id}/analyze`, `GET /resumes/{id}/analyses`, `PUT /resumes/{id}/primary`, `POST /resumes/{id}/sync-skills` |
| Applications | `POST /applications`, `GET /applications/mine`, `GET /applications/recruiter`, `GET /applications/job/{job_id}`, `GET /applications/{id}`, `PATCH /applications/{id}/status` |
| Recommendations | `GET /recommendations/jobs`, `GET /recommendations/jobs/{job_id}/score`, `GET /recommendations/skill-gap/{job_id}` |
| Interviews | `GET/POST /interviews`, `GET/DELETE /interviews/{id}`, `POST /interviews/{id}/answers`, `POST /interviews/{id}/complete` |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read`, `POST /notifications/read-all`, `DELETE /notifications/{id}` |
| Analytics | `GET /analytics/student`, `GET /analytics/recruiter`, `GET /analytics/admin` |
| Admin | `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/{id}`, `GET /admin/companies`, `PATCH /admin/companies/{id}/verify`, `GET /admin/jobs`, `PATCH /admin/jobs/{id}/status`, `GET /admin/audit-logs` |

## Authorization

- All protected endpoints require `Authorization: Bearer <access_token>`.
- Roles are read from the database on every request; frontend route guards are usability only.
- Object-level checks are enforced by the backend (own profile, own jobs, own applications,
  authorized resumes, notification recipient, recruiter-scoped analytics).
- Never cache or persist tokens in `localStorage` / `sessionStorage`.

## Uploads

- `POST /resumes` is `multipart/form-data` with field `file` plus optional `sync_skills`.
- Accepted: PDF, DOCX, TXT, MD; maximum 5 MB.
- Backend validates magic bytes, archive structure, page count and extracted text size.
- Download requires authorization and returns the private file stream.
