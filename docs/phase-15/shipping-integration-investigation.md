# Phase 15 – Shipping Integration Investigation

**Date:** 2026-11-28

## 1. Existing Shipping Architecture Inventory
- **Routes (`backend/routes/api_v1.php`):**
  - Customer: `GET /api/v1/shipping/methods`, `GET /api/v1/orders/{orderNumber}/shipments`, `GET /api/v1/shipments/{trackingReference}`.
  - Webhook: `POST /api/v1/shipping/webhooks/{provider}` (`ShippingWebhookV1Controller@handle`).
  - Admin: `GET/POST/PUT/DELETE /api/v1/admin/shipping-methods*`, `GET/POST/PATCH /api/v1/admin/shipments*`, `dispatch`, `cancel`, `tracking`, `label` (generate & download).
- **Services & Gateways:**
  - `CourierGatewayInterface` (`backend/app/Contracts/CourierGatewayInterface.php`)
  - `CourierGatewayFactory` — supports `manual` (`ManualCourierGateway`) and `sandbox` (`SandboxCourierGateway`, disabled in production); `dhl`, `fedex`, and `ups` currently throw `RuntimeException`.
  - `FulfillmentService` — handles atomic shipment creation (`idempotency_key`), partial fulfillment, dispatch, cancellation, SVG label storage (`local` disk), webhook deduplication (`shipping_webhook_events`), `PROGRESS_RANK` out-of-order protection, and `Order` status syncing.
  - `ShippingMethodService` — manages store-configured `shipping_methods` and zone/subtotal eligibility.
- **Database Tables:** `shipping_methods`, `shipments`, `shipment_items`, `shipment_tracking_events`, `shipping_webhook_events`, `orders`, `order_addresses`.
- **Frontend:** `lib/api/shipping.ts`, `app/admin/shipping/page.tsx`, `components/admin/modals/ShipmentModal.tsx`, `app/checkout/page.tsx`, `app/track-order/page.tsx`.

## 2. Gaps Identified
1. **No Live Courier HTTP Adapter:** `CourierGatewayFactory` has no live HTTP implementation for `dhl`, `fedex`, or `ups`.
2. **No Live Rate Quote Endpoint:** `POST /api/v1/shipping/rates` does not exist; only store-configured `shipping_methods` exist.
3. **No Live Tracking Refresh / Polling:** `POST /api/v1/admin/shipments/{id}/refresh-tracking` and scheduled `shipments:sync-tracking` polling command do not exist.
4. **Customer Tracking Empty State:** `app/track-order/page.tsx` should explicitly display `"Tracking information is not currently available from the courier."` when no courier tracking events exist.
