<?php

namespace App\Contracts;

use App\Models\Order;
use App\Models\Shipment;

interface CourierGatewayInterface
{
    public function providerKey(): string;

    public function supportsLabels(): bool;

    public function supportsLiveTracking(): bool;

    /**
     * Reserve/book a shipment with the courier provider (or manual assignment).
     *
     * @return array{
     *   provider_shipment_id: ?string,
     *   tracking_number: ?string,
     *   tracking_url: ?string,
     *   estimated_delivery: ?string,
     *   status: ?string,
     *   label_content: ?string,
     *   label_format: ?string
     * }
     */
    public function bookShipment(Shipment $shipment, Order $order, array $options = []): array;

    /**
     * Generate/retrieve a printable label binary/markup if supported.
     *
     * @return array{content: string, format: string, mime: string}
     */
    public function generateLabel(Shipment $shipment, Order $order): array;

    /**
     * Cancel an existing shipment with the courier provider.
     *
     * @return array{cancelled: bool, message: ?string}
     */
    public function cancelShipment(Shipment $shipment, string $reason): array;

    /**
     * Fetch verified tracking events from provider API where supported.
     *
     * @return array<int, array{
     *   provider_event_id: ?string,
     *   status: string,
     *   location: ?string,
     *   description: ?string,
     *   occurred_at: string
     * }>
     */
    public function fetchTrackingEvents(Shipment $shipment): array;

    /**
     * Verify signed webhook payload from courier provider and normalize event data.
     *
     * @return array{
     *   event_id: string,
     *   event_type: string,
     *   status: ?string,
     *   shipment_reference: ?string,
     *   provider_shipment_id: ?string,
     *   tracking_number: ?string,
     *   location: ?string,
     *   description: ?string,
     *   occurred_at: string,
     *   estimated_delivery: ?string,
     *   raw: array
     * }
     */
    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array;

    public function officialTrackingUrl(?string $carrier, ?string $trackingNumber): ?string;
}
