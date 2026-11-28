# Phase 11 – Security & Critical Bug Investigation

**Date:** 2026-11-28  
**Scope:** Pre-remediation verification of every security vulnerability, authorization gap, webhook weakness, and data-integrity bug identified in the Phase 9 / API audit.  
**Rule:** Every finding below was verified directly against the current source code before any edits were made.

---

## Summary of Confirmed Findings

| # | Issue | Confirmed? | Severity | Affected File(s) & Lines |
|---|---|---|---|---|
| 1 | Legacy Checkout `session_token` IDOR & Expired Cart Bypass | **Confirmed** | Critical (P1) | `backend/app/Http/Controllers/CheckoutController.php:52-61` |
| 2 | Legacy Admin User Management Missing RBAC & Escalation Guards | **Confirmed** | Critical (P1) | `backend/routes/api.php:102,130-135`; `backend/app/Http/Controllers/Admin/UserController.php:55-144` |
| 3 | Inventory Adjustment ID Collision in `InventoryService::adjustStock` | **Confirmed** | Critical (P1) | `backend/app/Services/InventoryService.php:55-60, 609-621`; `backend/app/Http/Controllers/Admin/InventoryController.php:89` |
| 4 | Legacy Payment Webhook Broken Raw-Body HMAC Verification | **Confirmed** | High (P1) | `backend/app/Http/Controllers/PaymentController.php:17-24`; `backend/app/Services/PaymentService.php:288-291`; `backend/bootstrap/app.php:16-19` |
| 5 | Missing Login Rate Limiting on Legacy `POST /api/auth/login` | **Confirmed** | High (P1) | `backend/routes/api.php:34-35`; `backend/routes/api_v1.php:48-54` |
| 6 | `DiscountV1Controller` Auth Resolution (`$request->user()`) & Shipping Discount | **Confirmed** | Medium-High (P1) | `backend/app/Http/Controllers/Api/V1/DiscountV1Controller.php:28, 35-39` |
| 7 | Public Legacy Endpoint Authorization (`/api/returns*`, `/api/orders/track`, `/api/products/{id}/reviews`, `/api/orders*`) | **Confirmed** | High (P2) | `backend/routes/api.php:87-92`; `ReturnController.php:16-78`; `OrderController.php:14-134`; `ReviewController.php:49-96`; `ProductController.php:112-124` |
| 8 | Webhook CSRF Exemption, Cookie `secure` Flag & Refund Concurrency | **Confirmed** | Medium (P2) | `backend/bootstrap/app.php:16-19`; `Api/V1/CartController.php:185`; `PaymentService.php:581-619`; `AuthController.php:122,229-231` |

---

## Detailed Investigation Per Finding

### 1. P1 – Legacy Checkout IDOR (`POST /api/checkout/process`)
1. **Exact File & Line:** `backend/app/Http/Controllers/CheckoutController.php:52-61`
2. **Affected Endpoint:** `POST /api/checkout/process`
3. **Root Cause:**
   - Lines 57–60 query `Cart::where(function ($q) { if ($user) $q->where('user_id', $user->id); if ($sessionToken) $q->orWhere('session_token', $sessionToken); })->first()`.
   - `orWhere('session_token', $sessionToken)` does NOT check `whereNull('user_id')` and does NOT call `CartService::assertTokenOwnership($sessionToken, $user)`.
   - Additionally, it does not check `expires_at` on guest carts.
4. **Reproducible:** Yes. An authenticated Customer A (or an unauthenticated caller) supplying Customer B's `session_token` (or `X-Session-Token` header) resolves and checks out Customer B's cart.
5. **Impact:** Cross-account cart theft/checkout (IDOR) and unauthorized stock deduction on another user's cart.
6. **Required Correction:**
   - Reject user-owned `session_token` access by another user or guest using `CartService::assertTokenOwnership($sessionToken, $user)`.
   - Scope `session_token` lookup strictly to guest carts (`whereNull('user_id')`) and check expiration (`expires_at === null || expires_at->isFuture()`).
   - When `$user` is authenticated, bind cart lookup to `user_id = $user->id` (only merging/using a guest cart if `session_token` is verified unowned).
   - Add `throttle:checkout` to `POST /api/checkout/process` in `routes/api.php`.
7. **Regression Test Required:** Customer A accessing/submitting Customer B's cart via `session_token`, invalid/expired `session_token`, valid authenticated checkout, and valid guest checkout.

