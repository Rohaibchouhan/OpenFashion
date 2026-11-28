# API Implementation Status Report

## Summary Classification (219 Unique Route Definitions)

| Status | Count | Scope |
|---|---:|---|
| **FULLY IMPLEMENTED** | **192** | 155 V1 routes + 37 Legacy routes (real logic, validation, auth, DB) |
| **PARTIALLY IMPLEMENTED** | **19** | 1 V1 route (`discounts/validate`) + 18 Legacy routes |
| **PLACEHOLDER** | **1** | `POST /api/orders/track` (fake DHL carrier/ETA/timeline) |
| **BROKEN** | **7** | 7 Legacy routes with runtime errors, missing methods, or broken queries |
| **NOT VERIFIED (Live 3P)** | *N/A (code verified, live 3P creds absent)* | `StripeGateway` live HTTP calls & `dhl`/`fedex`/`ups` courier gateways (sandbox verified by tests) |

> **Cross-cutting dimensions:** **76** routes are **UNUSED** by the frontend (57 legacy + 19 v1/webhooks/email links), **55** routes are **DUPLICATE / OVERLAPPING** (2 v1 aliases + 53 legacy equivalents), and **3** features are **FRONTEND-ONLY** (Wishlist, Newsletter, Analytics charts).

---

## 1. Broken Endpoints (7)

1. `GET /api/products/bestsellers` (`ProductController@bestSellers`) — Routes to non-existent method `bestSellers` in `backend/app/Http/Controllers/ProductController.php`.
2. `POST /api/payments/webhook/{provider}` (`PaymentController@webhook`) — Re-encodes `$request->all()` via `json_encode()`, breaking raw-body HMAC signature verification in `StripeGateway` and `SandboxGateway`.
3. `POST /api/auth/logout` (`AuthController@logout`, L122) — Calls `$request->user()->currentAccessToken()->delete()` without checking `instanceof PersonalAccessToken`, throwing a fatal error on Sanctum cookie/session auth.
4. `PUT /api/auth/addresses/{id}/default` (`AuthController@setDefaultAddress`, L229–231) — Clears `is_default` across all user addresses *before* `findOrFail($id)` without a transaction.
5. `POST /api/admin/products` (`Admin\ProductController@store`, L117, L165–198) — `Product::count() + 1` ID generation race/collision; inserts `InventoryMovement` without creating `Inventory` rows or required columns (`inventory_id`, `product_id`, `available_before/after`, `reason`).
6. `POST /api/admin/inventory/{variantId}/adjust` (`Admin\InventoryController@adjust`, L89) — Calls `InventoryService::adjustStock($variantId)` which queries `inventory.id` before `inventory.variant_id`, mutating the wrong variant on ID collision.
7. `GET /api/admin/customers` (`Admin\UserController@customers`, L174–183, L210–211) — **Actively called by `store/admin-store.ts:710`**. Queries non-existent `$u->profile->tier` (actual: `membership_tier`) and `$u->addresses->first()->address_line1` (actual: `street`), plus hardcoded `'2026-11-16'` dates.

---

## 2. Placeholder Endpoints (1)

1. `POST /api/orders/track` (`OrderController@track`, L79–134) — Allows public lookup by `orderId` or `trackingNumber` without guest token verification, and returns hardcoded `'carrier' => 'DHL Express Luxury Freight'`, `'estimatedDelivery' => now()->addDays(2)`, and a static fallback timeline.

---

## 3. Partially Implemented Endpoints (19)

- **V1 (1):**
  - `POST /api/v1/discounts/validate` (`DiscountV1Controller@validateCode`) — Uses `$request->user()` instead of `$request->user('sanctum')` on an unauthenticated route (bypassing per-user usage limits), and returns `0.0` for `shipping` discount types.
- **Legacy (18):**
  - `POST /api/auth/login` (missing `throttle:login`), `GET /api/auth/me` (no `isActive()` check).
  - `GET /api/wishlist` (does not filter inactive products).
  - `GET /api/categories/{slug}` (exposes inactive categories), `GET /api/products` (price filter ignores `sale_price`), `GET /api/products/{idOrSlug}` (exposes draft/archived products).
  - `POST /api/checkout/process` (IDOR on `session_token` + mock payment/tracking in `OrderService`).
  - `GET /api/orders`, `GET /api/orders/{orderNumber}` (`orWhere('customer_email', ...)` exposes guest orders matching email without token).
  - `GET/POST /api/products/{productId}/reviews` (unauthenticated, auto-approves, defaults empty rating to `5.0`).
  - `POST/GET /api/returns` (unauthenticated, no ownership check, hardcoded `100.00` fallback).
  - `GET /api/admin/overview` (queries stale `'Pending Review'` return status and `ProductVariant.stock`).
  - `PUT /api/admin/products/{id}` (cannot update variants/images), `GET /api/admin/inventory` (hardcoded `stock <= 5` / `reorderPoint => 8`), `GET /api/admin/orders` (hardcodes `VIP` tier), `PUT /api/admin/orders/{id}/status` (no transaction/state-machine), `GET/PUT /api/admin/returns/{id}*` (mock Paris/Visa data, legacy statuses), `GET/POST/PUT/PUT-toggle/DELETE /api/admin/users*` (missing RBAC `permission:` middleware, unpaginated, hardcoded `pendingInvitations: 0`, `lastActive: 'Active now'`), `POST /api/admin/promotions` (missing `percentage <= 100` and date order checks).

---

## 4. Frontend-Only Features (3)

1. **Wishlist (`store/wishlist-store.ts`, `app/wishlist/page.tsx`)**: Stored only in `localStorage` (`velora_wishlist`); backend `/api/wishlist*` is never called.
2. **Newsletter Subscription (`components/layout/Footer.tsx`)**: Validates email in local state and shows success banner without calling `POST /api/newsletter/subscribe`.
3. **Admin Analytics Charts (`app/admin/analytics/page.tsx`)**: Renders static mock arrays (`CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS`, `funnelSteps`) instead of live `/api/v1/admin/dashboard` data.
