# Phase 11 – Security Fixes Implemented

**Date:** 2026-11-28  
**Scope:** P1 & P2 confirmed security vulnerabilities and critical data-integrity bugs.

---

## 1. Legacy Checkout IDOR (`POST /api/checkout/process`)
- **Original Issue:** `CheckoutController::process()` queried `Cart` using `orWhere('session_token', $sessionToken)` without checking `whereNull('user_id')`, ownership, or expiration.
- **Files Changed:** `backend/app/Http/Controllers/CheckoutController.php`, `backend/routes/api.php`
- **Fix Implemented:**
  - Injected `CartService` and called `assertTokenOwnership($sessionToken, $user)` before cart lookup (returns `403` on ownership mismatch).
  - Scoped `session_token` lookup strictly to unowned guest carts (`whereNull('user_id')`), rejected invalid tokens (`404`) and expired guest carts (`422`).
  - Added `throttle:checkout` middleware to `POST /api/checkout/process`.
- **Tests Added:** `Phase11SecurityRegressionTest::test_1_legacy_checkout_idor_and_session_ownership`

## 2. Legacy Admin User Management RBAC (`/api/admin/users*`, `/api/admin/customers`)
- **Original Issue:** Legacy `/api/admin/users*` routes lacked `permission:` middleware and `Admin\UserController` lacked Super Admin escalation guards, self-modification guards, last-Super-Admin protection, and token revocation.
- **Files Changed:** `backend/routes/api.php`, `backend/app/Http/Controllers/Admin/UserController.php`
- **Fix Implemented:**
  - Added `permission:users.view|create|update|delete` middleware to `/api/admin/users*` and `/api/admin/customers`.
  - Enforced Super Admin checks on creating/modifying/toggling/deleting Super Admins, blocked self role/status/permission changes, protected the last active Super Admin, synced `roles` pivot in `DB::transaction()`, revoked tokens on deactivation/deletion, and returned safe field subsets instead of raw Eloquent models.
- **Tests Added:** `Phase11SecurityRegressionTest::test_2_and_3_legacy_admin_users_rbac_and_super_admin_protection`

## 3. Authentication Rate Limiting
- **Original Issue:** `POST /api/auth/login` lacked `throttle:login`; `/register` lacked dedicated registration throttling.
- **Files Changed:** `backend/app/Providers/AppServiceProvider.php`, `backend/routes/api.php`, `backend/routes/api_v1.php`
- **Fix Implemented:**
  - Added `throttle:login` (5/min per `email|ip`) to `POST /api/auth/login`.
  - Added `RateLimiter::for('register', 20/min per IP)` and applied `throttle:register` to both `/api/auth/register` and `/api/v1/auth/register`.
- **Tests Added:** `Phase11SecurityRegressionTest::test_8_and_9_legacy_login_and_password_reset_throttling`

## 4. `DiscountV1Controller` Sanctum Authentication
- **Original Issue:** `DiscountV1Controller::validateCode()` called `$request->user()` on an unauthenticated route, resolving `null` for Sanctum Bearer-token users and bypassing `authenticated`/`first_order`/`per_customer_limit` checks.
- **Files Changed:** `backend/app/Http/Controllers/Api/V1/DiscountV1Controller.php`
- **Fix Implemented:** Changed `$request->user()` to `$request->user('sanctum')`, preserving public guest access for general promos while enforcing customer-specific and per-customer limits for Sanctum users.
- **Tests Added:** `Phase11SecurityRegressionTest::test_10_discount_v1_controller_sanctum_auth_and_usage_limits`

## 5. Public Endpoint Authorization & Customer Isolation
- **Original Issue:** Legacy `/api/returns*` and `POST /api/products/{id}/reviews` were unauthenticated; `/api/orders/track` allowed unauthenticated lookup without guest token; `OrderController` matched `orWhere('customer_email', ...)`; `ProductController@show` exposed draft products.
- **Files Changed:** `backend/routes/api.php`, `backend/app/Http/Controllers/ReturnController.php`, `backend/app/Http/Controllers/OrderController.php`, `backend/app/Http/Controllers/ReviewController.php`, `backend/app/Http/Controllers/ProductController.php`, `backend/app/Http/Controllers/AuthController.php`, `backend/app/Http/Controllers/Api/V1/CartController.php`
- **Fix Implemented:**
  - Protected `/api/returns*` with `auth:sanctum` and `user_id` ownership checks (403).
  - Protected `POST /api/products/{id}/reviews` with `auth:sanctum` and respected `reviews_require_moderation` setting (while keeping `GET` public for approved reviews).
  - Hardened `POST /api/orders/track` to require authenticated owner or `OrderLifecycleService::verifyGuestToken()`, removing fake DHL/ETA fields.
  - Scoped `OrderController@index`/`show` strictly to `user_id === $user->id`.
  - Filtered `ProductController@show` to `status = 'active'`.
  - Guarded `AuthController@logout` against `TransientToken`, wrapped `AuthController@setDefaultAddress` in `DB::transaction()`, and made `velora_cart_token` cookie `secure` flag environment-aware.
- **Tests Added:** `Phase11SecurityRegressionTest::test_11_and_12_public_endpoint_restrictions_and_customer_isolation`