---

### 2. P1 – Legacy Admin User Management RBAC (`/api/admin/users*`)
1. **Exact File & Line:** `backend/routes/api.php:102, 130-135`; `backend/app/Http/Controllers/Admin/UserController.php:17-144`
2. **Affected Endpoints:**
   - `GET /api/admin/users` (`Admin\UserController@index`)
   - `POST /api/admin/users` (`Admin\UserController@store`)
   - `PUT /api/admin/users/{id}` (`Admin\UserController@update`)
   - `PUT /api/admin/users/{id}/toggle` (`Admin\UserController@toggleStatus`)
   - `DELETE /api/admin/users/{id}` (`Admin\UserController@destroy`)
   - `GET /api/admin/customers` (`Admin\UserController@customers`)
3. **Root Cause:**
   - `routes/api.php:102` applies only `['auth:sanctum', 'admin']` with no `permission:` middleware.
   - `Admin\UserController` has no Super Admin escalation checks (`store` allows any staff role like `Customer Support` to create a `Super Admin`; `update` allows self-promotion or modifying a `Super Admin`; `toggleStatus` and `destroy` lack last-active-Super-Admin protection and token revocation; `store`/`update` fail to sync the `roles` pivot table).
4. **Reproducible:** Yes. A low-privilege staff user (`Customer Support`) can `POST /api/admin/users` with `role: "Super Admin"` or `PUT /api/admin/users/{self}` to escalate privileges.
5. **Impact:** Full privilege escalation to Super Admin, unauthorized staff deletion/suspension, and bypass of RBAC.
6. **Required Correction:**
   - Add `permission:users.view|create|update|delete` middleware to `/api/admin/users*` and `/api/admin/customers` in `routes/api.php`.
   - Enforce Super Admin protection, self-modification guards, last-active-Super-Admin protection, token revocation on deactivation/deletion, and `UserResource` formatting in `Admin\UserController`.
7. **Regression Test Required:** Unauthenticated, Customer, Staff without `users.*` permission, Admin with `users.*` permission, and Super Admin across list/create/update/toggle/delete + self-escalation & last-Super-Admin tests.

---

### 3. P1 – Inventory Adjustment ID Collision (`InventoryService::adjustStock`)
1. **Exact File & Line:** `backend/app/Services/InventoryService.php:55-60, 609-621`; `backend/app/Http/Controllers/Admin/InventoryController.php:89`
2. **Affected Endpoint / Service:** `POST /api/admin/inventory/{variantId}/adjust` (`Admin\InventoryController@adjust` → `InventoryService::adjustStock`)
3. **Root Cause:**
   - `InventoryService::adjustStock(int $variantId, ...)` passes `$variantId` as `inventoryId: $variantId` to `applyManualAdjustment()`.
   - `applyManualAdjustment()` calls `lockInventoryPair($id)` (`L55-60`), which executes `Inventory::where('id', $id)->lockForUpdate()->first()` **before** falling back to `where('variant_id', $id)`.
   - Whenever `inventory.id` for Variant A equals `variant_id` of Variant B (e.g., after any product/variant deletion or multi-variant creation), adjusting Variant B by its `variant_id` silently mutates Variant A's stock instead!
4. **Reproducible:** Yes. Create Variant A (`inventory.id = 2, variant_id = 1`) and Variant B (`inventory.id = 1, variant_id = 2`), then call `adjustStock(2, ...)` — it locks and modifies `inventory.id = 2` (Variant A) instead of `variant_id = 2` (Variant B).
5. **Impact:** Silent stock corruption across unrelated products/variants and inaccurate `inventory_movements` audit trail.
6. **Required Correction:**
   - In `InventoryService::adjustStock(int $variantId, ...)`, resolve the `Inventory` record explicitly by `variant_id` (creating it via `ensureInventoryForVariant()` if missing) inside a transaction, and pass `$inventory->id` (or add a dedicated `byVariantId` flag/helper) to `applyManualAdjustment()`, never allowing `inventory.id` lookup to shadow `variant_id`.
7. **Regression Test Required:** Overlapping `inventory.id` and `variant_id` across two different products, repeated adjustments, invalid variant ID, transaction rollback, and movement history before/after verification.

---

