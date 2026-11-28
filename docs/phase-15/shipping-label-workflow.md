# Phase 15 – Shipping Label Workflow

- **Generation (`POST /api/v1/admin/shipments/{id}/label`):** Calls `$gateway->generateLabel($shipment, $order)` (`DhlCourierGateway` returns base64-decoded PDF from DHL `documents[0].content`; `SandboxCourierGateway` returns SVG; `ManualCourierGateway` throws `RuntimeException`).
- **Secure Storage:** Stored on Laravel's private `local` disk under `shipping-labels/{shipment_reference}-{timestamp}.{ext}` (never exposed via `public` disk).
- **Protected Download (`GET /api/v1/admin/shipments/{id}/label`):** Requires `auth:sanctum`, `admin`, and `permission:shipping.labels`; streams file with `application/pdf` or `image/svg+xml` and logs `shipment.label_downloaded` via `ActivityLogger`.
