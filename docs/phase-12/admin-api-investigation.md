# Phase 12 – Admin API Investigation

**Date:** 2026-11-28  
**Scope:** Pre-implementation inspection of Admin Customer Management, Admin Analytics, Admin Activity Logs, and Inventory APIs & Frontend Connections.

---

## 1. Existing vs. Missing Functionality

### A. Admin Customer Management
- **Existing:**
  - Broken legacy `GET /api/admin/customers` (`Admin\UserController@customers`) — queries non-existent `$u->profile->tier` (actual: `membership_tier`) and `$u->addresses->first()->address_line1` (actual: `street`), uses hardcoded `'2026-11-16'` dates, and has no pagination.
  - `store/admin-store.ts:710` calls `adminApi.getCustomers()` (`GET /api/admin/customers`).
  - `app/admin/customers/page.tsx` and `components/admin/modals/CustomerModal.tsx` display customer directory, VIP/Regular tabs, search, CSV export, profile details, addresses, and local-only `updateCustomerNotes`.
- **Missing:**
  - `GET /api/v1/admin/customers` (paginated, search, status/tier/date/activity filters, sorting).
  - `GET /api/v1/admin/customers/{id}` (profile, addresses, order history, spend, returns, exchanges).
  - `PUT /api/v1/admin/customers/{id}` (update permitted profile/notes/tier; no password/role/Super Admin changes).
  - `PATCH /api/v1/admin/customers/{id}/status` (activate/deactivate/suspend with token revocation & `ActivityLogger`).
  - `GET /api/v1/admin/customers/{id}/orders` & `GET /api/v1/admin/customers/{id}/addresses`.

### B. Admin Analytics
- **Existing:**
  - `GET /api/v1/admin/dashboard` (`AdminDashboardV1Controller@index`) computes `30d`, `quarter`, `ytd` KPIs, `categorySales`, and `regionalSales` (though `regionalSales` loads orders into PHP memory).
  - `app/admin/page.tsx` consumes `useAdminStore()` (`kpis`, `categorySales`, `regionalSales`).
  - `app/admin/analytics/page.tsx` **still imports static mock arrays** `CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS` from `lib/mock-data/admin/kpis.ts` and hardcodes `funnelSteps` (`14,250`, `4,820`, `984`).
- **Missing:**
  - Dedicated `/api/v1/admin/analytics/*` endpoints (`overview`, `sales`, `orders`, `products`, `customers`, `inventory`) with full period filters (`today`, `7d`, `30d`, `90d`, `this_month`, `prev_month`, `this_year`, `custom`), SQL integer-cent aggregation, refund-adjusted net revenue, previous-period comparison, and payment method breakdown.
  - Real backend wiring in `app/admin/analytics/page.tsx`.

### C. Admin Activity Logs
- **Existing:**
  - `activity_logs` table (`2026_11_27_010011_create_notifications_and_activity_logs_tables.php`), `ActivityLog` model, and `ActivityLogger::log()` service are already implemented and called across V1 admin controllers.
  - `AdminUserController@show` returns per-user `activityLogs` on `/api/v1/admin/users/{id}`.
- **Missing:**
  - Global `GET /api/v1/admin/activity-logs` (paginated, newest-first, search, filter by actor/action/module/date range) and `GET /api/v1/admin/activity-logs/{id}`.
  - Sensitive key redaction in `ActivityLogger::log()`.
  - `activity_logs.view` permission in `RolePermissionSeeder` and frontend `/admin/activity-logs` page.

### D. Inventory API Repairs
- **Existing:**
  - Phase 11 already fixed the ID collision in `InventoryService::adjustStock()` (used by legacy `POST /api/admin/inventory/{variantId}/adjust`).
  - `AdminInventoryController` (`/api/v1/admin/inventory*`), `app/admin/inventory/page.tsx`, and `InventoryActionModal.tsx` are already wired to V1 endpoints.
- **Minor Gap:**
  - `app/admin/inventory/page.tsx:215-218` silently swallows API errors and falls back to `store.inventory` without displaying `apiError` on 403/500 responses.

---

## 2. Required Backend & Frontend Changes

1. **Backend:**
   - Create `AdminCustomerV1Controller` + `CustomerResource` + FormRequests under `/api/v1/admin/customers*` (`permission:customers.*`).
   - Create `AdminAnalyticsV1Controller` + `AnalyticsService` under `/api/v1/admin/analytics/*` (`permission:analytics.view`).
   - Create `AdminActivityLogV1Controller` + `ActivityLogResource` under `/api/v1/admin/activity-logs*` (`permission:activity_logs.view,users.view`), enhance `ActivityLogger` with sensitive-key redaction, and add `activity_logs.view` to `RolePermissionSeeder`.
   - Ensure `AdminInventoryController` and `InventoryService` remain authoritative and clean.
2. **Frontend:**
   - Update `lib/api/admin.ts` with V1 customer, analytics, and activity-log methods (switching `getCustomers` to `/api/v1/admin/customers`).
   - Update `store/admin-store.ts` to hydrate customers from `/api/v1/admin/customers` and persist customer notes/status updates.
   - Update `app/admin/customers/page.tsx` & `CustomerModal.tsx` for real search, pagination, status filters, detail loading, status toggling, and notes saving.
   - Update `app/admin/analytics/page.tsx` to use real `/api/v1/admin/analytics/*` data and date filters (removing mock `CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS`, and fake visitor counts).
   - Add `app/admin/activity-logs/page.tsx` and sidebar link for viewing, searching, filtering, and paginating `activity_logs`.
   - Surface API errors cleanly in `app/admin/inventory/page.tsx`.
