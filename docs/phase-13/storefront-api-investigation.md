# Phase 13 – Storefront API Investigation

**Date:** 2026-11-28  
**Scope:** Inspection of missing customer-facing storefront APIs (Wishlist, Newsletter) and audit of all storefront API connections.

---

## 1. Existing Storefront API Inventory

- **Catalog & Categories:** `/api/v1/products*`, `/api/v1/categories*` — fully implemented and connected (`store/catalog-store.ts`, `app/shop/page.tsx`, `app/search/page.tsx`, `app/products/[slug]/page.tsx`).
- **Cart & Coupons:** `/api/v1/cart*` — fully implemented and connected (`store/cart-store.ts`).
- **Checkout, Orders & Payments:** `/api/v1/checkout*`, `/api/v1/orders*`, `/api/v1/payments*` — fully implemented and connected (`app/checkout/page.tsx`, `app/checkout/payment-callback/page.tsx`, `app/account/page.tsx`, `app/track-order/page.tsx`).
- **Shipping & Tracking:** `/api/v1/shipping/methods`, `/api/v1/shipments/{trackingReference}` — fully implemented and connected (`app/checkout/page.tsx`, `app/track-order/page.tsx`).
- **Returns, Exchanges, Reviews, Notifications, Support:** `/api/v1/returns*`, `/api/v1/exchanges*`, `/api/v1/products/{slug}/reviews`, `/api/v1/notifications*`, `/api/v1/support-requests*` — implemented in backend and connected in `app/account/page.tsx`, `app/returns/page.tsx`, `app/products/[slug]/page.tsx`, `app/contact/page.tsx` (except `createExchange` and `reviews/mine` have no UI form yet).
- **Customer Auth & Addresses:** `/api/v1/auth/*`, `/api/v1/addresses*` — implemented in backend; `login`, `register`, `logout`, `me`, `updateProfile`, `forgotPassword` are connected.

---

## 2. Missing / Frontend-Only Features

1. **Wishlist (Frontend-Only):**
   - **Frontend:** `store/wishlist-store.ts` persists `Product[]` only in `localStorage` (`velora_wishlist`). `hooks/use-wishlist.ts`, `components/products/WishlistButton.tsx`, `app/wishlist/page.tsx`, and Header wishlist badge read from this store.
   - **Backend:** Only legacy `/api/wishlist*` (`WishlistController`) exists — no `/api/v1/wishlist*` routes, no `sync`/merge endpoint, no batch `status` endpoint, and legacy `WishlistController@index` does not filter out inactive/unpublished products.
   - **Existing DB Tables (Reusable):** `wishlists` (`id`, `user_id`, `timestamps`) and `wishlist_items` (`id`, `wishlist_id`, `product_id`, unique `['wishlist_id', 'product_id']`).

2. **Newsletter Subscription (Frontend-Only):**
   - **Frontend:** `components/layout/Footer.tsx:12-20` validates `email.includes('@')` and sets `subscribed = true` locally without calling any API.
   - **Backend:** Only legacy `POST /api/newsletter/subscribe` (`EnquiryController@newsletter`) exists — no `/api/v1/newsletter/*` endpoints, no confirmation token/double opt-in, no unsubscribe endpoint, and no rate limiting.
   - **Existing DB Table (Reusable with Enhancement):** `newsletter_subscriptions` (`id`, `email` unique, `status`, `timestamps`). Requires non-destructive migration to add `confirmation_token_hash`, `confirmation_expires_at`, `confirmed_at`, `unsubscribe_token_hash`, `unsubscribed_at`.
   - **Mail Infrastructure:** `config/mail.php` defaults `MAIL_MAILER=log` in `.env.example` (no live SMTP configured by default).

---

## 3. Required Backend & Frontend Changes

1. **Backend Wishlist V1:** Create `WishlistService` and `Api\V1\WishlistV1Controller` with `GET /api/v1/wishlist`, `POST /api/v1/wishlist/items`, `DELETE /api/v1/wishlist/items/{productId}`, `DELETE /api/v1/wishlist/items`, `POST /api/v1/wishlist/sync`, and `GET /api/v1/wishlist/status`.
2. **Backend Newsletter V1:** Add non-destructive migration on `newsletter_subscriptions`, update `NewsletterSubscription` model, create `NewsletterService` and `Api\V1\NewsletterV1Controller` with `POST /api/v1/newsletter/subscribe` (throttled), `GET /api/v1/newsletter/confirm`, and `POST /api/v1/newsletter/unsubscribe`.
3. **Frontend Integration:**
   - Add `wishlistApi` (`lib/api/wishlist.ts`) and `newsletterApi` (`lib/api/newsletter.ts`) using existing `api` client.
   - Update `store/wishlist-store.ts` & `hooks/use-wishlist.ts` to use `/api/v1/wishlist*` for authenticated customers, keep `localStorage` for guests, and call `syncWishlist()` on login/register (`app/login/page.tsx`, `app/register/page.tsx`) and reset auth mode on logout (`app/account/page.tsx`).
   - Connect `components/layout/Footer.tsx` to `newsletterApi.subscribe()` with loading, validation, error, and honest confirmation-delivery messaging.
