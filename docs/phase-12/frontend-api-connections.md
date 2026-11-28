# Phase 12 – Frontend API Connections

| Admin Page / Component | API Client / Store | Backend Endpoints Connected | Mock Data Removed / Replaced |
|---|---|---|---|
| `app/admin/customers/page.tsx` | `adminApi.getCustomers()` | `GET /api/v1/admin/customers` | Replaced legacy `/api/admin/customers`; added live search, status filter, pagination, loading/empty/error states |
| `components/admin/modals/CustomerModal.tsx` | `adminApi.getCustomer()`, `updateCustomer()`, `updateCustomerStatus()` | `GET/PUT /api/v1/admin/customers/{id}`, `PATCH .../status` | Replaced local-only notes & static customer view with live profile, addresses, orders, status toggle, and persisted notes |
| `store/admin-store.ts` | `adminApi.getCustomers()`, `updateCustomer()` | `GET /api/v1/admin/customers`, `PUT /api/v1/admin/customers/{id}` | Replaced broken legacy `/api/admin/customers` hydration and local-only `updateCustomerNotes` |
| `app/admin/analytics/page.tsx` | `adminApi.getAnalyticsOverview()` | `GET /api/v1/admin/analytics/overview` | Removed static `CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS` imports and fake `14,250`/`4,820`/`984` visitor counts |
| `app/admin/activity-logs/page.tsx` | `adminApi.getActivityLogs()` | `GET /api/v1/admin/activity-logs` | New real audit log viewer with search, module/date filters, pagination, and detail modal |
| `app/admin/inventory/page.tsx` | `adminApi.getInventory()`, `getLowStockInventory()`, `getOutOfStockInventory()`, `getAllInventoryMovements()` | `/api/v1/admin/inventory*` | Surfaced non-401 API errors instead of silent fallback |
