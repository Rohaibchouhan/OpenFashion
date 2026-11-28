# Phase 15 – Shipping Webhook Security

- **Endpoint:** `POST /api/v1/shipping/webhooks/{provider}` (`ShippingWebhookV1Controller@handle`), exempted from CSRF in `bootstrap/app.php` (`api/v1/shipping/webhooks/*`).
- **Signature Verification:** Reads raw `$request->getContent()` and `X-Webhook-Signature` / `X-Shipping-Signature`; `DhlCourierGateway::verifyWebhookSignature()` verifies HMAC-SHA256 using `DHL_WEBHOOK_SECRET` via `hash_equals()`.
- **Deduplication & Replay Protection:** `FulfillmentService::handleCourierWebhook()` persists `ShippingWebhookEvent` (`provider` + `event_id` / `sha256` payload hash) and ignores duplicates.
- **Out-of-Order Safety:** `PROGRESS_RANK` prevents terminal or advanced statuses (e.g. `Delivered`) from regressing on late `In Transit` events.
