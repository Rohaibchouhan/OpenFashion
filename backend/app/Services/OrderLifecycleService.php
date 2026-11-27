<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderLifecycleService
{
    public const STATUSES = [
        'Pending',
        'Awaiting Payment',
        'Processing',
        'Confirmed',
        'Shipped',
        'Delivered',
        'Cancelled',
        'Failed',
        'Refunded',
        'Partially Refunded',
    ];

    public const ALLOWED_TRANSITIONS = [
        'Pending' => ['Awaiting Payment', 'Confirmed', 'Processing', 'Cancelled', 'Failed'],
        'Awaiting Payment' => ['Confirmed', 'Processing', 'Cancelled', 'Failed'],
        'Confirmed' => ['Processing', 'Shipped', 'Cancelled', 'Partially Refunded', 'Refunded'],
        'Processing' => ['Confirmed', 'Shipped', 'Cancelled', 'Partially Refunded', 'Refunded'],
        'Shipped' => ['Delivered', 'Partially Refunded', 'Refunded'],
        'Delivered' => ['Partially Refunded', 'Refunded'],
        'Partially Refunded' => ['Partially Refunded', 'Refunded'],
        'Failed' => ['Awaiting Payment', 'Cancelled'],
        'Cancelled' => [],
        'Refunded' => [],
    ];

    public const PAID_ONLY_STATUSES = [
        'Confirmed',
        'Processing',
        'Shipped',
        'Delivered',
        'Partially Refunded',
        'Refunded',
    ];

    public function __construct(
        protected InventoryService $inventoryService,
        protected CheckoutService $checkoutService
    ) {}

    /**
     * Verify guest order lookup ownership via hashed lookup token (and optional matching email).
     */
    public function verifyGuestToken(Order $order, ?string $guestToken, ?string $email = null): bool
    {
        if (!$guestToken || !$order->guest_lookup_token_hash) {
            return false;
        }

        if (!hash_equals($order->guest_lookup_token_hash, hash('sha256', trim($guestToken)))) {
            return false;
        }

        if ($email !== null && trim($email) !== '') {
            return strtolower(trim($email)) === strtolower((string) $order->customer_email);
        }

        return true;
    }

    /**
     * Transition an order through validated business states inside a transaction.
     */
    public function transitionStatus(
        Order $order,
        string $targetStatus,
        ?string $notes = null,
        ?string $trackingNumber = null,
        ?int $actorId = null
    ): Order {
        if (!in_array($targetStatus, self::STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => ["Invalid order status '{$targetStatus}'."],
            ]);
        }

        return DB::transaction(function () use ($order, $targetStatus, $notes, $trackingNumber, $actorId) {
            $locked = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === $targetStatus) {
                return $locked;
            }

            $allowed = self::ALLOWED_TRANSITIONS[$locked->status] ?? [];
            if (!in_array($targetStatus, $allowed, true)) {
                throw ValidationException::withMessages([
                    'status' => ["Order cannot transition from '{$locked->status}' to '{$targetStatus}'."],
                ]);
            }

            if (in_array($targetStatus, self::PAID_ONLY_STATUSES, true) && !in_array($locked->payment_status, ['Paid', 'Partially Refunded', 'Refunded'], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot mark order as '{$targetStatus}' before payment is verified."],
                ]);
            }

            if ($targetStatus === 'Cancelled') {
                return $this->cancelOrder($locked, $notes ?: 'Order cancelled', $actorId);
            }

            $locked->status = $targetStatus;
            if ($trackingNumber) {
                $locked->tracking_number = $trackingNumber;
            }

            if ($targetStatus === 'Confirmed' && !$locked->confirmed_at) {
                $locked->confirmed_at = now();
            } elseif ($targetStatus === 'Shipped' && !$locked->shipped_at) {
                $locked->shipped_at = now();
            } elseif ($targetStatus === 'Delivered' && !$locked->delivered_at) {
                $locked->delivered_at = now();
            }

            $timeline = (array) ($locked->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Order status changed to {$targetStatus}" . ($notes ? ": {$notes}" : ''),
            ];
            $locked->timeline = $timeline;
            $locked->save();

            OrderStatusHistory::create([
                'order_id' => $locked->id,
                'status' => $targetStatus,
                'notes' => $notes ?: "Order status transitioned to {$targetStatus}",
                'created_at' => now(),
            ]);

            $eventKey = match ($targetStatus) {
                'Confirmed' => 'order.confirmed',
                'Shipped' => 'order.shipped',
                'Delivered' => 'order.delivered',
                default => 'order.updated',
            };

            OrderLifecycleNotification::dispatchForOrder(
                $locked,
                $eventKey,
                "Order {$locked->order_number} {$targetStatus}",
                "Your order {$locked->order_number} is now {$targetStatus}."
            );

            return $locked->fresh(['items', 'addresses', 'statusHistory', 'payments', 'refunds']);
        });
    }

    /**
     * Cancel an eligible order and handle reservation release or stock restoration accurately.
     */
    public function cancelOrder(Order $order, string $reason = 'Order cancelled', ?int $actorId = null): Order
    {
        return DB::transaction(function () use ($order, $reason, $actorId) {
            $locked = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, ['Shipped', 'Delivered', 'Cancelled', 'Refunded'], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Order {$locked->order_number} cannot be cancelled in status '{$locked->status}'."],
                ]);
            }

            // Case 1: Unpaid pending/awaiting/failed order -> release active inventory reservation
            if ($locked->payment_status !== 'Paid') {
                $released = $this->checkoutService->releaseOrderReservation($locked, 'cancelled', $reason, $actorId);
                $released->update(['cancelled_at' => now()]);

                OrderLifecycleNotification::dispatchForOrder(
                    $released,
                    'order.cancelled',
                    "Order {$released->order_number} Cancelled",
                    "Order {$released->order_number} has been cancelled ({$reason})."
                );

                return $released->fresh(['items', 'addresses', 'statusHistory', 'payments', 'refunds']);
            }

            // Case 2: Paid but unshipped order -> restock deducted warehouse inventory
            foreach ($locked->items as $item) {
                if ($item->variant_id) {
                    $this->inventoryService->restockVariant(
                        variantId: (int) $item->variant_id,
                        quantity: (int) $item->quantity,
                        reason: "Order {$locked->order_number} cancellation: {$reason}",
                        referenceId: $locked->order_number,
                        userId: $actorId
                    );
                }
            }

            $timeline = (array) ($locked->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Order cancelled ({$reason}); inventory restored",
            ];

            $locked->update([
                'status' => 'Cancelled',
                'checkout_status' => 'cancelled',
                'cancelled_at' => now(),
                'timeline' => $timeline,
            ]);

            OrderStatusHistory::create([
                'order_id' => $locked->id,
                'status' => 'Cancelled',
                'notes' => $reason,
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $locked,
                'order.cancelled',
                "Order {$locked->order_number} Cancelled",
                "Paid order {$locked->order_number} has been cancelled ({$reason})."
            );

            return $locked->fresh(['items', 'addresses', 'statusHistory', 'payments', 'refunds']);
        });
    }

    public function addInternalNote(Order $order, string $note, User $admin): Order
    {
        $notes = (array) ($order->internal_notes ?? []);
        array_unshift($notes, [
            'id' => uniqid('note_'),
            'note' => trim($note),
            'authorId' => $admin->id,
            'authorName' => $admin->name,
            'createdAt' => now()->toIso8601String(),
        ]);

        $order->update(['internal_notes' => $notes]);

        return $order->fresh(['items', 'addresses', 'statusHistory', 'payments', 'refunds']);
    }
}
