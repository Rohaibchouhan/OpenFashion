# Phase 16 – Order Cancellation Workflow

- **Customer Cancellation:** `POST /api/v1/orders/{orderNumber}/cancel` (`OrderV1Controller@cancel`) and `POST /api/v1/checkout/{orderNumber}/cancel` enforce owner or `guest_token` verification.
- **Eligibility:** `OrderLifecycleService::cancelOrder()` blocks cancellation for `Shipped`, `Delivered`, `Cancelled`, and `Refunded` orders (`422`).
- **Inventory & Payment Coordination:**
  - Unpaid orders release reserved stock (`releaseOrderReservation()`).
  - Paid unshipped orders restock deducted stock (`restockVariant()`), mark `status = 'Cancelled'`, log `OrderStatusHistory` + `OrderLifecycleNotification`, and leave financial refund settlement to `PaymentService::issueRefund()` (`POST /api/v1/admin/orders/{id}/refunds`) so refunds are only marked `Refunded` after verified gateway confirmation.
- **Shipment Cancellation:** `FulfillmentService::cancelShipment()` only allows cancelling pre-dispatch shipments and voids the provider booking where supported.
