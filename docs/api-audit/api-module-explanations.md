# API Module Explanations (13 Modules)

## 1. Authentication & User Management
- **V1 Customer Auth (`CustomerAuthController`)**: Handles registration (`/api/v1/auth/register`), login (`/api/v1/auth/login`), logout, current user (`/api/v1/auth/me` and alias `/api/v1/customers/profile`), profile update, password change, forgot/reset password, and signed email verification. Uses Sanctum cookie/token auth, merges guest carts on login/register via `CartService::mergeGuestCart()`, and enforces `throttle:login`, `throttle:password-reset`, and `throttle:verification`.
- **V1 Customer Addresses (`CustomerAddressV1Controller`)**: Full CRUD + set-default on `customer_addresses`. Note: `app/account/page.tsx` reads addresses from `/auth/me`, while `authApi.addAddress/setDefaultAddress/deleteAddress` have no active UI callers.
- **V1 Admin Auth & RBAC (`AdminAuthController`, `AdminUserController`, `AdminRoleController`)**: Separate admin login (`/api/v1/admin/auth/login`) enforcing `$user->isAdmin()` and `$user->isActive()`, plus full CRUD for staff users, status suspension (with token revocation), soft-delete/restore, role assignment, direct permission overrides, and custom role management. Guards against self-demotion and deleting/demoting the last active Super Admin.
- **Legacy (`AuthController`, `Admin\UserController`)**: Superseded by V1. `Admin\UserController` lacks `permission:` middleware, and `Admin\UserController::customers` (`/api/admin/customers`) is still called by `store/admin-store.ts:710` despite broken column references (`tier`, `address_line1`).

## 2. Product Catalog
- **V1 Storefront (`ProductCatalogController`, `CategoryCatalogController`)**: Powers `app/shop/page.tsx`, `app/search/page.tsx`, `app/products/[slug]/page.tsx`, and `store/catalog-store.ts`. Supports filtering by category, subcategory, gender, price range, colors, sizes, `in_stock`, `featured`, `new_arrival`, `sale`, search, sorting, and pagination. Only exposes `status = 'active'` products.
- **V1 Admin (`AdminProductController`, `AdminCategoryController`)**: Full CRUD, publish/archive, flag toggling, multi-image upload/delete (`public` disk), and variant CRUD. Syncs `ProductVariant` with `Inventory` via `InventoryService`.
- **Legacy (`ProductController`, `CategoryController`, `Admin\ProductController`)**: Superseded. `GET /api/products/bestsellers` is broken (missing `bestSellers` method), `ProductController@show` exposes inactive/draft products, and `Admin\ProductController@store` has an ID race condition and skips creating `inventory` rows.

## 3. Inventory Management
- **V1 (`AdminInventoryController`, `InventoryService`)**: Tracks `on_hand_stock`, `reserved_stock`, `available_stock` (`max(0, on_hand - reserved)`), `damaged_stock`, `incoming_stock`, and low/critical thresholds in `inventory`, with an immutable `inventory_movements` ledger and automatic `Notification` alerts. All mutations use `DB::transaction` + `lockForUpdate()`.
- **Connection to Catalog/Cart/Orders**: Product/variant creation initializes `Inventory`; `CartService` checks `available_stock`; `CheckoutService` reserves stock (`reserved_stock += qty`); `PaymentService` fulfills reservations (`on_hand_stock -= qty, reserved_stock -= qty`); cancellations/returns release or restock.
- **Legacy (`Admin\InventoryController`)**: Superseded; `adjust()` calls `InventoryService::adjustStock($variantId)` which has an ID-collision bug in `lockInventoryPair()`.

## 4. Shopping Cart
- **V1 (`CartController`, `CartService`)**: Supports guest carts (via `X-Session-Token` + `velora_cart_token` cookie) and authenticated user carts. Handles get, add, update quantity, remove, clear, guest-to-user merge (`/api/v1/cart/merge`), and coupon application/removal. `store/cart-store.ts` is fully wired to V1.
- **Legacy (`CartController`)**: Superseded; lacks cookie handling and merge endpoint.

## 5. Discounts & Promotions
- **V1 (`AdminPromotionV1Controller`, `CartController@applyCoupon`, `DiscountV1Controller@validateCode`)**: Admins manage promotions (percentage, fixed, shipping) with usage limits, per-customer limits, minimum order amounts, and start/expiry dates. Coupons are validated on cart apply and re-validated at checkout; `PromotionUsage` is finalized only upon paid order confirmation in `PaymentService`.
- **Gap**: `POST /api/v1/discounts/validate` uses `$request->user()` instead of `$request->user('sanctum')` on a public route, bypassing per-user checks, and returns `0.0` for `shipping` discount types.

## 6. Checkout
- **V1 (`CheckoutController`, `CheckoutService`)**: Provides shipping methods, `/validate`, `/summary`, `/checkout`, and `/{orderNumber}/cancel`. `submitCheckout()` runs inside `DB::transaction` + `lockForUpdate()`, re-validates prices/stock/promos, creates immutable `Order`, `OrderItem`, and `OrderAddress` snapshots, reserves inventory with an expiration window, and generates a hashed `guest_lookup_token_hash` for guest orders.
- **Legacy (`CheckoutController@process`, `OrderService`)**: Superseded; has a critical `session_token` IDOR bug and uses mock payment/tracking values.

