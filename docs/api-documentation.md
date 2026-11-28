# VELORA – REST API Documentation (`/api/v1/*`)

All v1 endpoints return standardized JSON envelopes:
- Success: `{ "success": true, "message": "...", "data": { ... }, "meta": { ... } }`
- Error: `{ "success": false, "message": "...", "errors": { ... } }`

## 1. Health & Authentication
- `GET /api/v1/health` — Database & service health check.
- `POST /api/v1/auth/register` — Customer registration (enforces `Customer` role).
- `POST /api/v1/auth/login` / `POST /api/v1/auth/logout` — Sanctum SPA/token auth (rate-limited).
- `GET /api/v1/auth/me`, `PUT /api/v1/auth/profile`, `PUT /api/v1/auth/password`.
- `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `GET /api/v1/auth/email/verify/{id}/{hash}`.
- `GET /api/v1/customers/profile` — Authenticated customer profile.
- `GET/POST /api/v1/addresses`, `PUT /api/v1/addresses/{id}`, `PUT /api/v1/addresses/{id}/default`, `DELETE /api/v1/addresses/{id}` — Customer address book (`auth:sanctum` + ownership).

## 2. Public Catalog & Discounts
- `GET /api/v1/categories`, `GET /api/v1/categories/{slug}`.
- `GET /api/v1/products`, `/featured`, `/new-arrivals`, `/bestsellers`, `/{slugOrId}`.
- `GET /api/v1/products/{slug}/reviews` — Approved reviews & stats only.
- `POST /api/v1/discounts/validate` — Validate promotion code eligibility.

## 3. Cart, Checkout, Orders & Payments
- `GET /api/v1/cart`, `POST/PUT/DELETE /api/v1/cart/items`, `POST /api/v1/cart/merge`, `POST/DELETE /api/v1/cart/coupon`.
- `GET /api/v1/checkout/shipping-methods`, `POST /api/v1/checkout/validate`, `/summary`, `POST /api/v1/checkout`, `POST /api/v1/checkout/{orderNumber}/cancel`.
- `GET /api/v1/orders`, `GET /api/v1/orders/{orderNumber}`, `POST /api/v1/orders/{orderNumber}/cancel`, `POST /api/v1/orders/{orderNumber}/payment/retry`, `GET /api/v1/orders/{orderNumber}/shipments`.
- `POST /api/v1/payments/create`, `GET /api/v1/payments/{paymentReference}`, `POST /api/v1/payments/webhooks/{provider}` (HMAC signature verified).

## 4. Shipping, Returns, Exchanges, Reviews, Notifications & Support
- `GET /api/v1/shipping/methods`, `POST /api/v1/shipping/webhooks/{provider}`, `GET /api/v1/shipments/{trackingReference}`.
- `GET/POST /api/v1/returns`, `GET /api/v1/returns/{id}`, `POST /api/v1/returns/{id}/cancel` (`auth:sanctum`).
- `GET/POST /api/v1/exchanges`, `GET /api/v1/exchanges/{id}` (`auth:sanctum`).
- `POST /api/v1/products/{slug}/reviews`, `GET /api/v1/reviews/mine`, `PUT/DELETE /api/v1/reviews/{id}` (`auth:sanctum`).
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read-all`, `PATCH /api/v1/notifications/{id}/read` (`auth:sanctum`).
- `POST /api/v1/support-requests` (public/auth), `GET /api/v1/support-requests`, `GET /api/v1/support-requests/{id}`, `POST /api/v1/support-requests/{id}/reply` (`auth:sanctum`).

## 5. Admin Portal (`/api/v1/admin/*`, requires `auth:sanctum` + `admin` + `permission:*`)
- **Auth & Dashboard**: `POST /admin/auth/login`, `POST /logout`, `GET /me`, `GET /admin/dashboard`, `GET/PUT /admin/settings`.
- **Users & RBAC**: `GET/POST/PUT/DELETE /admin/users`, `PATCH /status`, `POST /restore`, `PUT /roles`, `PUT /permissions`, `GET/POST/PUT/DELETE /admin/roles`, `GET /admin/permissions`.
- **Catalog & Categories**: `GET/POST/PUT/DELETE /admin/products`, `/publish`, `/archive`, `/flags`, `/images`, `/variants`; `GET/POST/PUT/DELETE /admin/categories`.
- **Inventory & Promotions**: `GET /admin/inventory`, `/summary`, `/low-stock`, `/out-of-stock`, `/movements`, `POST /{id}/adjustments`, `/receive`, `/damage`, `PATCH /{id}/thresholds`; `GET/POST/PUT/DELETE /admin/promotions`, `PATCH /{id}/toggle`.
- **Orders, Refunds & Shipping**: `GET /admin/orders`, `/{id}`, `PATCH /{id}/status`, `POST /{id}/notes`, `GET /{id}/payments`, `POST /{id}/refunds`, `GET /admin/refunds`; `GET/POST/PUT/DELETE /admin/shipping-methods`; `GET/POST/PATCH /admin/shipments`, `/eligible-orders`, `/dispatch`, `/cancel`, `/tracking`, `/label`.
- **Customer Service**: `GET /admin/returns`, `/{id}`, `PATCH /{id}/status`, `POST /{id}/inspection`, `POST /{id}/refund`; `GET /admin/exchanges`, `PATCH /{id}/status`; `GET /admin/reviews`, `PATCH /{id}/moderation`, `DELETE /{id}`; `GET /admin/support-requests`, `POST /{id}/reply`.
