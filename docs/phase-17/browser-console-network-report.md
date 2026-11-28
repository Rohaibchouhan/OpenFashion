# Phase 17: Browser Console & Network Report

## 1. Console Findings
| Severity | Message / Issue | Page(s) | Root Cause | Status |
| :--- | :--- | :--- | :--- | :--- |
| **High** | `Failed to load resource: 429 (Too Many Requests)` | `/admin/*`, `/` | `RateLimiter::for('api')` was `60/min`, exhausted by 20+ concurrent `/admin` mount calls | **Fixed** (`300/min` auth, `120/min` guest) |
| **Medium** | `Failed to load resource: 401 (Unauthorized)` | Storefront (`/`, `/shop`, `/cart`, `/wishlist`, etc.) | `useWishlistStore.hydrateWishlist()` calls `GET /api/v1/wishlist` even when guest has no session | **Open** (caught gracefully in store, still logs 401 in browser network) |
| **Low** | `Failed to load resource: 404 (Not Found)` (`/favicon.ico`) | All pages | Missing app icon file | **Fixed** (added `app/icon.svg`) |
| **Low** | `Image with src "..." has "fill" but is missing "sizes" prop` | `/track-order` | `<Image fill>` without `sizes` attribute | **Open** (Next.js dev warning) |
| **Low** | `A form field element should have an id or name attribute` | `/`, `/track-order` | Form inputs missing `id`/`name` attributes | **Open** (browser issue hint) |

## 2. Network Findings
- **Duplicate Fetches:** `/shop` fired `GET /api/v1/products?sort=featured&page=1&per_page=12` 3 times on mount; `/products/[slug]` and `/admin` also fired duplicate initial GETs (React StrictMode / effect dependencies).
- **Verified 200 Responses:** All catalog, cart, checkout, order tracking, registration, and 17+ admin endpoints returned HTTP `200`/`201` with valid JSON payloads.
