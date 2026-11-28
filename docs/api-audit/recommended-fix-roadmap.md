# Recommended Fix Roadmap (Audit-Only — Not Implemented)

## Priority 1: Critical Security & Data Integrity Problems
1. **Fix Legacy Checkout IDOR (`CheckoutController@process`):** Add `whereNull('user_id')` when matching `session_token` or enforce `CartService::assertTokenOwnership()`, or retire `POST /api/checkout/process`.
2. **Add RBAC & Guards to Legacy `Admin\UserController` (or Retire Routes):** Apply `permission:users.*` middleware and Super Admin escalation guards to `/api/admin/users*`.
3. **Replace Broken `GET /api/admin/customers` (`Admin\UserController@customers`):** Create `GET /api/v1/admin/customers` with proper `permission:users.view`, pagination, and correct column names (`membership_tier`, `street`), and update `store/admin-store.ts:710` to call it.
4. **Fix `InventoryService::adjustStock` ID Collision:** Query `Inventory::where('variant_id', $variantId)` explicitly instead of passing `$variantId` into `lockInventoryPair()` (which matches `inventory.id` first).
5. **Fix Legacy `PaymentController@webhook` Raw Body & CSRF Exemption:** Pass `$request->getContent()` instead of `$request->all()` and add `api/payments/webhook/*` to CSRF exceptions (or decommission in favor of `/api/v1/payments/webhooks/{provider}`).
6. **Guard Unauthenticated Legacy Endpoints:** Require `auth:sanctum` and ownership checks on `/api/returns*`, `/api/products/{id}/reviews`, `/api/orders/track`, and add `where('status', 'active')` to `ProductController@show`.

## Priority 2: Broken & Missing Essential E-Commerce APIs
1. **Fix or Remove `GET /api/products/bestsellers`:** Implement `ProductController::bestSellers()` or remove the broken legacy route.
2. **Fix Legacy `Admin\ProductController@store`:** Replace `Product::count() + 1` ID generation and ensure `InventoryService::recordInitialStock()` creates `inventory` rows.
3. **Fix `DiscountV1Controller@validateCode`:** Use `$request->user('sanctum')` so per-customer coupon limits are enforced, and calculate `shipping` discount amounts properly.
4. **Fix `PaymentService::issueRefund` Concurrency Window:** Deduct `pending` refunds from `remainingCents` inside the lock transaction and verify `$existingAttempt->order_id === $order->id` in `initiatePayment`.

## Priority 3: Incomplete API Implementations
1. **Create V1 Wishlist Endpoints (`/api/v1/wishlist*`):** Filter active products, support Sanctum auth, and connect `store/wishlist-store.ts` to sync wishlists with the database.
2. **Create/Extend Admin Analytics API:** Supply real `payment_methods` breakdown and checkout conversion funnel metrics to replace hardcoded arrays in `app/admin/analytics/page.tsx`.
3. **Implement Global Activity Log Endpoint (`GET /api/v1/admin/activity-logs`):** Surface `activity_logs` in the admin portal.
4. **Wire Live Courier Adapters (`dhl`, `fedex`, `ups`):** Replace `RuntimeException` stubs in `CourierGatewayFactory` when carrier accounts are provisioned.

## Priority 4: Frontend / Backend Integration Issues
1. **Connect `Footer.tsx` Newsletter Form:** Wire `handleSubscribe` to `POST /api/newsletter/subscribe` (or a new `/api/v1/newsletter/subscribe`).
2. **Replace Static Mock Data in `app/admin/analytics/page.tsx`:** Consume `categorySales` and `regionalSales` from `useAdminStore()` instead of `lib/mock-data/admin/kpis.ts`.
3. **Wire Existing V1 Endpoints to UI:** Connect `app/account/page.tsx` to `/api/v1/addresses*`, `/auth/password`, `/exchanges` (`POST`), `/reviews/mine`; connect `app/admin/users/page.tsx` to `GET /api/v1/admin/permissions`.
4. **Consolidate Checkout Shipping Methods Call:** Use `shippingApi.getShippingMethods()` (`/api/v1/shipping/methods`) consistently in `app/checkout/page.tsx`.

## Priority 5: Duplicate & Unused API Cleanup
1. **Deprecate & Remove Legacy `/api/*` Routes:** Once `store/admin-store.ts` and `lib/api/*` are migrated to `/api/v1/*` and external webhooks are verified, remove superseded routes in `backend/routes/api.php`.
2. **Remove Unused Policies or Standardize Usage:** Either invoke `AddressPolicy`, `ProductPolicy`, and `ReturnRequestPolicy` (after aligning `ProductPolicy` to `products.update`) or remove the dead policy files.
3. **Remove Duplicate V1 Aliases:** Deprecate `/api/v1/customers/profile` in favor of `/api/v1/auth/me`.

## Priority 6: Performance & Maintainability Improvements
1. **Optimize `AdminDashboardV1Controller::index` `regionalSales`:** Aggregate `SUM(total_amount)` in SQL instead of loading all orders into PHP memory.
2. **Paginate `AdminUserController@show` Activity Logs:** Limit/paginate `activityLogs` instead of loading unbounded history.
3. **Harden Cart Cookie & Concurrency:** Set `velora_cart_token` cookie `secure` flag from `config('session.secure')` / `$request->isSecure()`, wrap `CartService::addItem` in `DB::transaction` + `lockForUpdate()`, and sort `variant_id` before locking in `CheckoutService::submitCheckout`.
4. **Fix Minor Legacy Bugs if Retained:** Guard `AuthController@logout` with `instanceof PersonalAccessToken` and wrap `AuthController@setDefaultAddress` in `DB::transaction`.
