<?php

namespace App\Services\Shipping;

use App\Contracts\CourierGatewayInterface;
use App\Enums\ShipmentStatus;
use App\Models\Order;
use App\Models\Shipment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class DhlCourierGateway implements CourierGatewayInterface
{
    public function providerKey(): string
    {
        return 'dhl';
    }

    public function supportsLabels(): bool
    {
        return true;
    }

    public function supportsLiveTracking(): bool
    {
        return true;
    }

    protected function credentials(): array
    {
        $cfg = config('services.shipping.dhl', []);
        if (empty($cfg['api_key']) || empty($cfg['api_secret'])) {
            throw new RuntimeException('DHL Express API credentials are not configured.');
        }

        return [
            'api_key' => (string) $cfg['api_key'],
            'api_secret' => (string) $cfg['api_secret'],
            'account_number' => (string) ($cfg['account_number'] ?? ''),
            'base_url' => rtrim((string) ($cfg['base_url'] ?? 'https://express.api.dhl.com/mydhlapi/test'), '/'),
            'webhook_secret' => (string) ($cfg['webhook_secret'] ?? ''),
            'origin_country' => (string) ($cfg['origin_country'] ?? 'US'),
            'origin_city' => (string) ($cfg['origin_city'] ?? 'New York'),
            'origin_postal_code' => (string) ($cfg['origin_postal_code'] ?? '10001'),
        ];
    }

    public function getRates(array $destination, array $packages): array
    {
        $creds = $this->credentials();
        $totalWeight = max(0.5, array_sum(array_map(fn ($p) => (float) ($p['weight_kg'] ?? 0.5), $packages)));

        $response = Http::withBasicAuth($creds['api_key'], $creds['api_secret'])
            ->timeout(15)
            ->acceptJson()
            ->get("{$creds['base_url']}/rates", [
                'accountNumber' => $creds['account_number'],
                'originCountryCode' => $creds['origin_country'],
                'originCityName' => $creds['origin_city'],
                'originPostalCode' => $creds['origin_postal_code'],
                'destinationCountryCode' => strtoupper((string) ($destination['country_code'] ?? 'US')),
                'destinationCityName' => (string) ($destination['city'] ?? ''),
                'destinationPostalCode' => (string) ($destination['postal_code'] ?? ''),
                'weight' => round($totalWeight, 2),
                'length' => 35,
                'width' => 25,
                'height' => 10,
                'plannedShippingDate' => now()->addWeekday()->toDateString(),
                'isCustomsDeclarable' => 'false',
                'unitOfMeasurement' => 'metric',
            ]);

        if (!$response->successful()) {
            throw new RuntimeException('DHL rate quote failed: ' . ($response->json('detail') ?: $response->body()));
        }

        $products = (array) $response->json('products', []);

        return collect($products)->map(function (array $prod) {
            $priceRow = collect($prod['totalPrice'] ?? [])->firstWhere('currencyType', 'BILLC')
                ?? ($prod['totalPrice'][0] ?? []);

            return [
                'provider' => 'dhl',
                'serviceCode' => $prod['productCode'] ?? 'P',
                'name' => $prod['productName'] ?? 'DHL Express',
                'amount' => isset($priceRow['price']) ? (float) $priceRow['price'] : null,
                'currency' => $priceRow['priceCurrency'] ?? 'USD',
                'estimatedDelivery' => $prod['deliveryCapabilities']['estimatedDeliveryDateAndTime'] ?? null,
                'source' => 'courier_api',
            ];
        })->values()->all();
    }

    public function bookShipment(Shipment $shipment, Order $order, array $options = []): array
    {
        $creds = $this->credentials();
        $addr = (array) ($order->shipping_address ?? []);
        $weightKg = max(0.5, (float) ($options['weight_kg'] ?? $shipment->weight_kg ?? 1.0));

        $payload = [
            'plannedShippingDateAndTime' => now()->addWeekday()->format('Y-m-d\TH:i:s \G\M\T+00:00'),
            'pickup' => ['isRequested' => false],
            'productCode' => $options['service'] ?? $shipment->service ?: 'P',
            'accounts' => [['typeCode' => 'shipper', 'number' => $creds['account_number']]],
            'customerDetails' => [
                'shipperDetails' => [
                    'postalAddress' => [
                        'postalCode' => $creds['origin_postal_code'],
                        'cityName' => $creds['origin_city'],
                        'countryCode' => $creds['origin_country'],
                        'addressLine1' => (string) config('services.shipping.dispatch_origin', 'VELORA Hub'),
                    ],
                    'contactInformation' => [
                        'companyName' => 'VELORA Atelier',
                        'fullName' => 'VELORA Fulfillment',
                        'email' => config('mail.from.address', 'fulfillment@velora.com'),
                        'phone' => '+10000000000',
                    ],
                ],
                'receiverDetails' => [
                    'postalAddress' => [
                        'postalCode' => (string) ($addr['postalCode'] ?? $addr['postal_code'] ?? ''),
                        'cityName' => (string) ($addr['city'] ?? ''),
                        'countryCode' => strtoupper(substr((string) ($addr['country_code'] ?? $addr['country'] ?? 'US'), 0, 2)),
                        'addressLine1' => (string) ($addr['street'] ?? ''),
                    ],
                    'contactInformation' => [
                        'fullName' => (string) ($order->customer_name ?? 'Customer'),
                        'email' => (string) ($order->customer_email ?? ''),
                        'phone' => (string) ($order->customer_phone ?? '+10000000000'),
                    ],
                ],
            ],
            'content' => [
                'packages' => [[
                    'weight' => round($weightKg, 2),
                    'dimensions' => ['length' => 35, 'width' => 25, 'height' => 10],
                ]],
                'isCustomsDeclarable' => false,
                'description' => "VELORA Order {$order->order_number}",
            ],
            'outputImageProperties' => [
                'encodingFormat' => 'pdf',
            ],
        ];

        $response = Http::withBasicAuth($creds['api_key'], $creds['api_secret'])
            ->withHeaders([
                'Message-Reference' => (string) ($options['idempotency_key'] ?? $shipment->shipment_reference),
            ])
            ->timeout(20)
            ->acceptJson()
            ->post("{$creds['base_url']}/shipments", $payload);

        if (!$response->successful()) {
            throw new RuntimeException('DHL shipment booking failed: ' . ($response->json('detail') ?: $response->body()));
        }

        $body = $response->json();
        $trackingNumber = $body['shipmentTrackingNumber'] ?? null;
        if (!$trackingNumber) {
            throw new RuntimeException('DHL booking succeeded without a tracking number.');
        }

        $doc = $body['documents'][0] ?? null;
        $labelContent = !empty($doc['content']) ? base64_decode((string) $doc['content'], true) : null;

        return [
            'provider_shipment_id' => $trackingNumber,
            'tracking_number' => $trackingNumber,
            'tracking_url' => $body['trackingUrl'] ?? $this->officialTrackingUrl('DHL Express', $trackingNumber),
            'estimated_delivery' => $body['estimatedDeliveryDate']['estimatedDeliveryDate'] ?? null,
            'status' => ShipmentStatus::LabelCreated->value,
            'label_content' => $labelContent ?: null,
            'label_format' => $labelContent ? strtolower((string) ($doc['imageFormat'] ?? 'pdf')) : null,
        ];
    }

    public function generateLabel(Shipment $shipment, Order $order): array
    {
        $booking = $this->bookShipment($shipment, $order);
        if (empty($booking['label_content'])) {
            throw new RuntimeException('DHL did not return a printable label document.');
        }

        return [
            'content' => $booking['label_content'],
            'format' => $booking['label_format'] ?: 'pdf',
            'mime' => 'application/pdf',
        ];
    }

    public function cancelShipment(Shipment $shipment, string $reason): array
    {
        $creds = $this->credentials();
        $ref = $shipment->provider_shipment_id ?: $shipment->tracking_number;
        if (!$ref) {
            return ['cancelled' => true, 'message' => 'No provider shipment reference to void.'];
        }

        $response = Http::withBasicAuth($creds['api_key'], $creds['api_secret'])
            ->timeout(15)
            ->acceptJson()
            ->delete("{$creds['base_url']}/shipments/{$ref}");

        if (!$response->successful()) {
            throw new RuntimeException('DHL shipment cancellation failed: ' . ($response->json('detail') ?: $response->body()));
        }

        return [
            'cancelled' => true,
            'message' => "DHL shipment {$ref} voided.",
        ];
    }

    public function fetchTrackingEvents(Shipment $shipment): array
    {
        $creds = $this->credentials();
        $trackingNumber = $shipment->tracking_number ?: $shipment->provider_shipment_id;
        if (!$trackingNumber) {
            return [];
        }

        $response = Http::withBasicAuth($creds['api_key'], $creds['api_secret'])
            ->timeout(15)
            ->acceptJson()
            ->get("{$creds['base_url']}/shipments/{$trackingNumber}/tracking");

        if (!$response->successful()) {
            throw new RuntimeException('DHL tracking lookup failed: ' . ($response->json('detail') ?: $response->body()));
        }

        $events = (array) ($response->json('shipments.0.events') ?? []);

        return collect($events)->map(function (array $ev) use ($trackingNumber) {
            $code = strtoupper((string) ($ev['typeCode'] ?? ''));
            $mappedStatus = match ($code) {
                'OK' => ShipmentStatus::Delivered->value,
                'WC' => ShipmentStatus::OutForDelivery->value,
                'DF', 'AR', 'PL', 'AF' => ShipmentStatus::InTransit->value,
                'PU' => ShipmentStatus::Dispatched->value,
                'OH', 'RD' => ShipmentStatus::Exception->value,
                'BA', 'NH' => ShipmentStatus::DeliveryAttemptFailed->value,
                'RT' => ShipmentStatus::ReturnedToSender->value,
                default => ShipmentStatus::InTransit->value,
            };

            $occurredAt = trim(((string) ($ev['date'] ?? now()->toDateString())) . ' ' . ((string) ($ev['time'] ?? '00:00:00')));
            $location = $ev['serviceArea'][0]['description'] ?? null;
            $description = $ev['description'] ?? 'Courier scan update';

            return [
                'provider_event_id' => sha1($trackingNumber . '|' . $code . '|' . $occurredAt . '|' . $description),
                'status' => $mappedStatus,
                'location' => $location,
                'description' => $description,
                'occurred_at' => $occurredAt,
            ];
        })->values()->all();
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array
    {
        $creds = $this->credentials();
        $secret = $creds['webhook_secret'];
        if ($secret === '' || !$signatureHeader) {
            throw new RuntimeException('Missing DHL webhook signature.');
        }

        $expected = hash_hmac('sha256', $rawPayload, $secret);
        if (!hash_equals($expected, trim($signatureHeader))) {
            throw new RuntimeException('Invalid DHL webhook signature.');
        }

        $payload = json_decode($rawPayload, true);
        if (!is_array($payload)) {
            throw new RuntimeException('Invalid DHL webhook JSON payload.');
        }

        return [
            'event_id' => (string) ($payload['event_id'] ?? $payload['id'] ?? ''),
            'event_type' => (string) ($payload['event_type'] ?? 'tracking.updated'),
            'status' => isset($payload['status']) ? (string) $payload['status'] : null,
            'shipment_reference' => $payload['shipment_reference'] ?? null,
            'provider_shipment_id' => $payload['provider_shipment_id'] ?? ($payload['tracking_number'] ?? null),
            'tracking_number' => $payload['tracking_number'] ?? null,
            'location' => $payload['location'] ?? null,
            'description' => $payload['description'] ?? null,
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
        return 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=' . urlencode(trim($trackingNumber));
    }
}
