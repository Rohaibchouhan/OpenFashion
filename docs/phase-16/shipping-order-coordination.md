# Phase 16: Shipping & Order Coordination

## 1. Overview
Shipping and order fulfillment are coordinated through the unified shipment architecture introduced and verified in Phase 15, reusing `orders`, `shipments`, `shipment_tracking_events`, and `shipping_methods`.

## 2. End-to-End Coordination Flow
1. **Checkout Rate Selection:** Customers select a shipping method during checkout; shipping cost is computed server-side.
2. **Shipment Creation:** Admins create shipments for paid/processing orders via `POST /api/v1/admin/shipments`.
3. **Dispatch & Tracking:** Dispatching via `POST /api/v1/admin/shipments/{id}/dispatch` books with the configured shipping provider (e.g. `sandbox` or `dhl` when credentials are configured), assigns a tracking number, and transitions the order to `Shipped`.
4. **Live Tracking & Webhooks:** Tracking updates arrive via `POST /api/v1/shipping/webhooks/sandbox` (secured by HMAC-SHA256 `X-Webhook-Signature` using `config('services.shipping.sandbox.webhook_secret')`) or carrier sync.
5. **Delivery Synchronization:** When a tracking event transitions a shipment to `Delivered`, the associated order status is synchronized to `Delivered`.

## 3. Limitations
- Live DHL Express production credentials (`DHL_API_KEY`) are empty in `.env.example`; real carrier booking and label generation require live credentials.
- Per-SKU product weights/dimensions currently fall back to 0.5 kg/unit unless explicitly configured.
