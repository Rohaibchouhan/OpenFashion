# Phase 16: Admin Business Operations

## 1. Overview
Admin operations are protected by Laravel Sanctum authentication and Spatie/RBAC permissions (`RolePermissionSeeder`), with actions recorded in admin activity logs.

## 2. Operational Capabilities
- **Order Management:** Status transitions (`PATCH /api/v1/admin/orders/{id}/status`), internal notes (`OrderLifecycleService::addInternalNote`), and refunds (`POST /api/v1/admin/orders/{id}/refunds`).
- **Shipment Management:** Shipment creation (`POST /api/v1/admin/shipments`), dispatch (`POST /api/v1/admin/shipments/{id}/dispatch`), and tracking sync.
- **Returns & Exchanges:** Return status transitions (`PATCH /api/v1/admin/returns/{id}/status`), inspection (`POST /api/v1/admin/returns/{id}/inspection`), return refunds (`POST /api/v1/admin/returns/{id}/refund`), and exchange transitions (`PATCH /api/v1/admin/exchanges/{id}/status`).
- **Catalog, Inventory & Coupons:** Product, category, inventory, and coupon management connected to the admin dashboard (Phase 12).
- **Customers, Analytics & Activity Logs:** Real MySQL-backed customer management, analytics, and activity log endpoints (Phase 12).
- **Moderation & Support:** Review moderation (`PATCH /api/v1/admin/reviews/{id}/moderation`) and support replies (`POST /api/v1/admin/support-requests/{id}/reply`).
