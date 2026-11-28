# Phase 15 – Shipment Booking Workflow

1. **Eligibility:** `FulfillmentService::assertOrderEligible()` verifies paid/COD status and excludes `Cancelled`/`Failed`/`Refunded` orders.
2. **Idempotency:** `POST /api/v1/admin/shipments` checks `shipments.idempotency_key` before booking; `DhlCourierGateway::bookShipment()` passes `Message-Reference` header to DHL MyDHL API.
3. **Partial Fulfillment:** `FulfillmentService::getRemainingQuantities()` prevents shipping more units than ordered across active shipments.
4. **Atomic Persistence:** Booking and item allocation run inside `DB::transaction` + `lockForUpdate()`, storing `provider_shipment_id`, `tracking_number`, `tracking_url`, `booked_at`, and PDF/SVG label metadata.
5. **Cancellation:** `FulfillmentService::cancelShipment()` restricts cancellation to pre-dispatch shipments and calls `$gateway->cancelShipment()` when `provider_shipment_id` exists.
