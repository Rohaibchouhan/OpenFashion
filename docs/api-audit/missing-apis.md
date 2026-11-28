# Missing APIs & Unwired Integrations

This report separates **(A) genuinely missing backend `/api/v1/*` endpoints** required by VELORA from **(B) existing backend APIs that are simply not wired into the frontend**.

---

## A. Missing Backend APIs (Required by Frontend / Architecture)

| Missing API | Module | Why Needed | Frontend Feature Requiring It | What It Should Do | Priority |
|---|---|---|---|---|---|
| `GET /api/v1/admin/customers` (and `GET /api/v1/admin/customers/{id}`) | Admin Users & Customers | `store/admin-store.ts:710` currently calls legacy `GET /api/admin/customers`, which is **broken** (wrong column names `tier`, `address_line1`; hardcoded dates; unpaginated). | `app/admin/customers/page.tsx` & `store/admin-store.ts` | Paginated list of customers with `CustomerProfile` (`membership_tier`), aggregated `orders_count`, `total_spent`, `last_order_at`, and `CustomerAddress` (`street`), protected by `permission:users.view` or `customers.view`. | **High (P1/P2)** |
| `GET /api/v1/wishlist`, `POST /api/v1/wishlist/toggle`, `DELETE /api/v1/wishlist/{productId}` | Wishlist | Wishlist only exists in legacy `/api/wishlist*` (unused) and frontend `localStorage` (`store/wishlist-store.ts`), so wishlists do not sync across devices or sessions. | `app/wishlist/page.tsx`, `components/products/WishlistButton.tsx`, `store/wishlist-store.ts` | Standardized V1 wishlist endpoints returning `ProductResource` for active products only, with optional guest-to-user merge. | **Medium (P3)** |
| `POST /api/v1/newsletter/subscribe` (and `GET /api/v1/admin/newsletter`) | Marketing / Support | `Footer.tsx` newsletter form is local-only; only legacy `POST /api/newsletter/subscribe` exists. | `components/layout/Footer.tsx:12–20` | V1 newsletter subscription endpoint with rate limiting and standardized `ApiResponse`. | **Medium (P4)** |
| `GET /api/v1/admin/analytics` (or extended `/api/v1/admin/dashboard`) | Admin Analytics | `app/admin/analytics/page.tsx` hardcodes `PAYMENT_METHODS` and `funnelSteps` (`14,250 -> 4,820 -> 984`) and imports static `CATEGORY_SALES`/`REGIONAL_SALES`. | `app/admin/analytics/page.tsx` | Return real payment method breakdown (`payments` table), conversion funnel metrics, and period-filtered category/regional sales. | **Medium (P3)** |
| `GET /api/v1/admin/activity-logs` | Admin Audit / Settings | `ActivityLogger` writes to `activity_logs` on every admin mutation, and `AdminUserController@show` loads user logs, but there is no global audit log endpoint for admins. | Admin Activity / Security Audit | Paginated, filterable view of `activity_logs` (actor, action, subject, date range) under `permission:settings.view` or `users.view`. | **Low (P5)** |
| Live Courier API Adapters (`dhl`, `fedex`, `ups`) | Shipping & Fulfillment | `CourierGatewayFactory` throws `RuntimeException` for `dhl`, `fedex`, and `ups` (`L26–39`). Only `manual` and `sandbox` work. | `app/admin/shipping/page.tsx` (carrier booking & labels) | Implement live carrier API clients when production courier credentials are onboarded. | **Low/Blocked on 3P** |

---

## B. Existing Backend V1 APIs Missing Frontend UI Wiring

These `/api/v1/*` endpoints are **already implemented and tested**, but the frontend has no UI calling them:

1. **Customer Address Book UI**: `GET/POST/PUT/DELETE /api/v1/addresses*` (`authApi.addAddress`, `setDefaultAddress`, `deleteAddress` exist in `lib/api/auth.ts` but are not wired to `app/account/page.tsx`).
2. **Password Reset & Change Password UI**: `POST /api/v1/auth/reset-password`, `PUT /api/v1/auth/password`, `POST /api/v1/auth/email/verification-notification` (`authApi` methods exist, no UI pages/forms).
3. **Customer Exchange Submission UI**: `POST /api/v1/exchanges` (`serviceApi.createExchange` exists; `app/account/page.tsx` only lists exchanges).
4. **Customer Review Management UI**: `GET /api/v1/reviews/mine`, `PUT /api/v1/reviews/{id}`, `DELETE /api/v1/reviews/{id}`.
5. **Admin Order Payment & Refund History UI**: `GET /api/v1/admin/orders/{id}/payments`, `GET /api/v1/admin/refunds`.
6. **Admin Product Variant & Image Delete UI**: `DELETE /api/v1/admin/products/{id}/images/{imageId}`, `POST/PUT/DELETE /api/v1/admin/products/{id}/variants*`.
7. **Admin Permissions Matrix**: `GET /api/v1/admin/permissions` (UI currently uses static `PERMISSION_MODULES` from `lib/mock-data/admin/users.ts`).