### 4. P1 – Legacy Payment Webhook Signature Verification (`POST /api/payments/webhook/{provider}`)
1. **Exact File & Line:** `backend/app/Http/Controllers/PaymentController.php:17-24`; `backend/app/Services/PaymentService.php:288-291`; `backend/bootstrap/app.php:16-19`
2. **Affected Endpoint:** `POST /api/payments/webhook/{provider}`
3. **Root Cause:**
   - `PaymentController::webhook()` reads `$payload = $request->all()` (parsed PHP array) instead of `$request->getContent()` (raw HTTP body).
   - `PaymentService::handleWebhook()` re-encodes `$payload` via `json_encode($payload)`, altering whitespace, key order, and numeric formatting, which breaks HMAC-SHA256 verification in `StripeGateway::verifyWebhookSignature()` and `SandboxGateway::verifyWebhookSignature()`.
   - Additionally, `api/payments/webhook/*` is missing from `validateCsrfTokens(except: ...)` in `bootstrap/app.php:16-19` (unlike `api/v1/payments/webhooks/*`).
4. **Reproducible:** Yes. Sending any valid Stripe/Sandbox signed payload with formatting/indentation or key order differing from PHP's `json_encode()` fails signature verification with 400.
5. **Impact:** Legitimate legacy payment webhooks fail HMAC verification (or could be blocked by CSRF if stateful).
6. **Required Correction:**
   - Update `PaymentController::webhook()` to pass `$request->getContent()` directly to `PaymentService::handleVerifiedWebhook($provider, $rawPayload, $signature)` (matching `Api\V1\PaymentV1Controller::webhook`), and add `api/payments/webhook/*` to `validateCsrfTokens(except: ...)` in `bootstrap/app.php`.
7. **Regression Test Required:** Valid signature (with non-canonical JSON spacing), invalid signature, missing signature, modified body, duplicate/replayed event, out-of-order event, amount/currency mismatch, unknown order.

---

### 5. P1 – Authentication Rate Limiting
1. **Exact File & Line:** `backend/routes/api.php:34-35` vs `backend/routes/api_v1.php:48-54`
2. **Affected Endpoints:** `POST /api/auth/login` (missing `throttle:login`), `POST /api/auth/register` (no dedicated throttle beyond default `api`).
3. **Root Cause:**
   - `routes/api_v1.php:49-54` applies `throttle:login` (5/min by `email|ip`), `throttle:password-reset` (5/min), and `throttle:verification` (6/min), while legacy `routes/api.php:34-35` omits `throttle:login` on `/api/auth/login`.
4. **Reproducible:** Yes. Unlimited brute-force login attempts can be sent to `POST /api/auth/login` (up to the general 60/min `api` limiter instead of 5/min).
5. **Impact:** Brute-force credential stuffing risk on legacy login.
6. **Required Correction:**
   - Apply `throttle:login` to `POST /api/auth/login` in `routes/api.php` (and add a reasonable `throttle:register` or `throttle:login` on registration if needed; keep `api` limiter on all routes).
7. **Regression Test Required:** Repeated failed logins on both `/api/v1/auth/login` and `/api/auth/login` returning 429 after 5 attempts, successful login within limit, password-reset throttling.

---

### 6. P1 – `DiscountV1Controller` Authentication & Shipping Discount
1. **Exact File & Line:** `backend/app/Http/Controllers/Api/V1/DiscountV1Controller.php:28, 35-39`
2. **Affected Endpoint:** `POST /api/v1/discounts/validate`
3. **Root Cause:**
   - Route `/api/v1/discounts/validate` (`routes/api_v1.php:275`) is intentionally public (supports guests and signed-in customers) and has no `auth:sanctum` middleware.
   - Because `auth:sanctum` is not on the route, calling `$request->user()` on line 28 uses the default `web` guard, returning `null` for Sanctum Bearer-token requests! As a result, `customer_eligibility` (`authenticated`, `first_order`) and `per_customer_limit` checks are skipped or fail for Bearer-authenticated users.
   - Line 38 (`default => 0.0`) returns `0.0` for `shipping` discount type instead of computing it or noting shipping-fee dependency.
4. **Reproducible:** Yes. A Sanctum Bearer-authenticated customer who already hit `per_customer_limit` or uses a `first_order` / `authenticated` promo code gets `null` resolved on `$request->user()` in `DiscountV1Controller@validateCode`.
5. **Impact:** Incorrect coupon eligibility validation for authenticated customers using Bearer tokens; bypasses per-customer usage check on validation endpoint.
6. **Required Correction:**
   - Replace `$request->user()` with `$request->user('sanctum')` on line 28.
   - Preserve public guest support for non-restricted promos while enforcing `authenticated`, `first_order`, and `per_customer_limit` when authenticated via Sanctum.
