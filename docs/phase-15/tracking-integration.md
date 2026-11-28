# Phase 15 – Tracking Integration

- **Live Tracking Retrieval (`DhlCourierGateway::fetchTrackingEvents`):** Polls `GET /shipments/{trackingNumber}/tracking`, mapping DHL `typeCode` (`OK`, `WC`, `DF`, `AR`, `PL`, `AF`, `PU`, `OH`, `RD`, `BA`, `NH`, `RT`) into internal `ShipmentStatus` values.
- **Deduplication & Out-of-Order Protection (`FulfillmentService::refreshTracking`):** Deduplicates events by `provider_event_id` (or `(status, occurred_at, description)`), sorts chronologically, and uses `PROGRESS_RANK` so late out-of-order events are recorded in `shipment_tracking_events` (`source: 'api_poll'`) without regressing shipment/order status.
- **Endpoints & Command:**
  - `POST /api/v1/admin/shipments/{id}/refresh-tracking` (`permission:shipping.view,shipping.tracking`)
  - `GET /api/v1/shipments/{trackingReference}/tracking` (customer/guest ownership verified)
  - `php artisan shipments:sync-tracking` (scheduled polling command for active live shipments)
