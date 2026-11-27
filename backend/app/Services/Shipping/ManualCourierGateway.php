<?php

namespace App\Services\Shipping;

use App\Contracts\CourierGatewayInterface;
use App\Models\Order;
use App\Models\Shipment;
use RuntimeException;

/**
 * Manual fulfillment adapter used when shipments are handed off to couriers manually
 * without live courier API credentials. Never fabricates tracking numbers or live events.
 */
class ManualCourierGateway implements CourierGatewayInterface
{
    public function providerKey(): string
    {
        return 'manual';
    }

    public function supportsLabels(): bool
    {
        return false;
    }

    public function supportsLiveTracking(): bool
    {
        return false;
    }

    public function bookShipment(Shipment $shipment, Order $order, array $options = []): array
    {
        $trackingNumber = !empty($options['tracking_number'])
            ? trim((string) $options['tracking_number'])
            : $shipment->tracking_number;

        $carrier = $options['carrier'] ?? $shipment->carrier;

        return [
            'provider_shipment_id' => $shipment->provider_shipment_id,
            'tracking_number' => $trackingNumber ?: null,
            'tracking_url' => $options['tracking_url'] ?? $this->officialTrackingUrl($carrier, $trackingNumber),
            'estimated_delivery' => $options['estimated_delivery'] ?? $shipment->estimated_delivery?->toDateString(),
            'status' => $shipment->status,
            'label_content' => null,
            'label_format' => null,
        ];
    }

    public function generateLabel(Shipment $shipment, Order $order): array
    {
        throw new RuntimeException('Manual courier provider does not support automated label generation. Upload or enter courier label details directly.');
    }

    public function cancelShipment(Shipment $shipment, string $reason): array
    {
        return [
            'cancelled' => true,
            'message' => 'Manual shipment marked cancelled locally.',
        ];
    }

    public function fetchTrackingEvents(Shipment $shipment): array
    {
        return [];
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array
    {
        throw new RuntimeException('Manual courier driver does not accept automated provider webhooks without configured courier credentials.');
    }

    public function officialTrackingUrl(?string $carrier, ?string $trackingNumber): ?string
    {
        if (!$trackingNumber) {
            return null;
        }

        $encoded = urlencode(trim($trackingNumber));
        $lower = strtolower((string) $carrier);

        if (str_contains($lower, 'dhl')) {
            return "https://www.dhl.com/global-en/home/tracking.html?tracking-id={$encoded}";
        }
        if (str_contains($lower, 'fedex')) {
            return "https://www.fedex.com/fedextrack/?trknbr={$encoded}";
        }
        if (str_contains($lower, 'ups')) {
            return "https://www.ups.com/track?tracknum={$encoded}";
        }

        return null;
    }
}