## 7. Orders
- **V1 (`OrderV1Controller`, `AdminOrderV1Controller`, `OrderLifecycleService`)**: Customers view history (`GET /api/v1/orders`), view details, cancel unpaid/cancellable orders, and retry payments. Guests authenticate via `guest_token` + optional `email`. Admins list/filter orders, transition statuses via an explicit state machine (`ALLOWED_TRANSITIONS`, `PAID_ONLY_STATUSES`), and add internal notes.
- **Legacy (`OrderController`, `Admin\OrderController`)**: `POST /api/orders/track` is a placeholder returning fake DHL/ETA data without guest token verification.

## 8. Payments & Refunds
- **V1 (`PaymentV1Controller`, `PaymentService`, `PaymentGatewayFactory`)**:
  - **Production Integration (`StripeGateway`)**: Calls Stripe REST API (`/v1/checkout/sessions`, `/v1/payment_intents/{id}`, `/v1/refunds`) with `STRIPE_SECRET`, idempotency keys, and `Stripe-Signature` HMAC verification.
  - **Sandbox Integration (`SandboxGateway`)**: Blocked in production (`assertNonProduction()`); simulates checkout URLs, status retrieval, refunds, and HMAC-SHA256 webhooks.
  - **Order Sync**: Verified webhooks (`POST /api/v1/payments/webhooks/{provider}`) and `?reconcile=1` atomically update `Payment` and `Order` (`payment_status = 'Paid'`, `status = 'Confirmed'`), fulfill stock reservations, and finalize `PromotionUsage`.
  - **Refunds**: `POST /api/v1/admin/orders/{id}/refunds` and `POST /api/v1/admin/returns/{id}/refund` issue gateway refunds and update `refunds`, `payments`, and `orders`.
- **Legacy (`PaymentController@webhook`)**: Broken signature verification due to re-encoding `$request->all()`.

## 9. Shipping & Tracking
- **V1 (`AdminShippingMethodV1Controller`, `AdminShipmentV1Controller`, `ShipmentV1Controller`, `ShippingWebhookV1Controller`, `FulfillmentService`)**:
  - Admins manage shipping methods and create full/partial shipments from eligible orders, update tracking, dispatch, cancel, generate/download SVG labels (sandbox), and add manual tracking events.
  - Customers/guests track shipments via `GET /api/v1/shipments/{trackingReference}` and `GET /api/v1/orders/{orderNumber}/shipments` (with ownership/guest-token checks).
  - **Courier Gateways**: `ManualCourierGateway` and `SandboxCourierGateway` are implemented; `dhl`, `fedex`, `ups` in `CourierGatewayFactory` throw `RuntimeException` awaiting live carrier credentials.

## 10. Returns & Exchanges
- **V1 (`ReturnV1Controller`, `AdminReturnV1Controller`, `ExchangeV1Controller`, `AdminExchangeV1Controller`, `ReturnService`, `ExchangeService`)**:
  - Customers submit returns (with photo uploads, delivery/window/quantity validation) and cancel pending returns; admins transition statuses, record inspection outcomes (with idempotent `InventoryService::restockVariant`), and process refunds via `PaymentService::issueRefund()`.
  - Customers/admins manage exchanges with stock reservation on approval (`reserveStock`) and release on rejection/cancellation.
  - Note: Frontend `app/account/page.tsx` lists exchanges (`getMyExchanges`) but has no UI to submit a new exchange (`createExchange` is unwired).
- **Legacy (`ReturnController`, `Admin\ReturnController`)**: Unauthenticated guest/public access without ownership checks and hardcoded mock Paris/Visa data in `Admin\ReturnController@show`.

## 11. Reviews & Ratings
- **V1 (`ReviewV1Controller`, `AdminReviewV1Controller`, `ReviewService`)**: Public reads approved reviews; authenticated verified buyers (`Delivered` order check) submit/update/delete reviews; admins moderate (`pending`, `approved`, `rejected`, `hidden`). Recalculates `products.rating` and `products.review_count`.
- **Legacy (`ReviewController`)**: Unauthenticated, auto-approves reviews, and defaults empty rating to `5.0`.

## 12. Notifications & Customer Support
- **V1 (`NotificationV1Controller`, `SupportV1Controller`, `AdminSupportV1Controller`, `SupportService`)**: In-app notifications (`OrderLifecycleNotification`) with read/read-all endpoints; support tickets (`contact_enquiries`) with guest/auth creation (`SUP-XXXXXX`), threaded `responses` JSON, and staff replies.
- **Legacy (`EnquiryController`)**: `POST /api/newsletter/subscribe` (`newsletter_subscriptions`) is the only newsletter endpoint in the backend, but `Footer.tsx` does not call it.

## 13. Admin Dashboard & Settings
- **V1 (`AdminDashboardV1Controller`, `AdminSettingsV1Controller`)**:
  - `/api/v1/admin/dashboard`: Computes **real database metrics** (`orders`, `order_items`, `users`, `return_requests`, `inventory`, `products`, `categories`) for `30d`, `quarter`, and `ytd`, plus category sales and regional sales.
  - `/api/v1/admin/settings`: Persists general, payments, shipping, and notification settings in `store_settings` with hardcoded fallback defaults.
  - **Frontend Gap**: `app/admin/page.tsx` uses live `useAdminStore()` data from `/api/v1/admin/dashboard`, whereas `app/admin/analytics/page.tsx` still renders static mock `CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS`, and hardcoded `funnelSteps`.
