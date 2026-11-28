# Security & Code Quality Audit

## 1. Critical & High-Severity Security Findings

### S1. Cross-Cart IDOR in Legacy Checkout (`backend/app/Http/Controllers/CheckoutController.php:57–60`)
- **Severity:** Critical
- **Issue:** `CheckoutController::process()` queries `Cart` using `orWhere('session_token', $sessionToken)` without `whereNull('user_id')` and without calling `CartService::assertTokenOwnership()`. An attacker supplying another user's `session_token` can check out another user's cart.
- **Note:** V1 `CartController` / `CartService` properly enforces `assertTokenOwnership()`.

### S2. Missing RBAC Permission Checks on Legacy Admin User Endpoints (`backend/routes/api.php:102, 130–135`)
- **Severity:** Critical
- **Issue:** `/api/admin/users*` only applies `['auth:sanctum', 'admin']` with no `permission:` middleware. Any staff user (e.g. `Customer Support` or `Staff`) can create a `Super Admin` (`Admin\UserController@store` L61, L71), promote/modify any user (`update` L93, L99), toggle status (`toggleStatus`), or delete a `Super Admin` (`destroy`).
- **Note:** V1 `AdminUserController` enforces `permission:users.*` and Super Admin escalation guards.

### S3. Unauthenticated Data Exposure in Legacy Returns, Order Tracking & Reviews
- **Severity:** High
- **Endpoints:**
  - `GET /api/returns/{returnId}` (`ReturnController@show`, L70–78) & `POST /api/returns` (`ReturnController@store`, L16–65): No `auth:sanctum` middleware and no `user_id` ownership check; any caller can read any return by ID or create returns with a `100.00` fallback.
  - `POST /api/orders/track` (`OrderController@track`, L79–134): Public lookup by `orderId` or `trackingNumber` alone (no `guest_token` verification).
  - `GET /api/orders` & `GET /api/orders/{orderNumber}` (`OrderController`, L19–20, L64–67): Uses `orWhere('customer_email', $user->email)`, exposing guest orders if an attacker registers/owns a matching email without guest-token verification.
  - `POST /api/products/{productId}/reviews` (`ReviewController@store`): Unauthenticated and auto-approves reviews (`status => 'approved'`).
  - `GET /api/products/{idOrSlug}` (`ProductController@show`, L114–118): Omits `where('status', 'active')`, exposing draft/archived products.

### S4. Broken Payment Webhook Signature Verification (`backend/app/Http/Controllers/PaymentController.php:17–23`)
- **Severity:** High
- **Issue:** Legacy `POST /api/payments/webhook/{provider}` passes `$request->all()` to `PaymentService::handleWebhook()`, which re-encodes it with `json_encode($payload)` (`PaymentService.php:290`). Re-encoding parsed JSON breaks HMAC signature verification against raw payloads. Also, `api/payments/webhook/*` is not listed in `validateCsrfTokens(except: ...)` in `backend/bootstrap/app.php:16–19`.

### S5. Missing Rate Limiting on Legacy Login (`backend/routes/api.php:35`)
- **Severity:** Medium
- **Issue:** `POST /api/auth/login` has no `throttle:login` middleware (V1 `/api/v1/auth/login` enforces 5/min).

### S6. Public Discount Validation Bypasses Per-User Limits (`backend/app/Http/Controllers/Api/V1/DiscountV1Controller.php:28`)
- **Severity:** Medium
- **Issue:** `DiscountV1Controller@validateCode` calls `$request->user()` on an unauthenticated route instead of `$request->user('sanctum')`, so authenticated Sanctum users resolve as `null` and per-customer usage limits are skipped.

---

## 2. Data Integrity, Concurrency & Quality Findings

1. **ID Collision Bug in `InventoryService::adjustStock` (`app/Services/InventoryService.php:609–621` & `Admin\InventoryController@adjust`):** Passes `$variantId` into `lockInventoryPair($id)`, which checks `Inventory::where('id', $id)` *before* `where('variant_id', $id)`. Can mutate the wrong variant's stock.
2. **Legacy `Admin\ProductController@store` (`L117, L165–198`):** Uses `Product::count() + 1` for primary key generation (race condition) and inserts `InventoryMovement` without creating `Inventory` rows or required columns.
3. **Concurrent Refund Over-Refund Window (`PaymentService::issueRefund`, `L550–711`):** Two concurrent refund requests with different `idempotency_key`s can both pass `remainingCents` in transaction 1 before `refunded_amount` is incremented in transaction 2 (pending refunds are not subtracted from `remainingCents`).
4. **Unbounded Queries / Missing Pagination:**
   - `AdminDashboardV1Controller::index` (`L89–96`) loads all non-cancelled/failed `Order` rows into PHP memory to aggregate `regionalSales`.
   - `Admin\UserController::index` (`L21`) and `customers` (`L151–158`) load all users/orders without pagination.
   - `AdminUserController::show` (`L133`) eager-loads all `activityLogs` without a limit.
5. **Non-Transactional / Fragile Legacy Mutations:**
   - `AuthController@logout` (`L122`) crashes on `TransientToken` (cookie auth).
   - `AuthController@setDefaultAddress` (`L229–231`) clears `is_default` before `findOrFail($id)` without a transaction.
   - `Admin\OrderController@updateStatus` (`L108–144`) bypasses `OrderLifecycleService` state-machine and `DB::transaction`.
6. **Cart Cookie `secure` Flag Hardcoded to `false` (`Api\V1\CartController.php:185`):** `velora_cart_token` cookie should respect `config('session.secure')` / `$request->isSecure()` in production HTTPS.
7. **Unused Authorization Policies (`AddressPolicy`, `ProductPolicy`, `ReturnRequestPolicy`):** Defined in `app/Policies/` but never invoked by controllers; `ProductPolicy` also references an incompatible permission format (`hasPermission('products', 'edit')` vs `products.update`).
8. **Cart `addItem` Missing Lock (`CartService::addItem`, `L244–277`):** Concurrent `addItem` calls for the same item/variant are not wrapped in `DB::transaction` + `lockForUpdate()`.
