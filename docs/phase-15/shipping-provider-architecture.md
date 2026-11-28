# Phase 15 – Shipping Provider Architecture

- **Interface:** `App\Contracts\CourierGatewayInterface` (`providerKey`, `supportsLabels`, `supportsLiveTracking`, `bookShipment`, `generateLabel`, `cancelShipment`, `fetchTrackingEvents`, `verifyWebhookSignature`, `officialTrackingUrl`).
- **Factory:** `App\Services\Shipping\CourierGatewayFactory::make(?string $provider)`:
  - `manual` → `ManualCourierGateway` (default; never fabricates tracking or labels).
  - `sandbox` → `SandboxCourierGateway` (explicitly disabled in `production`).
  - `dhl` → `DhlCourierGateway` (requires `DHL_API_KEY` and `DHL_API_SECRET`).
  - `fedex`, `ups` → explicit `RuntimeException` awaiting carrier credentials/adapter onboarding.