7. **Regression Test Required:** Guest validation of public vs member-only promo, Sanctum Bearer-token validation of `first_order` and `per_customer_limit` promos, expired/invalid coupons, and concurrent redemption limit protection.

---

### 7. P2 – Public Endpoint Authorization (`/api/returns*`, `/api/orders/track`, `/api/products/{id}/reviews`, `/api/orders*`, `ProductController@show`)
1. **Exact File & Line:**
   - `backend/routes/api.php:87-92`
   - `backend/app/Http/Controllers/ReturnController.php:16-78`
   - `backend/app/Http/Controllers/OrderController.php:14-134`
   - `backend/app/Http/Controllers/ReviewController.php:49-96`
   - `backend/app/Http/Controllers/ProductController.php:112-124`
2. **Root Cause:**
   - `GET /api/returns/{returnId}` and `POST /api/returns` have no `auth:sanctum` middleware and no ownership check (`user_id` or `guest_token`), exposing customer name, email, phone, and shipping address to any caller guessing `RET-XXXX`.
   - `POST /api/orders/track` allows public lookup by `orderId` or `trackingNumber` without `guest_token` or email verification, and returns hardcoded fake DHL/timeline data.
   - `GET /api/orders` & `GET /api/orders/{orderNumber}` match `orWhere('customer_email', $user->email)`, exposing guest orders without token verification.
   - `POST /api/products/{productId}/reviews` is unauthenticated and auto-approves reviews (`status => 'approved'`).
   - `GET /api/products/{idOrSlug}` (`ProductController@show`) omits `where('status', 'active')`, exposing draft/archived products.
3. **Reproducible:** Yes, directly observable in route definitions and controller code.
4. **Impact:** Unauthorized PII disclosure (returns, orders), unauthenticated review spam, and draft product leakage.
5. **Required Correction:**
   - `GET /api/products/{productId}/reviews` remains public (returns only `approved` reviews).
   - `POST /api/products/{productId}/reviews`: require `auth:sanctum` (matching V1).
   - `GET /api/returns/{returnId}` & `POST /api/returns`: require `auth:sanctum` and enforce `user_id` ownership check (403 on mismatch).
   - `POST /api/orders/track`: require `orderNumber`/`orderId` + (`email` + `guest_token` or authenticated owner) using `OrderLifecycleService::verifyGuestToken()` or Sanctum ownership, and strip private PII (no address/email/phone).
   - `ProductController@show`: enforce `where('status', 'active')`.
6. **Regression Test Required:** Unauthenticated/unauthorized access to `/api/returns*`, `/api/orders/track`, `/api/products/{id}/reviews` POST, draft product on `/api/products/{id}`.

---

### 8. P2 – Webhook, CSRF, Cookie & Concurrency Hardening
1. **Exact File & Line:**
   - `backend/bootstrap/app.php:16-19` (`api/payments/webhook/*` missing from CSRF exception)
   - `backend/app/Http/Controllers/Api/V1/CartController.php:185` (`$secure = false` hardcoded on `velora_cart_token` cookie)
   - `backend/app/Services/PaymentService.php:38-45, 581-590` (refund concurrency: `pending` refunds not subtracted from `remainingCents`; `initiatePayment` idempotency check doesn't verify `order_id` match)
   - `backend/app/Http/Controllers/AuthController.php:122, 229-231` (`logout` crashes on `TransientToken`; `setDefaultAddress` clears `is_default` before `findOrFail` without transaction)
   - `backend/config/cors.php:20-32` & `backend/config/sanctum.php:21-26` (already properly configured: explicit origins, `supports_credentials => true`, no wildcard origin)
2. **Required Correction:**
   - Add `api/payments/webhook/*` to `validateCsrfTokens(except: ...)` in `bootstrap/app.php`.
   - Use `(bool) config('session.secure', $request->isSecure())` in `CartController::respondWithCartCookie()`.
   - In `PaymentService::issueRefund()`, subtract `pending` refunds for the order from `remainingCents` inside the lock transaction; in `initiatePayment()`, verify `$existingAttempt->order_id === $order->id`.
   - Guard `AuthController::logout()` with `$token instanceof PersonalAccessToken` and wrap `AuthController::setDefaultAddress()` in `DB::transaction()`.
