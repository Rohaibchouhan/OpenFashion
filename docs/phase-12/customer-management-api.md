# Phase 12 – Admin Customer Management API

## Endpoints (`/api/v1/admin/customers*`)

| Method | Route | Controller | Permission | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/customers` | `AdminCustomerV1Controller@index` | `customers.view` | Paginated customer list with search, status/tier/date/activity filters, sorting, and summary counts |
| `GET` | `/api/v1/admin/customers/{id}` | `AdminCustomerV1Controller@show` | `customers.view` | Customer profile, addresses, recent orders, spend, returns, and exchanges |
| `PUT` | `/api/v1/admin/customers/{id}` | `AdminCustomerV1Controller@update` | `customers.update` | Update permitted fields (`name`, `phone`, `membership_tier`, `gender_preference`, `notes`) |
| `PATCH` | `/api/v1/admin/customers/{id}/status` | `AdminCustomerV1Controller@updateStatus` | `customers.update` | Activate/Deactivate/Suspend customer (revokes Sanctum tokens on deactivation) |
| `GET` | `/api/v1/admin/customers/{id}/orders` | `AdminCustomerV1Controller@orders` | `customers.view` | Paginated order history for customer |
| `GET` | `/api/v1/admin/customers/{id}/addresses` | `AdminCustomerV1Controller@addresses` | `customers.view` | Saved customer addresses |

## Security & Privacy
- Queries are scoped strictly to `where('role', 'Customer')` — staff and Super Admin accounts cannot be viewed or modified through customer endpoints.
- Passwords, tokens, and roles cannot be modified through `update()`.
- All profile and status changes are recorded via `ActivityLogger::log()`.
