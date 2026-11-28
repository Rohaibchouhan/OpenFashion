<?php

namespace App\Services;

use App\Contracts\PaymentGatewayInterface;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\PaymentWebhookEvent;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\PromotionUsage;
use App\Models\Refund;
use App\Notifications\OrderLifecycleNotification;
use App\Services\Payments\PaymentGatewayFactory;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class PaymentService
{
    public function __construct(
        protected PaymentGatewayFactory $gatewayFactory,
        protected InventoryService $inventoryService,
        protected CheckoutService $checkoutService
    ) {}

    /**
     * Initiate a payment attempt (checkout session / intent) for an unpaid order.
     */
    public function initiatePayment(Order $order, array $options = [], ?int $actorId = null): array
    {
        $idempotencyKey = trim((string) ($options['idempotency_key'] ?? ''));
        if ($idempotencyKey !== '') {
            $existingAttempt = Payment::where('idempotency_key', $idempotencyKey)->first();
            if ($existingAttempt) {
                if ((string) $existingAttempt->order_id !== (string) $order->id) {
                    throw new ConflictHttpException('Idempotency key is already associated with a different order.');
                }

                return [
                    'payment' => $existingAttempt,
                    'checkoutUrl' => $existingAttempt->checkout_url,
                    'clientToken' => $existingAttempt->metadata['client_token'] ?? null,
                ];
            }
        }

        $gateway = $this->gatewayFactory->make($options['provider'] ?? null);

        $payment = DB::transaction(function () use ($order, $gateway, $idempotencyKey, $actorId) {
            $lockedOrder = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedOrder->payment_status, ['Paid', 'Refunded', 'Partially Refunded'], true)) {
                throw ValidationException::withMessages([
                    'order' => ['This order has already been paid.'],
                ]);
            }

            if ($lockedOrder->status === 'Refunded') {
                throw ValidationException::withMessages([
                    'order' => ['Refunded orders cannot initiate new payments.'],
                ]);
            }

            // If previous reservation was released (e.g., failed/expired retry), re-reserve inventory atomically
            if ($lockedOrder->reservation_released_at !== null) {
                foreach ($lockedOrder->items as $item) {
                    if ($item->variant_id) {
                        try {
                            $this->inventoryService->reserveStock(
                                variantId: (int) $item->variant_id,
                                quantity: (int) $item->quantity,
                                orderId: $lockedOrder->order_number,
                                userId: $actorId
                            );
                        } catch (Exception $e) {
                            throw ValidationException::withMessages([
                                'stock' => [$e->getMessage()],
                            ]);
                        }
                    }
                }

                $lockedOrder->reservation_released_at = null;
                $lockedOrder->reservation_expires_at = now()->addMinutes(CheckoutService::RESERVATION_TTL_MINUTES);
                $lockedOrder->checkout_status = 'pending_payment';
            }

            $paymentReference = 'PAY-' . strtoupper(Str::random(10));
            while (Payment::where('payment_reference', $paymentReference)->exists()) {
                $paymentReference = 'PAY-' . strtoupper(Str::random(10));
            }

            $payment = Payment::create([
                'order_id' => $lockedOrder->id,
                'payment_reference' => $paymentReference,
                'provider' => $gateway->providerKey(),
                'transaction_id' => 'PEND-' . strtoupper(Str::random(12)),
                'idempotency_key' => $idempotencyKey !== '' ? $idempotencyKey : (string) Str::uuid(),
                'amount' => $lockedOrder->total_amount,
                'currency' => $lockedOrder->currency ?: 'USD',
                'status' => 'pending',
                'payment_method_type' => $lockedOrder->payment_method ?: 'card',
                'expires_at' => now()->addMinutes(30),
            ]);

            if (in_array($lockedOrder->status, ['Pending', 'Failed', 'Cancelled'], true)) {
                $lockedOrder->status = 'Awaiting Payment';
                $lockedOrder->payment_status = 'Pending';
                $timeline = (array) ($lockedOrder->timeline ?? []);
                $timeline[] = [
                    'timestamp' => now()->format('M d, H:i'),
                    'event' => "Payment initiated ({$paymentReference} via {$gateway->providerKey()})",
                ];
                $lockedOrder->timeline = $timeline;
                $lockedOrder->save();

                OrderStatusHistory::create([
                    'order_id' => $lockedOrder->id,
                    'status' => 'Awaiting Payment',
                    'notes' => "Payment session initiated ({$paymentReference})",
                    'created_at' => now(),
                ]);
            }

            return $payment;
        });

        try {
            $gatewayResult = $gateway->createCheckoutOrIntent($order->fresh(), $payment, $options);
            $payment->update([
                'transaction_id' => $gatewayResult['transaction_id'],
                'checkout_url' => $gatewayResult['checkout_url'],
                'expires_at' => $gatewayResult['expires_at'] ?? $payment->expires_at,
                'metadata' => array_merge($gatewayResult['metadata'] ?? [], [
                    'client_token' => $gatewayResult['client_token'] ?? null,
                ]),
            ]);
        } catch (Exception $e) {
            $payment->update([
                'status' => 'failed',
                'failure_reason' => 'Payment gateway initialization failed.',
            ]);
            Log::error('Payment initiation error', [
                'order_number' => $order->order_number,
                'payment_reference' => $payment->payment_reference,
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }

        return [
            'payment' => $payment->fresh(),
            'checkoutUrl' => $payment->checkout_url,
            'clientToken' => $gatewayResult['client_token'] ?? null,
        ];
    }

    /**
     * Verify webhook signature, deduplicate events idempotently, validate amounts, and finalize payment & stock.
     */
    public function handleVerifiedWebhook(string $provider, string $rawPayload, ?string $signatureHeader): array
    {
        $gateway = $this->gatewayFactory->make($provider);
        $event = $gateway->verifyWebhookSignature($rawPayload, $signatureHeader);

        $eventId = trim((string) ($event['event_id'] ?? ''));
        if ($eventId === '') {
            $eventId = 'hash_' . hash('sha256', $rawPayload);
        }

        // Duplicate event idempotency guard
        $existingEvent = PaymentWebhookEvent::where('provider', $gateway->providerKey())
            ->where('event_id', $eventId)
            ->first();

        if ($existingEvent && in_array($existingEvent->status, ['processed', 'ignored'], true)) {
            return [
                'status' => 'duplicate',
                'event_id' => $eventId,
                'message' => 'Webhook event already processed.',
            ];
        }

        $webhookLog = $existingEvent ?: PaymentWebhookEvent::create([
            'provider' => $gateway->providerKey(),
            'event_id' => $eventId,
            'event_type' => $event['event_type'],
            'payment_reference' => $event['payment_reference'],
            'order_id' => $event['order_id'],
            'status' => 'received',
            'payload_hash' => hash('sha256', $rawPayload),
        ]);

        if ($event['event_type'] === 'ignored') {
            $webhookLog->update(['status' => 'ignored', 'processed_at' => now()]);
            return ['status' => 'ignored', 'event_id' => $eventId];
        }

        return DB::transaction(function () use ($gateway, $event, $webhookLog, $eventId) {
            $payment = null;
            if (!empty($event['payment_reference'])) {
                $payment = Payment::where('payment_reference', $event['payment_reference'])->lockForUpdate()->first();
            }
            if (!$payment && !empty($event['transaction_id'])) {
                $payment = Payment::where('transaction_id', $event['transaction_id'])->lockForUpdate()->first();
            }

            $orderId = $payment?->order_id ?? $event['order_id'];
            $order = $orderId
                ? Order::with('items')->where('id', $orderId)->orWhere('order_number', $orderId)->lockForUpdate()->first()
                : null;

            if (!$order) {
                $webhookLog->update([
                    'status' => 'failed',
                    'error_message' => 'Matching order not found for webhook event.',
                    'processed_at' => now(),
                ]);
                return ['status' => 'ignored', 'message' => 'Order not found'];
            }

            $outcomeStatus = match ($event['event_type']) {
                'payment.succeeded' => 'successful',
                'payment.failed' => 'failed',
                'payment.cancelled' => 'cancelled',
                'payment.expired' => 'expired',
                default => 'ignored',
            };

            $result = $this->applyVerifiedOutcome(
                order: $order,
                payment: $payment,
                providerKey: $gateway->providerKey(),
                outcomeStatus: $outcomeStatus,
                eventData: $event,
                eventId: $eventId
            );

            $webhookLog->update([
                'order_id' => $order->id,
                'payment_reference' => $result['payment']?->payment_reference ?? $event['payment_reference'],
                'status' => $result['webhook_status'],
                'error_message' => $result['error'] ?? null,
                'processed_at' => now(),
            ]);

            return $result;
        });
    }

    /**
     * Reconcile a pending payment directly against the provider API.
     */
    public function reconcilePayment(Payment $payment): Payment
    {
        if (in_array($payment->status, ['successful', 'refunded'], true)) {
            return $payment;
        }

        $gateway = $this->gatewayFactory->make($payment->provider);
        $statusPayload = $gateway->retrievePaymentStatus($payment);

        if ($statusPayload['status'] === 'pending') {
            return $payment;
        }

        return DB::transaction(function () use ($payment, $gateway, $statusPayload) {
            $lockedPayment = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            $lockedOrder = Order::with('items')->where('id', $lockedPayment->order_id)->lockForUpdate()->firstOrFail();

            $result = $this->applyVerifiedOutcome(
                order: $lockedOrder,
                payment: $lockedPayment,
                providerKey: $gateway->providerKey(),
                outcomeStatus: $statusPayload['status'],
                eventData: $statusPayload,
                eventId: $statusPayload['provider_event_id'] ?? ('rec_' . $lockedPayment->payment_reference)
            );

            return ($result['payment'] ?? $lockedPayment)->fresh();
        });
    }

    /**
     * Legacy compatibility shim (routes /api/payments/webhook/{provider}).
     */
    public function handleWebhook(string $provider, array $payload, ?string $signature = null): array
    {
        return $this->handleVerifiedWebhook($provider, json_encode($payload) ?: '{}', $signature);
    }

    /**
     * Core atomic state machine applying a verified provider payment outcome to Payment, Order, Coupons, and Inventory.
     */
    protected function applyVerifiedOutcome(
        Order $order,
        ?Payment $payment,
        string $providerKey,
        string $outcomeStatus,
        array $eventData,
        string $eventId
    ): array {
        if ($outcomeStatus === 'successful') {
            // Validate amount & currency against the Order
            $expectedCents = (int) round((float) $order->total_amount * 100);
            $reportedAmount = $eventData['amount'] ?? null;
            if ($reportedAmount !== null) {
                $reportedCents = (int) round((float) $reportedAmount * 100);
                if (abs($reportedCents - $expectedCents) > 1) {
                    if ($payment) {
                        $payment->update([
                            'status' => 'failed',
                            'failure_reason' => 'Verified payment amount did not match order total.',
                        ]);
                    }
                    Log::warning('Payment amount mismatch rejected', [
                        'order_number' => $order->order_number,
                        'expected_cents' => $expectedCents,
                        'reported_cents' => $reportedCents,
                    ]);
                    return [
                        'status' => 'mismatch',
                        'webhook_status' => 'failed',
                        'payment' => $payment,
                        'error' => 'Payment amount mismatch.',
                    ];
                }
            }

            $reportedCurrency = strtoupper((string) ($eventData['currency'] ?? $order->currency));
            if ($reportedCurrency !== strtoupper((string) $order->currency)) {
                if ($payment) {
                    $payment->update([
                        'status' => 'failed',
                        'failure_reason' => "Currency mismatch ({$reportedCurrency}).",
                    ]);
                }
                return [
                    'status' => 'mismatch',
                    'webhook_status' => 'failed',
                    'payment' => $payment,
                    'error' => 'Payment currency mismatch.',
                ];
            }

            // Double-payment / duplicate confirmation protection
            if ($order->payment_status === 'Paid' || ($payment && $payment->status === 'successful')) {
                return [
                    'status' => 'duplicate',
                    'webhook_status' => 'processed',
                    'order_id' => $order->id,
                    'payment' => $payment,
                ];
            }

            if (!$payment) {
                $payment = Payment::create([
                    'order_id' => $order->id,
                    'payment_reference' => 'PAY-' . strtoupper(Str::random(10)),
                    'provider' => $providerKey,
                    'transaction_id' => (string) ($eventData['transaction_id'] ?: ('TXN-' . Str::random(12))),
                    'amount' => $order->total_amount,
                    'currency' => $order->currency,
                    'status' => 'pending',
                ]);
            }

            $payment->update([
                'status' => 'successful',
                'provider_event_id' => $eventId,
                'transaction_id' => $eventData['transaction_id'] ?: $payment->transaction_id,
                'payment_method_type' => $eventData['payment_method_type'] ?? $payment->payment_method_type,
                'card_last4' => $eventData['card_last4'] ?? $payment->card_last4,
                'card_brand' => $eventData['card_brand'] ?? $payment->card_brand,
                'verified_at' => now(),
                'failure_reason' => null,
            ]);

            // Cancel any older unresolved pending payment attempts on this order
            Payment::where('order_id', $order->id)
                ->where('id', '!=', $payment->id)
                ->where('status', 'pending')
                ->update(['status' => 'cancelled', 'failure_reason' => 'Superseded by verified payment']);

            // Finalize stock: fulfill active reservation OR deduct if reservation had expired before late webhook
            if ($order->reservation_released_at === null) {
                foreach ($order->items as $item) {
                    if ($item->variant_id) {
                        $variant = ProductVariant::where('id', $item->variant_id)->lockForUpdate()->first();
                        if ($variant && (int) $variant->reserved_stock >= (int) $item->quantity) {
                            $this->inventoryService->fulfillReservation(
                                variantId: (int) $item->variant_id,
                                quantity: (int) $item->quantity,
                                orderId: $order->order_number,
                                userId: $order->user_id
                            );
                        } else {
                            $this->inventoryService->deductStockForOrder([
                                [
                                    'variant_id' => $item->variant_id,
                                    'sku' => $item->sku,
                                    'quantity' => $item->quantity,
                                ],
                            ], $order->order_number, $order->user_id);
                        }
                    }
                }
                $order->reservation_released_at = now();
            } else {
                $itemsToDeduct = $order->items->filter(fn ($it) => (bool) $it->variant_id)->map(fn ($it) => [
                    'variant_id' => $it->variant_id,
                    'sku' => $it->sku,
                    'quantity' => $it->quantity,
                ])->values()->all();

                if (!empty($itemsToDeduct)) {
                    $this->inventoryService->deductStockForOrder($itemsToDeduct, $order->order_number, $order->user_id);
                }
            }

            // Finalize coupon redemption only once payment is verified
            if ($order->promo_code && !PromotionUsage::where('order_id', $order->id)->exists()) {
                $promo = Promotion::where('code', $order->promo_code)->lockForUpdate()->first();
                if ($promo) {
                    $promo->increment('times_used');
                    PromotionUsage::create([
                        'promotion_id' => $promo->id,
                        'user_id' => $order->user_id,
                        'order_id' => $order->id,
                        'discount_applied' => $order->discount_amount,
                    ]);
                }
            }

            if ($order->user && $order->user->profile) {
                $order->user->profile->increment('orders_count');
                $order->user->profile->increment('total_spent', (float) $order->total_amount);
            }

            $timeline = (array) ($order->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Payment verified ({$payment->payment_reference}) & order confirmed",
            ];

            $order->payment_status = 'Paid';
            $order->checkout_status = 'confirmed';
            $order->status = 'Confirmed';
            $order->paid_at = now();
            $order->confirmed_at = $order->confirmed_at ?: now();
            $order->timeline = $timeline;
            $order->save();

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Confirmed',
                'notes' => "Verified payment received ({$payment->payment_reference})",
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $order,
                'payment.successful',
                "Payment Received for {$order->order_number}",
                "Payment of {$order->currency} {$order->total_amount} succeeded and order {$order->order_number} is now Confirmed.",
                ['payment_reference' => $payment->payment_reference]
            );

            return [
                'status' => 'success',
                'webhook_status' => 'processed',
                'order_id' => $order->id,
                'state' => 'paid',
                'payment' => $payment,
            ];
        }

        // Handle payment failure / cancellation / expiration
        if ($payment && $payment->status === 'pending') {
            $payment->update([
                'status' => $outcomeStatus,
                'provider_event_id' => $eventId,
                'failure_reason' => $eventData['failure_reason'] ?? "Payment {$outcomeStatus} by provider.",
            ]);
        }

        // Out-of-order protection: NEVER downgrade an order that was already verified Paid!
        if ($order->payment_status === 'Paid') {
            return [
                'status' => 'ignored_out_of_order',
                'webhook_status' => 'ignored',
                'order_id' => $order->id,
                'payment' => $payment,
            ];
        }

        $targetOrderStatus = match ($outcomeStatus) {
            'cancelled', 'expired' => 'Cancelled',
            default => 'Failed',
        };

        $targetPaymentStatus = match ($outcomeStatus) {
            'cancelled', 'expired' => 'Cancelled',
            default => 'Failed',
        };

        // Release active reservation cleanly
        if ($order->reservation_released_at === null) {
            $this->checkoutService->releaseOrderReservation(
                $order,
                $outcomeStatus === 'expired' ? 'expired' : 'cancelled',
                "Payment {$outcomeStatus}: reservation released",
                $order->user_id
            );
            $order->refresh();
        }

        $order->update([
            'payment_status' => $targetPaymentStatus,
            'status' => $targetOrderStatus,
        ]);

        OrderStatusHistory::create([
            'order_id' => $order->id,
            'status' => $targetOrderStatus,
            'notes' => "Payment {$outcomeStatus}: " . ($eventData['failure_reason'] ?? 'Gateway notification'),
            'created_at' => now(),
        ]);

        OrderLifecycleNotification::dispatchForOrder(
            $order,
            'payment.failed',
            "Payment {$targetPaymentStatus} for {$order->order_number}",
            "Your payment attempt for order {$order->order_number} was {$outcomeStatus}. You may retry payment anytime.",
            ['payment_reference' => $payment?->payment_reference]
        );

        return [
            'status' => $outcomeStatus,
            'webhook_status' => 'processed',
            'order_id' => $order->id,
            'payment' => $payment,
        ];
    }

    /**
     * Issue a full or partial refund through the payment provider API without auto-restocking unreturned goods.
     */
    public function issueRefund(
        Order $order,
        float $amount,
        string $reason,
        int $adminUserId,
        ?string $idempotencyKey = null,
        ?int $paymentId = null
    ): Refund {
        if ($idempotencyKey) {
            $existingRefund = Refund::where('idempotency_key', $idempotencyKey)->first();
            if ($existingRefund) {
                throw new ConflictHttpException("Duplicate refund request detected ({$existingRefund->refund_reference}).");
            }
        }

        $amountCents = (int) round($amount * 100);
        if ($amountCents <= 0) {
            throw ValidationException::withMessages([
                'amount' => ['Refund amount must be greater than zero.'],
            ]);
        }

        [$lockedOrder, $payment, $refund] = DB::transaction(function () use ($order, $amountCents, $amount, $reason, $adminUserId, $idempotencyKey, $paymentId) {
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (!in_array($lockedOrder->payment_status, ['Paid', 'Partially Refunded'], true)) {
                throw ValidationException::withMessages([
                    'order' => ['Refunds can only be initiated for paid or partially refunded orders.'],
                ]);
            }

            $totalCents = (int) round((float) $lockedOrder->total_amount * 100);
            $refundedCents = (int) round((float) $lockedOrder->refunded_amount * 100);
            $pendingRefundCents = (int) round((float) Refund::where('order_id', $lockedOrder->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->sum('amount') * 100);
            $remainingCents = max(0, $totalCents - $refundedCents - $pendingRefundCents);

            if ($amountCents > $remainingCents) {
                $remainingFormatted = number_format($remainingCents / 100, 2);
                throw ValidationException::withMessages([
                    'amount' => ["Refund amount exceeds the remaining refundable balance (\${$remainingFormatted})."],
                ]);
            }

            $paymentQuery = Payment::where('order_id', $lockedOrder->id)
                ->whereIn('status', ['successful', 'refunded'])
                ->lockForUpdate();

            if ($paymentId !== null) {
                $paymentQuery->where('id', $paymentId);
            }

            $payment = $paymentQuery->latest()->first();
            if (!$payment) {
                throw ValidationException::withMessages([
                    'payment' => ['No verified successful payment record exists for this order.'],
                ]);
            }

            $refundRef = 'REF-' . strtoupper(Str::random(10));
            $refund = Refund::create([
                'payment_id' => $payment->id,
                'provider' => $payment->provider,
                'order_id' => $lockedOrder->id,
                'refund_reference' => $refundRef,
                'idempotency_key' => $idempotencyKey ?: (string) Str::uuid(),
                'amount' => round($amountCents / 100, 2),
                'currency' => $lockedOrder->currency ?: 'USD',
                'status' => 'pending',
                'reason' => $reason,
                'processed_by' => $adminUserId,
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $lockedOrder,
                'refund.initiated',
                "Refund Initiated for {$lockedOrder->order_number}",
                "A refund of {$refund->currency} {$refund->amount} ({$refundRef}) has been initiated."
            );

            return [$lockedOrder, $payment, $refund];
        });

        $gateway = $this->gatewayFactory->make($payment->provider);
        $gatewayResult = $gateway->refundPayment(
            $payment,
            (float) $refund->amount,
            $reason,
            (string) $refund->idempotency_key
        );

        $failedReason = null;

        $resultRefund = DB::transaction(function () use ($lockedOrder, $payment, $refund, $gatewayResult, $amountCents, &$failedReason) {
            $orderRow = Order::where('id', $lockedOrder->id)->lockForUpdate()->firstOrFail();
            $paymentRow = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            $refundRow = Refund::where('id', $refund->id)->lockForUpdate()->firstOrFail();

            if ($gatewayResult['status'] !== 'processed') {
                $failMsg = $gatewayResult['failure_reason'] ?? 'Provider rejected refund request.';
                $refundRow->update([
                    'status' => 'failed',
                    'failure_reason' => $failMsg,
                    'metadata' => $gatewayResult['metadata'] ?? [],
                ]);

                OrderLifecycleNotification::dispatchForOrder(
                    $orderRow,
                    'refund.failed',
                    "Refund Failed for {$orderRow->order_number}",
                    "Refund {$refundRow->refund_reference} failed: {$failMsg}."
                );

                $failedReason = $failMsg;
                return $refundRow;
            }

            $refundRow->update([
                'status' => 'processed',
                'transaction_reference' => $gatewayResult['transaction_reference'],
                'processed_at' => now(),
                'metadata' => $gatewayResult['metadata'] ?? [],
            ]);

            $totalCents = (int) round((float) $orderRow->total_amount * 100);
            $newRefundedCents = (int) round((float) $orderRow->refunded_amount * 100) + $amountCents;
            $isFullRefund = $newRefundedCents >= $totalCents;

            $newOrderStatus = $isFullRefund ? 'Refunded' : 'Partially Refunded';
            $newPayStatus = $isFullRefund ? 'Refunded' : 'Partially Refunded';

            $timeline = (array) ($orderRow->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Verified {$newOrderStatus} (\${$refundRow->amount}) processed via {$paymentRow->provider}",
            ];

            $orderRow->update([
                'refunded_amount' => round($newRefundedCents / 100, 2),
                'payment_status' => $newPayStatus,
                'status' => $newOrderStatus,
                'timeline' => $timeline,
            ]);

            if ($isFullRefund) {
                $paymentRow->update(['status' => 'refunded']);
            }

            OrderStatusHistory::create([
                'order_id' => $orderRow->id,
                'status' => $newOrderStatus,
                'notes' => "Refund {$refundRow->refund_reference} processed (\${$refundRow->amount}): {$refundRow->reason}",
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $orderRow,
                'refund.processed',
                "Refund Processed for {$orderRow->order_number}",
                "Refund {$refundRow->refund_reference} of {$refundRow->currency} {$refundRow->amount} has been completed."
            );

            return $refundRow->fresh(['payment', 'processor']);
        });

        if ($failedReason !== null) {
            throw ValidationException::withMessages([
                'refund' => [$failedReason],
            ]);
        }

        return $resultRefund;
    }
}
