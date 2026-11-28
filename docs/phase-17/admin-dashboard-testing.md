# Phase 17: Admin Dashboard Testing

## 1. Admin Authentication & Overview (`/admin`)
- Signed in as `admin@velora.com` (`Eleanor Vance`, `Super Admin`).
- All core admin APIs (`dashboard`, `orders`, `products`, `inventory`, `inventory/summary`, `returns`, `users`, `roles`, `promotions`, `customers`, `categories`, `shipments`, `shipping-methods`, `shipments/eligible-orders`, `exchanges`, `reviews`, `settings`) returned `200`.

## 2. Issues Discovered
1. **Rate Limit `429 Too Many Requests` (High – Fixed):** Navigating across `/admin/*` pages fired 20+ concurrent requests per mount, exhausting Laravel's `60/min` `api` rate limiter (`GET /api/v1/admin/support-requests [429]`). Fixed in `backend/app/Providers/AppServiceProvider.php` (`300/min` for authenticated users, `120/min` for guests).
2. **Mock Chart Dataset Notice on `/admin` Overview (Medium – Open):** `/admin` still renders `"Simulated storefront metrics for the selected period"` / `"Mock Dataset"` on the sales velocity chart, and `/admin/orders` displayed the 5 seeded orders (`ORD-2026-101`..`105`).
3. **Duplicate Initial Fetches (Medium – Open):** `/admin` fired duplicate `GET /api/v1/admin/dashboard` and `GET /api/v1/admin/orders?per_page=100` calls on mount.
