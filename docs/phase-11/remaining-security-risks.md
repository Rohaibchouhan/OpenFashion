# Phase 11 – Remaining Security Risks & Limitations

## 1. Unverified Live Third-Party Integrations
- **Live Stripe API (`StripeGateway`):** Tested with `Http::fake(...)` and signed webhook fixtures; live Stripe API keys/webhooks were not exercised against Stripe's remote servers.
- **Live Courier APIs (`dhl`, `fedex`, `ups`):** `CourierGatewayFactory` intentionally throws `RuntimeException` for live couriers until carrier credentials are onboarded; only `manual` and `sandbox` gateways are active.

## 2. Out-of-Scope Items (Deferred to Later Phases)
Per Phase 11 strict scope restrictions, the following were **not** modified:
- Legacy `/api/*` route removal/cleanup (retained for backward compatibility after hardening).
- Broken legacy `GET /api/admin/customers` (`store/admin-store.ts:710`) and `GET /api/products/bestsellers` (requires V1 customer endpoint / route cleanup in integration phase).
- Unwired V1 features: Wishlist APIs (`/api/v1/wishlist*`), Newsletter V1 API, Admin Analytics live charts, and `Shipping` discount type calculation in `DiscountV1Controller`.
- `Admin\ProductController@store` legacy ID generation (`Product::count() + 1`) — V1 `AdminProductController` is used by the admin UI.

## 3. Infrastructure & Deployment Prerequisites
- **Distributed Rate Limiting:** Throttling uses Laravel's configured cache driver (`CACHE_STORE`). Production multi-instance deployments must use a shared store (e.g., Redis) so rate limits are enforced globally across nodes.
- **HTTPS Cookie Enforcement:** `CartController::respondWithCartCookie()` now respects `config('session.secure')` / `$request->isSecure()`. Production `.env` must set `SESSION_SECURE_COOKIE=true` and `APP_URL=https://...`.
- **Browser E2E Tests:** Playwright/browser E2E tests were not run in this phase; verification relies on Laravel Feature tests, PHP syntax checks, TypeScript check, and Next.js production build.
