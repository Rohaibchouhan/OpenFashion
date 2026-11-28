# Phase 16: Frontend–Backend Workflow Mapping

## 1. Storefront & Customer Flows
- **Catalog & Product Detail:** Connected to `/api/v1/products`, `/api/v1/categories`, and `/api/v1/products/{slug}/reviews`.
- **Wishlist & Newsletter:** Connected to `/api/v1/wishlist` (with `/api/v1/wishlist/sync`) and `/api/v1/newsletter/subscribe` (Phase 13).
- **Cart & Checkout:** Connected to `/api/v1/cart/items`, `/api/v1/cart/coupon`, `/api/v1/cart/merge`, `/api/v1/checkout`, and `/api/v1/payments/create`.
- **Orders, Cancellations & Returns:** Connected to `/api/v1/orders`, `/api/v1/orders/{orderNumber}/cancel`, and `/api/v1/returns`.
- **Notifications & Support:** Connected to `/api/v1/notifications` and `/api/v1/support-requests`.

## 2. Admin Dashboard Flows
- **Orders & Shipments:** Connected to `/api/v1/admin/orders/*` and `/api/v1/admin/shipments/*`.
- **Returns, Exchanges & Refunds:** Connected to `/api/v1/admin/returns/*`, `/api/v1/admin/exchanges/*`, and `/api/v1/admin/orders/{id}/refunds`.
- **Customers, Analytics, Inventory & Activity Logs:** Connected to real V1 admin APIs (Phase 12).
- **Moderation & Support:** Connected to `/api/v1/admin/reviews/*` and `/api/v1/admin/support-requests/*`.
