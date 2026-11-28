<?php

namespace App\Services\Shipping;

use App\Enums\ShipmentStatus;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Shipment;
use App\Models\ShipmentItem;
use App\Models\ShipmentTrackingEvent;
use App\Models\ShippingMethod;
use App\Models\ShippingWebhookEvent;
use App\Notifications\OrderLifecycleNotification;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class FulfillmentService
{
    public const ALLOWED_TRANSITIONS = [
        'Pending' => ['Processing', 'Label Created', 'Packed', 'Dispatched', 'Cancelled'],
        'Processing' => ['Label Created', 'Packed', 'Dispatched', 'Cancelled'],
        'Label Created' => ['Packed', 'Dispatched', 'Cancelled'],
        'Packed' => ['Dispatched', 'Cancelled'],
        'Dispatched' => ['In Transit', 'Out for Delivery', 'Delivered', 'Delivery Attempt Failed', 'Exception', 'Returned to Sender'],
        'In Transit' => ['Out for Delivery', 'Delivered', 'Delivery Attempt Failed', 'Exception', 'Returned to Sender'],
        'Out for Delivery' => ['Delivered', 'Delivery Attempt Failed', 'Exception', 'Returned to Sender'],
        'Delivery Attempt Failed' => ['In Transit', 'Out for Delivery', 'Delivered', 'Exception', 'Returned to Sender'],
        'Exception' => ['In Transit', 'Out for Delivery', 'Delivered', 'Returned to Sender', 'Cancelled'],
        'Delivered' => [],
        'Returned to Sender' => [],
        'Cancelled' => [],
    ];

    public const DISPATCHED_OR_LATER = [
        'Dispatched',
        'In Transit',
        'Out for Delivery',
        'Delivered',
        'Delivery Attempt Failed',
        'Exception',
    ];

    public const PROGRESS_RANK = [
        'Pending' => 1,
        'Processing' => 2,
        'Label Created' => 3,
        'Packed' => 4,
        'Dispatched' => 5,
        'In Transit' => 6,
        'Out for Delivery' => 7,
        'Delivery Attempt Failed' => 7,
        'Exception' => 7,
        'Delivered' => 8,
        'Returned to Sender' => 9,
        'Cancelled' => 9,
    ];

    public function __construct(
        protected CourierGatewayFactory $gatewayFactory
    ) {}

    public function isOrderEligibleForFulfillment(Order $order): bool
    {
        if (in_array($order->status, ['Cancelled', 'Failed', 'Refunded'], true)) {
            return false;
        }

        if ($order->payment_method === 'cod') {
            return in_array($order->status, ['Pending', 'Confirmed', 'Processing', 'Shipped'], true);
        }

        return in_array($order->payment_status, ['Paid', 'Partially Refunded'], true);
    }

    public function assertOrderEligible(Order $order): void
    {
        if (!$this->isOrderEligibleForFulfillment($order)) {
            throw ValidationException::withMessages([
                'order' => ["Order {$order->order_number} (status: {$order->status}, payment: {$order->payment_status}) is not eligible for fulfillment."],
            ]);
        }
    }

    /**
     * Remaining unshipped quantity per order_item_id across active (non-cancelled) shipments.
     *
     * @return array<int, int>
     */
    public function getRemainingQuantities(Order $order): array
    {
        $order->loadMissing(['items', 'shipments.items']);

        $allocated = [];
        foreach ($order->shipments as $shp) {
            if ($shp->status === ShipmentStatus::Cancelled->value) {
                continue;
            }
            foreach ($shp->items as $si) {
                $allocated[$si->order_item_id] = ($allocated[$si->order_item_id] ?? 0) + (int) $si->quantity;
            }
        }

        $remaining = [];
        foreach ($order->items as $item) {
            $left = max(0, (int) $item->quantity - ($allocated[$item->id] ?? 0));
            $remaining[$item->id] = $left;
        }

        return $remaining;
    }

    /**
     * Create a full or partial shipment idempotently inside a DB transaction.
     * Note: Creating a shipment never marks the parent order as Shipped until dispatch.
     */
    public function createShipment(Order $order, array $data, ?int $actorId = null): Shipment
    {
        $idempotencyKey = !empty($data['idempotency_key']) ? trim((string) $data['idempotency_key']) : null;
        if ($idempotencyKey !== null) {
            $existing = Shipment::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                throw new ConflictHttpException("Duplicate shipment request detected ({$existing->shipment_reference}).");
            }
        }

        return DB::transaction(function () use ($order, $data, $actorId, $idempotencyKey) {
            $lockedOrder = Order::with(['items', 'shipments.items'])
                ->where('id', $order->id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->assertOrderEligible($lockedOrder);

            $remaining = $this->getRemainingQuantities($lockedOrder);
            $requestedItems = $data['items'] ?? null;

            $allocation = [];
            if (is_array($requestedItems) && !empty($requestedItems)) {
                $itemsById = $lockedOrder->items->keyBy('id');
                foreach ($requestedItems as $req) {
                    $orderItemId = (int) ($req['order_item_id'] ?? 0);
                    $qty = (int) ($req['quantity'] ?? 0);

                    if (!$itemsById->has($orderItemId) || $qty <= 0) {
                        throw ValidationException::withMessages([
                            'items' => ['Invalid order item or quantity supplied for shipment.'],
                        ]);
                    }
                    $availableQty = $remaining[$orderItemId] ?? 0;
                    if ($qty > $availableQty) {
                        $itemTitle = $itemsById->get($orderItemId)->title;
                        throw ValidationException::withMessages([
                            'items' => ["Requested quantity ({$qty}) for '{$itemTitle}' exceeds remaining unshipped quantity ({$availableQty})."],
                        ]);
                    }
                    $allocation[$orderItemId] = ($allocation[$orderItemId] ?? 0) + $qty;
                }
            } else {
                foreach ($remaining as $orderItemId => $leftQty) {
                    if ($leftQty > 0) {
                        $allocation[$orderItemId] = $leftQty;
                    }
                }
            }

            if (empty($allocation)) {
                throw ValidationException::withMessages([
                    'items' => ['All items in this order have already been allocated to active shipments.'],
                ]);
            }

            $trackingNumber = !empty($data['tracking_number']) ? trim((string) $data['tracking_number']) : null;
            if ($trackingNumber !== null && Shipment::where('tracking_number', $trackingNumber)->exists()) {
                throw ValidationException::withMessages([
                    'tracking_number' => ["Tracking number '{$trackingNumber}' is already assigned to another shipment."],
                ]);
            }

            $methodCode = $data['shipping_method_code'] ?? $lockedOrder->shipping_method;
            $method = $methodCode ? ShippingMethod::where('code', $methodCode)->first() : null;

            $provider = strtolower(trim((string) ($data['provider'] ?? config('services.shipping.default', 'manual'))));
            $gateway = $this->gatewayFactory->make($provider);

            $carrier = trim((string) ($data['carrier'] ?? $method?->carrier ?? 'VELORA Courier'));
            $service = isset($data['service']) ? trim((string) $data['service']) : ($method?->name ?? 'Standard');
            $origin = trim((string) ($data['dispatch_origin'] ?? config('services.shipping.dispatch_origin', 'New York Fulfillment Hub')));

            $initialStatus = ShipmentStatus::Pending->value;
            if (!empty($data['initial_status'])) {
                $normalized = ShipmentStatus::normalize((string) $data['initial_status']);
                if (in_array($normalized, [ShipmentStatus::Pending->value, ShipmentStatus::Processing->value, ShipmentStatus::Packed->value], true)) {
                    $initialStatus = $normalized;
                }
            }

            $shipment = Shipment::create([
                'shipment_reference' => $this->generateUniqueReference(),
                'idempotency_key' => $idempotencyKey,
                'order_id' => $lockedOrder->id,
                'shipping_method_id' => $method?->id,
                'shipping_method_code' => $methodCode,
                'provider' => $gateway->providerKey(),
                'carrier' => $carrier,
                'service' => $service,
                'tracking_number' => $trackingNumber,
                'tracking_url' => $data['tracking_url'] ?? $gateway->officialTrackingUrl($carrier, $trackingNumber),
                'status' => $initialStatus,
                'dispatch_origin' => $origin,
                'weight_kg' => isset($data['weight_kg']) ? (float) $data['weight_kg'] : null,
                'package_dimensions' => $data['package_dimensions'] ?? null,
                'package_notes' => $data['package_notes'] ?? null,
                'notes' => $data['notes'] ?? null,
                'estimated_delivery' => $data['estimated_delivery'] ?? null,
                'packed_at' => $initialStatus === ShipmentStatus::Packed->value ? now() : null,
            ]);

            foreach ($allocation as $orderItemId => $qty) {
                ShipmentItem::create([
                    'shipment_id' => $shipment->id,
                    'order_item_id' => $orderItemId,
                    'quantity' => $qty,
                ]);
            }

            if (!empty($data['book_with_provider'])) {
                $booking = $gateway->bookShipment($shipment, $lockedOrder, $data);
                if (!empty($booking['tracking_number']) && Shipment::where('tracking_number', $booking['tracking_number'])->where('id', '!=', $shipment->id)->exists()) {
                    throw new RuntimeException('Provider returned a duplicate tracking number.');
                }

                $updates = [
                    'provider_shipment_id' => $booking['provider_shipment_id'] ?? $shipment->provider_shipment_id,
                    'tracking_number' => $booking['tracking_number'] ?? $shipment->tracking_number,
                    'tracking_url' => $booking['tracking_url'] ?? $shipment->tracking_url,
                    'estimated_delivery' => $booking['estimated_delivery'] ?? $shipment->estimated_delivery,
                    'status' => $booking['status'] ?? $shipment->status,
                ];

                if (!empty($booking['label_content'])) {
                    $labelMeta = $this->storeLabelFile($shipment, $booking['label_content'], $booking['label_format'] ?? 'svg');
                    $updates = array_merge($updates, $labelMeta);
                }

                $shipment->update($updates);
            }

            ShipmentTrackingEvent::create([
                'shipment_id' => $shipment->id,
                'status' => $shipment->status,
                'location' => $origin,
                'description' => "Shipment {$shipment->shipment_reference} created" . ($shipment->tracking_number ? " (Tracking: {$shipment->tracking_number})" : ''),
                'source' => 'admin',
                'actor_id' => $actorId,
                'occurred_at' => now(),
            ]);

            $timeline = (array) ($lockedOrder->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Shipment {$shipment->shipment_reference} prepared ({$shipment->carrier})",
            ];
            $lockedOrder->update(['timeline' => $timeline]);

            OrderLifecycleNotification::dispatchForOrder(
                $lockedOrder,
                'shipment.created',
                "Shipment {$shipment->shipment_reference} Created",
                "We have prepared shipment {$shipment->shipment_reference} for order {$lockedOrder->order_number}.",
                ['shipment_reference' => $shipment->shipment_reference, 'tracking_number' => $shipment->tracking_number]
            );

            if ($shipment->tracking_number) {
                OrderLifecycleNotification::dispatchForOrder(
                    $lockedOrder,
                    'shipment.tracking_assigned',
                    "Tracking Assigned for {$lockedOrder->order_number}",
                    "Tracking number {$shipment->tracking_number} ({$shipment->carrier}) has been assigned to your shipment.",
                    ['shipment_reference' => $shipment->shipment_reference, 'tracking_number' => $shipment->tracking_number]
                );
            }

            return $shipment->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });
    }

    public function updateShipmentDetails(Shipment $shipment, array $data, ?int $actorId = null): Shipment
    {
        return DB::transaction(function () use ($shipment, $data, $actorId) {
            $locked = Shipment::with('order')->where('id', $shipment->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, [ShipmentStatus::Delivered->value, ShipmentStatus::Cancelled->value, ShipmentStatus::ReturnedToSender->value], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot modify a shipment that is already '{$locked->status}'."],
                ]);
            }

            $oldTracking = $locked->tracking_number;
            $newTracking = array_key_exists('tracking_number', $data)
                ? (trim((string) $data['tracking_number']) ?: null)
                : $oldTracking;

            if ($newTracking !== null && $newTracking !== $oldTracking && Shipment::where('tracking_number', $newTracking)->where('id', '!=', $locked->id)->exists()) {
                throw ValidationException::withMessages([
                    'tracking_number' => ["Tracking number '{$newTracking}' is already assigned to another shipment."],
                ]);
            }

            $gateway = $this->gatewayFactory->make($locked->provider);
            $carrier = isset($data['carrier']) ? trim((string) $data['carrier']) : $locked->carrier;

            $updates = [
                'carrier' => $carrier,
                'service' => array_key_exists('service', $data) ? $data['service'] : $locked->service,
                'tracking_number' => $newTracking,
                'tracking_url' => array_key_exists('tracking_url', $data)
                    ? $data['tracking_url']
                    : ($newTracking !== $oldTracking || $carrier !== $locked->carrier
                        ? ($gateway->officialTrackingUrl($carrier, $newTracking) ?? $locked->tracking_url)
                        : $locked->tracking_url),
                'dispatch_origin' => array_key_exists('dispatch_origin', $data) ? $data['dispatch_origin'] : $locked->dispatch_origin,
                'weight_kg' => array_key_exists('weight_kg', $data) ? $data['weight_kg'] : $locked->weight_kg,
                'package_dimensions' => array_key_exists('package_dimensions', $data) ? $data['package_dimensions'] : $locked->package_dimensions,
                'package_notes' => array_key_exists('package_notes', $data) ? $data['package_notes'] : $locked->package_notes,
                'notes' => array_key_exists('notes', $data) ? $data['notes'] : $locked->notes,
                'estimated_delivery' => array_key_exists('estimated_delivery', $data) ? $data['estimated_delivery'] : $locked->estimated_delivery,
            ];

            $locked->update($updates);

            if ($newTracking && $newTracking !== $oldTracking) {
                ShipmentTrackingEvent::create([
                    'shipment_id' => $locked->id,
                    'status' => $locked->status,
                    'location' => $locked->dispatch_origin ?: 'Fulfillment Hub',
                    'description' => "Tracking number updated to {$newTracking}",
                    'source' => 'admin',
                    'actor_id' => $actorId,
                    'occurred_at' => now(),
                ]);

                if ($locked->order) {
                    OrderLifecycleNotification::dispatchForOrder(
                        $locked->order,
                        'shipment.tracking_assigned',
                        "Tracking Updated for {$locked->order->order_number}",
                        "Tracking number {$newTracking} ({$carrier}) has been assigned to shipment {$locked->shipment_reference}.",
                        ['shipment_reference' => $locked->shipment_reference, 'tracking_number' => $newTracking]
                    );
                }
            }

            if (!empty($data['status']) && $data['status'] !== $locked->status) {
                $targetStatus = ShipmentStatus::normalize((string) $data['status']) ?? (string) $data['status'];
                return $this->transitionShipmentStatus(
                    shipment: $locked->fresh(['order', 'items']),
                    targetStatus: $targetStatus,
                    location: $data['location'] ?? $locked->dispatch_origin,
                    description: $data['note'] ?? null,
                    source: 'admin',
                    actorId: $actorId
                );
            }

            return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });
    }

    public function dispatchShipment(Shipment $shipment, array $data = [], ?int $actorId = null): Shipment
    {
        return DB::transaction(function () use ($shipment, $data, $actorId) {
            $locked = Shipment::with(['order', 'items'])->where('id', $shipment->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, [
                ShipmentStatus::Pending->value,
                ShipmentStatus::Processing->value,
                ShipmentStatus::LabelCreated->value,
                ShipmentStatus::Packed->value,
            ], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Shipment {$locked->shipment_reference} in status '{$locked->status}' cannot be dispatched."],
                ]);
            }

            $gateway = $this->gatewayFactory->make($locked->provider);
            $trackingNumber = !empty($data['tracking_number'])
                ? trim((string) $data['tracking_number'])
                : $locked->tracking_number;

            if (!$trackingNumber && $gateway->providerKey() === 'sandbox') {
                $booking = $gateway->bookShipment($locked, $locked->order, $data);
                $trackingNumber = $booking['tracking_number'];
                $locked->provider_shipment_id = $booking['provider_shipment_id'] ?? $locked->provider_shipment_id;
                $locked->tracking_url = $booking['tracking_url'] ?? $locked->tracking_url;
                if (!$locked->label_path && !empty($booking['label_content'])) {
                    $labelMeta = $this->storeLabelFile($locked, $booking['label_content'], $booking['label_format'] ?? 'svg');
                    $locked->fill($labelMeta);
                }
            }

            if (!$trackingNumber) {
                throw ValidationException::withMessages([
                    'tracking_number' => ['A verified tracking number is required before dispatching this shipment.'],
                ]);
            }

            if (Shipment::where('tracking_number', $trackingNumber)->where('id', '!=', $locked->id)->exists()) {
                throw ValidationException::withMessages([
                    'tracking_number' => ["Tracking number '{$trackingNumber}' is already assigned to another shipment."],
                ]);
            }

            $locked->tracking_number = $trackingNumber;
            $locked->tracking_url = $data['tracking_url'] ?? $locked->tracking_url ?: $gateway->officialTrackingUrl($locked->carrier, $trackingNumber);
            if (!empty($data['estimated_delivery'])) {
                $locked->estimated_delivery = $data['estimated_delivery'];
            }
            $locked->save();

            return $this->transitionShipmentStatus(
                shipment: $locked,
                targetStatus: ShipmentStatus::Dispatched->value,
                location: $data['location'] ?? $locked->dispatch_origin ?? 'Fulfillment Hub',
                description: $data['note'] ?? "Shipment dispatched via {$locked->carrier} ({$trackingNumber})",
                source: 'admin',
                actorId: $actorId
            );
        });
    }

    public function cancelShipment(Shipment $shipment, string $reason, ?int $actorId = null): Shipment
    {
        return DB::transaction(function () use ($shipment, $reason, $actorId) {
            $locked = Shipment::with(['order'])->where('id', $shipment->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, [
                ShipmentStatus::Pending->value,
                ShipmentStatus::Processing->value,
                ShipmentStatus::LabelCreated->value,
                ShipmentStatus::Packed->value,
            ], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot cancel shipment in status '{$locked->status}'. Only pre-dispatch shipments may be cancelled."],
                ]);
            }

            $gateway = $this->gatewayFactory->make($locked->provider);
            if ($locked->provider_shipment_id) {
                $gateway->cancelShipment($locked, $reason);
            }

            $locked->update([
                'status' => ShipmentStatus::Cancelled->value,
                'cancelled_at' => now(),
                'cancellation_reason' => trim($reason),
            ]);

            ShipmentTrackingEvent::create([
                'shipment_id' => $locked->id,
                'status' => ShipmentStatus::Cancelled->value,
                'location' => $locked->dispatch_origin ?: 'Fulfillment Hub',
                'description' => "Shipment cancelled: {$reason}",
                'source' => 'admin',
                'actor_id' => $actorId,
                'occurred_at' => now(),
            ]);

            if ($locked->order) {
                $timeline = (array) ($locked->order->timeline ?? []);
                $timeline[] = [
                    'timestamp' => now()->format('M d, H:i'),
                    'event' => "Shipment {$locked->shipment_reference} cancelled ({$reason})",
                ];
                $locked->order->update(['timeline' => $timeline]);
            }

            return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });
    }

    public function generateLabel(Shipment $shipment, ?int $actorId = null): Shipment
    {
        return DB::transaction(function () use ($shipment, $actorId) {
            $locked = Shipment::with('order')->where('id', $shipment->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === ShipmentStatus::Cancelled->value) {
                throw ValidationException::withMessages([
                    'status' => ['Cannot generate label for a cancelled shipment.'],
                ]);
            }

            $gateway = $this->gatewayFactory->make($locked->provider);
            if (!$gateway->supportsLabels()) {
                throw ValidationException::withMessages([
                    'provider' => ["Courier provider '{$locked->provider}' does not support automated label generation."],
                ]);
            }

            if (!$locked->tracking_number || !$locked->provider_shipment_id) {
                $booking = $gateway->bookShipment($locked, $locked->order);
                $locked->provider_shipment_id = $booking['provider_shipment_id'] ?? $locked->provider_shipment_id;
                $locked->tracking_number = $locked->tracking_number ?: ($booking['tracking_number'] ?? null);
                $locked->tracking_url = $locked->tracking_url ?: ($booking['tracking_url'] ?? null);
            }

            $label = $gateway->generateLabel($locked, $locked->order);
            $meta = $this->storeLabelFile($locked, $label['content'], $label['format']);

            $nextStatus = $locked->status === ShipmentStatus::Pending->value || $locked->status === ShipmentStatus::Processing->value
                ? ShipmentStatus::LabelCreated->value
                : $locked->status;

            $locked->update(array_merge($meta, [
                'provider_shipment_id' => $locked->provider_shipment_id,
                'tracking_number' => $locked->tracking_number,
                'tracking_url' => $locked->tracking_url,
                'status' => $nextStatus,
            ]));

            ShipmentTrackingEvent::create([
                'shipment_id' => $locked->id,
                'status' => $nextStatus,
                'location' => $locked->dispatch_origin ?: 'Fulfillment Hub',
                'description' => "Shipping label generated ({$locked->label_format})",
                'source' => 'admin',
                'actor_id' => $actorId,
                'occurred_at' => now(),
            ]);

            return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });
    }

    public function addTrackingEvent(
        Shipment $shipment,
        string $rawStatus,
        ?string $location = null,
        ?string $description = null,
        string $source = 'admin',
        ?int $actorId = null,
        ?Carbon $occurredAt = null,
        ?string $providerEventId = null,
        ?array $rawPayload = null
    ): Shipment {
        $normalized = ShipmentStatus::normalize($rawStatus);
        if (!$normalized) {
            throw ValidationException::withMessages([
                'status' => ["Invalid shipment status '{$rawStatus}'."],
            ]);
        }

        return $this->transitionShipmentStatus(
            shipment: $shipment,
            targetStatus: $normalized,
            location: $location,
            description: $description,
            source: $source,
            actorId: $actorId,
            occurredAt: $occurredAt,
            providerEventId: $providerEventId,
            rawPayload: $rawPayload,
            allowOutOfOrderWebhook: $source !== 'admin'
        );
    }

    public function handleCourierWebhook(string $provider, string $rawPayload, ?string $signatureHeader): array
    {
        $gateway = $this->gatewayFactory->make($provider);
        $event = $gateway->verifyWebhookSignature($rawPayload, $signatureHeader);

        $eventId = trim((string) ($event['event_id'] ?? ''));
        if ($eventId === '') {
            $eventId = 'shp_hash_' . hash('sha256', $rawPayload);
        }

        $existing = ShippingWebhookEvent::where('provider', $gateway->providerKey())
            ->where('event_id', $eventId)
            ->first();

        if ($existing && in_array($existing->status, ['processed', 'ignored'], true)) {
            return [
                'status' => 'duplicate',
                'event_id' => $eventId,
                'message' => 'Shipping webhook already processed.',
            ];
        }

        $webhookLog = $existing ?: ShippingWebhookEvent::create([
            'provider' => $gateway->providerKey(),
            'event_id' => $eventId,
            'event_type' => $event['event_type'],
            'tracking_number' => $event['tracking_number'],
            'status' => 'received',
            'payload_hash' => hash('sha256', $rawPayload),
        ]);

        $shipment = null;
        if (!empty($event['shipment_reference'])) {
            $shipment = Shipment::where('shipment_reference', $event['shipment_reference'])->first();
        }
        if (!$shipment && !empty($event['provider_shipment_id'])) {
            $shipment = Shipment::where('provider_shipment_id', $event['provider_shipment_id'])->first();
        }
        if (!$shipment && !empty($event['tracking_number'])) {
            $shipment = Shipment::where('tracking_number', $event['tracking_number'])->first();
        }

        if (!$shipment) {
            $webhookLog->update([
                'status' => 'ignored',
                'error_message' => 'Matching shipment not found.',
                'processed_at' => now(),
            ]);

            return ['status' => 'ignored', 'event_id' => $eventId, 'message' => 'Shipment not found'];
        }

        $mappedStatus = $event['status']
            ? ShipmentStatus::normalize((string) $event['status'])
            : match ($event['event_type']) {
                'shipment.dispatched', 'tracking.dispatched' => ShipmentStatus::Dispatched->value,
                'shipment.in_transit', 'tracking.in_transit' => ShipmentStatus::InTransit->value,
                'shipment.out_for_delivery', 'tracking.out_for_delivery' => ShipmentStatus::OutForDelivery->value,
                'shipment.delivered', 'tracking.delivered' => ShipmentStatus::Delivered->value,
                'shipment.delivery_attempted', 'tracking.delivery_attempted' => ShipmentStatus::DeliveryAttemptFailed->value,
                'shipment.exception', 'tracking.exception' => ShipmentStatus::Exception->value,
                'shipment.returned', 'tracking.returned' => ShipmentStatus::ReturnedToSender->value,
                default => null,
            };

        if (!$mappedStatus) {
            $webhookLog->update([
                'shipment_id' => $shipment->id,
                'status' => 'ignored',
                'error_message' => 'Unrecognized tracking status in webhook.',
                'processed_at' => now(),
            ]);
            return ['status' => 'ignored', 'event_id' => $eventId];
        }

        $occurredAt = !empty($event['occurred_at']) ? Carbon::parse($event['occurred_at']) : now();

        if (!empty($event['estimated_delivery'])) {
            $shipment->update(['estimated_delivery' => $event['estimated_delivery']]);
        }

        $updatedShipment = $this->transitionShipmentStatus(
            shipment: $shipment,
            targetStatus: $mappedStatus,
            location: $event['location'] ?? null,
            description: $event['description'] ?? "Courier update: {$mappedStatus}",
            source: 'courier_webhook',
            actorId: null,
            occurredAt: $occurredAt,
            providerEventId: $eventId,
            rawPayload: $event['raw'] ?? null,
            allowOutOfOrderWebhook: true
        );

        $webhookLog->update([
            'shipment_id' => $updatedShipment->id,
            'tracking_number' => $updatedShipment->tracking_number,
            'status' => 'processed',
            'processed_at' => now(),
        ]);

        return [
            'status' => 'processed',
            'event_id' => $eventId,
            'shipment_reference' => $updatedShipment->shipment_reference,
            'shipment_status' => $updatedShipment->status,
        ];
    }

    protected function transitionShipmentStatus(
        Shipment $shipment,
        string $targetStatus,
        ?string $location = null,
        ?string $description = null,
        string $source = 'admin',
        ?int $actorId = null,
        ?Carbon $occurredAt = null,
        ?string $providerEventId = null,
        ?array $rawPayload = null,
        bool $allowOutOfOrderWebhook = false
    ): Shipment {
        $eventTime = $occurredAt ?? now();

        return DB::transaction(function () use (
            $shipment,
            $targetStatus,
            $location,
            $description,
            $source,
            $actorId,
            $eventTime,
            $providerEventId,
            $rawPayload,
            $allowOutOfOrderWebhook
        ) {
            $locked = Shipment::with(['order', 'items'])
                ->where('id', $shipment->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($providerEventId !== null) {
                $dupEvent = ShipmentTrackingEvent::where('shipment_id', $locked->id)
                    ->where('provider_event_id', $providerEventId)
                    ->exists();
                if ($dupEvent) {
                    return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
                }
            }

            $currentRank = self::PROGRESS_RANK[$locked->status] ?? 0;
            $targetRank = self::PROGRESS_RANK[$targetStatus] ?? 0;

            if ($source === 'admin') {
                if ($locked->status !== $targetStatus) {
                    $allowed = self::ALLOWED_TRANSITIONS[$locked->status] ?? [];
                    if (!in_array($targetStatus, $allowed, true)) {
                        throw ValidationException::withMessages([
                            'status' => ["Shipment cannot transition from '{$locked->status}' to '{$targetStatus}'."],
                        ]);
                    }
                }
            }

            // Record tracking history without overwriting earlier events
            ShipmentTrackingEvent::create([
                'shipment_id' => $locked->id,
                'provider_event_id' => $providerEventId,
                'status' => $targetStatus,
                'location' => $location,
                'description' => $description ?: "Shipment status: {$targetStatus}",
                'source' => $source,
                'actor_id' => $actorId,
                'occurred_at' => $eventTime,
                'raw_payload' => $rawPayload,
            ]);

            // Out-of-order / terminal protection: NEVER regress a Delivered/Cancelled/Returned shipment or move backwards on late webhooks
            $isTerminal = in_array($locked->status, [
                ShipmentStatus::Delivered->value,
                ShipmentStatus::Cancelled->value,
                ShipmentStatus::ReturnedToSender->value,
            ], true);

            if ($allowOutOfOrderWebhook && ($isTerminal || $targetRank < $currentRank)) {
                return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
            }

            $updates = ['status' => $targetStatus];
            if ($targetStatus === ShipmentStatus::Packed->value && !$locked->packed_at) {
                $updates['packed_at'] = $eventTime;
            }
            if (in_array($targetStatus, self::DISPATCHED_OR_LATER, true) && !$locked->shipped_at) {
                $updates['shipped_at'] = $eventTime;
            }
            if ($targetStatus === ShipmentStatus::Delivered->value && !$locked->delivered_at) {
                $updates['delivered_at'] = $eventTime;
            }
            if ($targetStatus === ShipmentStatus::Cancelled->value && !$locked->cancelled_at) {
                $updates['cancelled_at'] = $eventTime;
            }

            $locked->update($updates);
            $locked->refresh();

            if ($locked->order) {
                $this->syncOrderWithShipments($locked->order, $locked, $targetStatus);
            }

            return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });
    }

    /**
     * Synchronize parent Order status & timeline based on verified shipment statuses and fulfillment completeness.
     */
    protected function syncOrderWithShipments(Order $order, Shipment $triggerShipment, string $shipmentStatus): void
    {
        $lockedOrder = Order::with(['items', 'shipments.items'])
            ->where('id', $order->id)
            ->lockForUpdate()
            ->firstOrFail();

        $totalOrderedQty = (int) $lockedOrder->items->sum('quantity');
        $dispatchedQty = 0;
        $deliveredQty = 0;
        $activeNonCancelledCount = 0;
        $deliveredShipmentsCount = 0;

        foreach ($lockedOrder->shipments as $shp) {
            if ($shp->status === ShipmentStatus::Cancelled->value) {
                continue;
            }
            $activeNonCancelledCount++;
            $shpQty = (int) $shp->items->sum('quantity');

            if (in_array($shp->status, self::DISPATCHED_OR_LATER, true)) {
                $dispatchedQty += $shpQty;
            }
            if ($shp->status === ShipmentStatus::Delivered->value) {
                $deliveredQty += $shpQty;
                $deliveredShipmentsCount++;
            }
        }

        $timeline = (array) ($lockedOrder->timeline ?? []);
        $updates = [];

        if ($triggerShipment->tracking_number && !$lockedOrder->tracking_number) {
            $updates['tracking_number'] = $triggerShipment->tracking_number;
        }

        $allItemsDelivered = $totalOrderedQty > 0
            && $deliveredQty >= $totalOrderedQty
            && $activeNonCancelledCount > 0
            && $deliveredShipmentsCount === $activeNonCancelledCount;

        $allItemsDispatched = $totalOrderedQty > 0 && $dispatchedQty >= $totalOrderedQty;

        if ($allItemsDelivered && $lockedOrder->status !== 'Delivered') {
            $updates['status'] = 'Delivered';
            $updates['delivered_at'] = $lockedOrder->delivered_at ?: ($triggerShipment->delivered_at ?: now());
            if (!$lockedOrder->shipped_at) {
                $updates['shipped_at'] = $triggerShipment->shipped_at ?: now();
            }
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => 'Order delivered (verified by carrier confirmation)',
            ];
            $updates['timeline'] = $timeline;
            $lockedOrder->update($updates);

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'status' => 'Delivered',
                'notes' => "Delivery confirmed via shipment {$triggerShipment->shipment_reference}",
                'created_at' => now(),
            ]);
        } elseif ($allItemsDispatched && in_array($lockedOrder->status, ['Pending', 'Confirmed', 'Processing'], true)) {
            $updates['status'] = 'Shipped';
            $updates['shipped_at'] = $lockedOrder->shipped_at ?: ($triggerShipment->shipped_at ?: now());
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Order shipped via {$triggerShipment->carrier}" . ($triggerShipment->tracking_number ? " ({$triggerShipment->tracking_number})" : ''),
            ];
            $updates['timeline'] = $timeline;
            $lockedOrder->update($updates);

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'status' => 'Shipped',
                'notes' => "All items dispatched via shipment {$triggerShipment->shipment_reference}",
                'created_at' => now(),
            ]);
        } elseif ($dispatchedQty > 0 && $dispatchedQty < $totalOrderedQty && in_array($lockedOrder->status, ['Pending', 'Confirmed'], true)) {
            $updates['status'] = 'Processing';
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Partial shipment {$triggerShipment->shipment_reference} dispatched ({$dispatchedQty}/{$totalOrderedQty} units)",
            ];
            $updates['timeline'] = $timeline;
            $lockedOrder->update($updates);

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'status' => 'Processing',
                'notes' => "Partial shipment {$triggerShipment->shipment_reference} dispatched",
                'created_at' => now(),
            ]);
        } elseif (!empty($updates)) {
            $lockedOrder->update($updates);
        }

        // Dispatch event-specific customer notifications
        $eventMap = [
            ShipmentStatus::Dispatched->value => [
                'shipment.dispatched',
                "Order {$lockedOrder->order_number} Dispatched",
                "Shipment {$triggerShipment->shipment_reference} has been dispatched via {$triggerShipment->carrier}.",
            ],
            ShipmentStatus::InTransit->value => [
                'shipment.in_transit',
                "Shipment {$triggerShipment->shipment_reference} In Transit",
                "Your shipment for order {$lockedOrder->order_number} is now in transit.",
            ],
            ShipmentStatus::OutForDelivery->value => [
                'shipment.out_for_delivery',
                "Out for Delivery: {$lockedOrder->order_number}",
                "Your VELORA shipment {$triggerShipment->shipment_reference} is out for delivery today.",
            ],
            ShipmentStatus::DeliveryAttemptFailed->value => [
                'shipment.delivery_attempted',
                "Delivery Attempted: {$lockedOrder->order_number}",
                "The courier attempted delivery for shipment {$triggerShipment->shipment_reference}.",
            ],
            ShipmentStatus::Delivered->value => [
                'shipment.delivered',
                "Delivered: Order {$lockedOrder->order_number}",
                "Your shipment {$triggerShipment->shipment_reference} has been delivered.",
            ],
            ShipmentStatus::Exception->value => [
                'shipment.exception',
                "Delivery Exception: {$lockedOrder->order_number}",
                "A courier exception occurred on shipment {$triggerShipment->shipment_reference}.",
            ],
        ];

        if (isset($eventMap[$shipmentStatus])) {
            [$evKey, $title, $msg] = $eventMap[$shipmentStatus];
            OrderLifecycleNotification::dispatchForOrder(
                $lockedOrder,
                $evKey,
                $title,
                $msg,
                [
                    'shipment_reference' => $triggerShipment->shipment_reference,
                    'tracking_number' => $triggerShipment->tracking_number,
                    'carrier' => $triggerShipment->carrier,
                ]
            );
        }
    }

    public function refreshTracking(Shipment $shipment, ?int $actorId = null): array
    {
        $gateway = $this->gatewayFactory->make($shipment->provider);
        if (!$gateway->supportsLiveTracking()) {
            return [
                'shipment' => $shipment->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']),
                'addedEvents' => 0,
                'message' => "Courier provider '{$shipment->provider}' does not support automated tracking polling.",
            ];
        }

        $events = $gateway->fetchTrackingEvents($shipment);
        if (empty($events)) {
            return [
                'shipment' => $shipment->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']),
                'addedEvents' => 0,
                'message' => 'No new tracking events returned by courier.',
            ];
        }

        $added = 0;

        $updated = DB::transaction(function () use ($shipment, $events, $actorId, &$added) {
            $locked = Shipment::with(['order'])->where('id', $shipment->id)->lockForUpdate()->firstOrFail();

            usort($events, fn ($a, $b) => strcmp((string) ($a['occurred_at'] ?? ''), (string) ($b['occurred_at'] ?? '')));

            foreach ($events as $ev) {
                $providerEventId = $ev['provider_event_id'] ?? null;
                $occurredAt = !empty($ev['occurred_at']) ? Carbon::parse($ev['occurred_at']) : now();
                $status = (string) ($ev['status'] ?? $locked->status);
                $description = $ev['description'] ?? null;

                $exists = ShipmentTrackingEvent::where('shipment_id', $locked->id)
                    ->where(function ($q) use ($providerEventId, $status, $occurredAt, $description) {
                        if ($providerEventId) {
                            $q->where('provider_event_id', $providerEventId);
                        } else {
                            $q->where('status', $status)
                                ->where('occurred_at', $occurredAt)
                                ->where('description', $description);
                        }
                    })
                    ->exists();

                if ($exists) {
                    continue;
                }

                $currentRank = self::PROGRESS_RANK[$locked->status] ?? 0;
                $targetRank = self::PROGRESS_RANK[$status] ?? 0;

                if ($targetRank >= $currentRank && $status !== $locked->status) {
                    $this->transitionShipmentStatus(
                        shipment: $locked,
                        targetStatus: $status,
                        location: $ev['location'] ?? null,
                        description: $description,
                        source: 'api_poll',
                        actorId: $actorId,
                        occurredAt: $occurredAt,
                        providerEventId: $providerEventId
                    );
                    $locked->refresh();
                } else {
                    ShipmentTrackingEvent::create([
                        'shipment_id' => $locked->id,
                        'provider_event_id' => $providerEventId,
                        'status' => $status,
                        'location' => $ev['location'] ?? null,
                        'description' => $description,
                        'source' => 'api_poll',
                        'actor_id' => $actorId,
                        'occurred_at' => $occurredAt,
                    ]);
                }

                $added++;
            }

            return $locked->fresh(['items.orderItem', 'trackingEvents', 'order', 'shippingMethod']);
        });

        return [
            'shipment' => $updated,
            'addedEvents' => $added,
            'message' => $added > 0 ? "Synchronized {$added} new tracking event(s)." : 'Tracking is already up to date.',
        ];
    }

    protected function storeLabelFile(Shipment $shipment, string $content, string $format): array
    {
        $ext = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $format) ?: 'svg');
        $path = "shipping-labels/{$shipment->shipment_reference}-" . time() . ".{$ext}";
        Storage::disk('local')->put($path, $content);

        return [
            'label_path' => $path,
            'label_format' => $ext,
            'label_generated_at' => now(),
        ];
    }

    protected function generateUniqueReference(): string
    {
        do {
            $ref = 'SHP-' . strtoupper(Str::random(8));
        } while (Shipment::where('shipment_reference', $ref)->exists());

        return $ref;
    }
}
