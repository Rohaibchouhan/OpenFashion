# Phase 16: Data Integrity & Reliability

## 1. Financial & Order Integrity
- Order totals, coupon discounts, and shipping fees are computed server-side during checkout; client-supplied totals are ignored.
- Payment webhooks (`POST /api/v1/payments/webhooks/sandbox`) and shipping webhooks (`POST /api/v1/shipping/webhooks/sandbox`) validate HMAC-SHA256 signatures via `X-Webhook-Signature` before mutating state.
- Checkout ownership and guest session tokens are validated to prevent IDOR access (Phase 11).

## 2. Inventory Consistency
- **Unpaid Cancellation:** `OrderLifecycleService::cancelOrder` calls `releaseOrderReservation()` to release reserved stock without double-incrementing on-hand stock.
- **Paid Unshipped Cancellation:** `OrderLifecycleService::cancelOrder` calls `restockVariant()` and transitions the order to `Cancelled`; shipped/delivered/cancelled/refunded orders are blocked with HTTP `422`.
- **Exchanges:** `ExchangeService::transitionStatus` reserves replacement stock on `Approved`, releases it on `Rejected`/`Cancelled`, fulfills on `Dispatched`, and completes on `Completed`.

## 3. Auditability
- Order state transitions log `OrderStatusHistory` and `OrderLifecycleNotification` records.
- Admin actions are tracked in admin activity logs, and RBAC permissions guard all `/api/v1/admin/*` routes.
