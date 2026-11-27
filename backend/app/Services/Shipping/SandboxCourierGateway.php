<?php

namespace App\Services\Shipping;

use App\Contracts\CourierGatewayInterface;
use App\Enums\ShipmentStatus;
use App\Models\Order;
use App\Models\Shipment;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Clearly labeled non-production Sandbox Courier Adapter.
 * Generates sandbox booking IDs, printable SVG shipping labels, and verifies signed webhooks
 * for development and automated tests. Strictly disabled in production.
 */
class SandboxCourierGateway implements CourierGatewayInterface
{
    public function providerKey(): string
    {
        return 'sandbox';
    }

    public function supportsLabels(): bool
    {
        return !app()->isProduction();
    }

    public function supportsLiveTracking(): bool
    {
        return !app()->isProduction();
    }

    protected function assertNonProduction(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Sandbox courier driver is disabled in production environments.');
        }
    }

    public function bookShipment(Shipment $shipment, Order $order, array $options = []): array
    {
        $this->assertNonProduction();

        $tracking = !empty($options['tracking_number'])
            ? trim((string) $options['tracking_number'])
            : ($shipment->tracking_number ?: 'SBX-' . strtoupper(Str::random(10)));

        $providerId = $shipment->provider_shipment_id ?: 'sbx_shp_' . strtolower(Str::random(12));
        $carrier = $options['carrier'] ?? $shipment->carrier ?: 'VELORA Sandbox Courier';

        $label = $this->renderSandboxSvgLabel($shipment, $order, $tracking, $carrier);

        return [
            'provider_shipment_id' => $providerId,
            'tracking_number' => $tracking,
            'tracking_url' => $this->officialTrackingUrl($carrier, $tracking),
            'estimated_delivery' => $options['estimated_delivery'] ?? $shipment->estimated_delivery?->toDateString() ?? now()->addDays(3)->toDateString(),
            'status' => ShipmentStatus::LabelCreated->value,
            'label_content' => $label,
            'label_format' => 'svg',
        ];
    }

    public function generateLabel(Shipment $shipment, Order $order): array
    {
        $this->assertNonProduction();

        $tracking = $shipment->tracking_number ?: 'SBX-' . strtoupper(Str::random(10));
        $carrier = $shipment->carrier ?: 'VELORA Sandbox Courier';

        return [
            'content' => $this->renderSandboxSvgLabel($shipment, $order, $tracking, $carrier),
            'format' => 'svg',
            'mime' => 'image/svg+xml',
        ];
    }

    public function cancelShipment(Shipment $shipment, string $reason): array
    {
        $this->assertNonProduction();

        return [
            'cancelled' => true,
            'message' => "Sandbox shipment voided: {$reason}",
        ];
    }

    public function fetchTrackingEvents(Shipment $shipment): array
    {
        $this->assertNonProduction();

        return [];
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array
    {
        $this->assertNonProduction();

        $secret = (string) config('services.shipping.sandbox.webhook_secret', '');
        if ($secret === '' || !$signatureHeader) {
            throw new RuntimeException('Missing sandbox shipping webhook signature.');
        }

        $expected = hash_hmac('sha256', $rawPayload, $secret);
        if (!hash_equals($expected, trim($signatureHeader))) {
            throw new RuntimeException('Invalid sandbox shipping webhook signature.');
        }

        $payload = json_decode($rawPayload, true);
        if (!is_array($payload)) {
            throw new RuntimeException('Invalid JSON webhook payload.');
        }

        return [
            'event_id' => (string) ($payload['event_id'] ?? $payload['id'] ?? ''),
            'event_type' => (string) ($payload['event_type'] ?? $payload['type'] ?? 'tracking.updated'),
            'status' => isset($payload['status']) ? (string) $payload['status'] : null,
            'shipment_reference' => $payload['shipment_reference'] ?? null,
            'provider_shipment_id' => $payload['provider_shipment_id'] ?? null,
            'tracking_number' => $payload['tracking_number'] ?? null,
            'location' => $payload['location'] ?? null,
            'description' => $payload['description'] ?? ($payload['message'] ?? null),
            'occurred_at' => (string) ($payload['occurred_at'] ?? now()->toIso8601String()),
            'estimated_delivery' => $payload['estimated_delivery'] ?? null,
            'raw' => $payload,
        ];
    }

    public function officialTrackingUrl(?string $carrier, ?string $trackingNumber): ?string
    {
        if (!$trackingNumber) {
            return null;
        }

        $appUrl = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:3000')), '/');
        return "{$appUrl}/track-order?ref=" . urlencode($trackingNumber);
    }

    protected function renderSandboxSvgLabel(Shipment $shipment, Order $order, string $tracking, string $carrier): string
    {
        $addr = (array) ($order->shipping_address ?? []);
        $destLine = e(trim(($addr['city'] ?? '') . ', ' . ($addr['postalCode'] ?? '') . ' ' . ($addr['country'] ?? '')));
        $customer = e((string) ($order->customer_name ?? 'Recipient'));
        $orderNo = e((string) $order->order_number);
        $shpRef = e((string) ($shipment->shipment_reference ?: 'SANDBOX'));
        $track = e($tracking);
        $car = e($carrier);
        $origin = e((string) ($shipment->dispatch_origin ?: config('services.shipping.dispatch_origin', 'VELORA Hub')));

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
  <rect width="600" height="400" fill="#ffffff" stroke="#111111" stroke-width="3"/>
  <rect width="600" height="58" fill="#111111"/>
  <text x="24" y="37" fill="#ffffff" font-family="monospace" font-size="20" font-weight="bold">VELORA ATELIER - SANDBOX SHIPPING LABEL</text>
  <text x="24" y="92" fill="#111111" font-family="sans-serif" font-size="14" font-weight="bold">CARRIER: {$car}</text>
  <text x="24" y="116" fill="#444444" font-family="monospace" font-size="13">SHIPMENT: {$shpRef} | ORDER: {$orderNo}</text>
  <text x="24" y="140" fill="#444444" font-family="sans-serif" font-size="12">FROM: {$origin}</text>
  <line x1="24" y1="160" x2="576" y2="160" stroke="#cccccc" stroke-width="1"/>
  <text x="24" y="190" fill="#111111" font-family="sans-serif" font-size="14" font-weight="bold">SHIP TO: {$customer}</text>
  <text x="24" y="215" fill="#222222" font-family="sans-serif" font-size="13">{$destLine}</text>
  <rect x="24" y="250" width="552" height="90" fill="#f7f7f7" stroke="#111111" stroke-width="1.5"/>
  <text x="300" y="292" text-anchor="middle" fill="#111111" font-family="monospace" font-size="22" font-weight="bold">{$track}</text>
  <text x="300" y="322" text-anchor="middle" fill="#666666" font-family="sans-serif" font-size="11">NON-PRODUCTION TEST LABEL ONLY (NOT VALID FOR POSTAGE)</text>
</svg>
SVG;
    }
}
