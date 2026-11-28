# Phase 12 – Remaining Gaps

1. **Browser E2E Tests:** Playwright/browser E2E tests were not executed in this phase; frontend integration was verified via TypeScript (`npx tsc --noEmit`), Next.js production build (`npm run build`), and backend Feature tests.
2. **Analytics Caching:** Analytics queries execute directly against indexed MySQL columns without a Redis cache layer; if order volume grows substantially, query caching with event-based invalidation can be added.
3. **Storefront & Non-Admin Gaps (Out of Phase 12 Scope):** Wishlist APIs, Newsletter V1 APIs, and legacy `/api/*` route removal remain out of scope for Phase 12.
4. **Role Seeder Sync in Existing DBs:** Existing deployments must run `php artisan db:seed --class=RolePermissionSeeder` to add the new `activity_logs.view` permission to `super-admin`, `admin`, and `store-admin` roles (note: `users.view` is also accepted as a fallback on `/api/v1/admin/activity-logs*`).
