# Phase 12 – Admin Activity Logs API

## Endpoints (`/api/v1/admin/activity-logs*`)

| Method | Route | Controller | Permission | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/activity-logs` | `AdminActivityLogV1Controller@index` | `activity_logs.view,users.view` | Paginated, newest-first audit log with search and `actor_id`, `action`, `module`, `date_from`, `date_to` filters |
| `GET` | `/api/v1/admin/activity-logs/{id}` | `AdminActivityLogV1Controller@show` | `activity_logs.view,users.view` | Detailed activity log entry |

## Immutability & Sensitive Data Redaction
- No `POST`, `PUT`, `PATCH`, or `DELETE` routes exist on `/api/v1/admin/activity-logs*` (returns `405 Method Not Allowed`).
- `ActivityLogger::log()` recursively redacts `password`, `password_confirmation`, `current_password`, `new_password`, `token`, `access_token`, `refresh_token`, `remember_token`, `secret`, `api_key`, `card_number`, `cvv`, `cvc`, `authorization`, and `stripe_signature` to `[REDACTED]`.
- Frontend page: [app/admin/activity-logs/page.tsx](file:///d:/Laravel/OpenFashion/app/admin/activity-logs/page.tsx), linked in [AdminSidebar.tsx](file:///d:/Laravel/OpenFashion/components/admin/layout/AdminSidebar.tsx).
