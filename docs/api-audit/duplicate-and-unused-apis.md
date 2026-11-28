# Duplicate, Overlapping & Unused APIs

## 1. Route Aliases Inside `/api/v1/*` (2)

| Route 1 | Route 2 | Shared Controller Method | Recommendation |
|---|---|---|---|
| `GET /api/v1/auth/me` | `GET /api/v1/customers/profile` | `CustomerAuthController@me` | Keep `/auth/me` as canonical; deprecate `/customers/profile` after confirming no external consumers. |
| `GET /api/v1/checkout/shipping-methods` | `GET /api/v1/shipping/methods` | `CheckoutController@shippingMethods` | Both are called by `app/checkout/page.tsx` (`checkoutApi.getShippingMethods` & `shippingApi.getShippingMethods`). Consolidate frontend onto `/shipping/methods` before removing the alias. |

---

## 2. Legacy `/api/*` Endpoints Superseded by `/api/v1/*` (~53)

Every major module in `backend/routes/api.php` has a newer, hardened counterpart in `backend/routes/api_v1.php`:

- **Auth & Addresses (8):** `/api/auth/register`, `login`, `logout`, `me`, `profile`, `addresses*` → superseded by `/api/v1/auth/*` and `/api/v1/addresses*`.
- **Catalog (7):** `/api/categories*`, `/api/products*` → superseded by `/api/v1/categories*`, `/api/v1/products*`.
- **Cart (7):** `/api/cart*` → superseded by `/api/v1/cart*`.
- **Checkout & Orders (5):** `/api/checkout/shipping-methods`, `/api/checkout/process`, `/api/orders`, `/api/orders/{orderNumber}`, `/api/orders/track` → superseded by `/api/v1/checkout*`, `/api/v1/orders*`, `/api/v1/shipments/*`.
- **Reviews, Returns, Enquiries, Payments (6):** `/api/products/{id}/reviews`, `/api/returns*`, `/api/contact`, `/api/payments/webhook/{provider}` → superseded by `/api/v1/products/{slug}/reviews`, `/api/v1/returns*`, `/api/v1/support-requests`, `/api/v1/payments/webhooks/{provider}`.
- **Admin Legacy (25):** `/api/admin/overview`, `/api/admin/products*`, `/api/admin/inventory*`, `/api/admin/orders*`, `/api/admin/returns*`, `/api/admin/users*`, `/api/admin/promotions*` → superseded by `/api/v1/admin/*`.

> **Deprecation Safety Check:** Before removing any legacy `/api/*` route:
> 1. Migrate `store/admin-store.ts:710` (`adminApi.getCustomers()` → `/api/admin/customers`) to a new `/api/v1/admin/customers` endpoint.
> 2. Remove or migrate unused legacy wrappers in `lib/api/products.ts` (`getProductReviews`, `submitReview`), `lib/api/checkout.ts` (`trackOrder`, `submitReturn`, `getReturn`), and `lib/api/admin.ts` (`getReturns`, `getReturn`, `updateReturnStatus`, `getCustomers`).
> 3. Verify no external webhook providers are still configured to post to `/api/payments/webhook/{provider}` instead of `/api/v1/payments/webhooks/{provider}`.

---

## 3. Unused Backend Endpoints (76)

### A. Legitimate Non-Frontend Endpoints (Not Unused in Production)
- `GET /api/v1/health` (infrastructure health probe)
- `GET /api/v1/auth/email/verify/{id}/{hash}` (clicked from verification email)
- `POST /api/v1/payments/webhooks/{provider}` (Stripe/Sandbox server-to-server webhook)
- `POST /api/v1/shipping/webhooks/{provider}` (Courier/Sandbox server-to-server webhook)

### B. Unused V1 Endpoints (15)
Implemented in backend (and mostly tested), but have **no frontend caller**:
- `POST /api/v1/auth/reset-password`, `PUT /api/v1/auth/password`, `POST /api/v1/auth/email/verification-notification`
- `GET /api/v1/customers/profile`
- `GET/POST/PUT/DELETE /api/v1/addresses*` (frontend reads from `/auth/me`)
- `GET /api/v1/admin/users/{id}/roles` (PUT), `/permissions` (PUT), `/restore` (POST), `GET /api/v1/admin/roles/{id}`, `GET /api/v1/admin/permissions`
- `POST /api/v1/admin/products/{id}/publish`, `/archive`, `DELETE .../images/{imageId}`, `POST/PUT/DELETE .../variants*`
- `GET /api/v1/admin/inventory/{id}`
- `POST /api/v1/discounts/validate`
- `POST /api/v1/checkout/validate`, `POST /api/v1/checkout/{orderNumber}/cancel`
- `GET /api/v1/orders/{orderNumber}/shipments`
- `GET /api/v1/admin/orders/{id}/payments`, `GET /api/v1/admin/refunds`
- `GET /api/v1/admin/shipments/{id}`, `GET /api/v1/admin/shipments/{id}/tracking`
- `GET /api/v1/returns/{id}`, `POST/GET /api/v1/exchanges` (`POST` & `GET /{id}`)
- `GET /api/v1/reviews/mine`, `PUT/DELETE /api/v1/reviews/{id}`
- `GET /api/v1/support-requests/{id}`

### C. Unused Legacy Endpoints (57)
All 63 legacy routes **except** `GET /api/admin/customers` (used by `store/admin-store.ts:710`) and the 5 routes referenced only by dead `lib/api/*` wrappers (`getProductReviews`, `submitReview`, `trackOrder`, `submitReturn`, `getReturn`, `getReturns`, `updateReturnStatus`). Notably, `/api/wishlist*` and `/api/newsletter/subscribe` are completely unused by the frontend.
