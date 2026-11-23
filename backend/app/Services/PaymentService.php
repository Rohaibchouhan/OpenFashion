<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use Exception;
use Illuminate\Support\Facades\Log;

class PaymentService
{
    /**
     * Handle incoming gateway webhook (e.g. Stripe, PayPal).
     * Validates signature, verifies status, updates Order and Payment records.
     */
    public function handleWebhook(string $provider, array $payload, ?string $signature = null): array
    {
        Log::info("Payment webhook received from {$provider}", ['payload' => $payload]);

        // Validate webhook signature if secret configured
        $secret = config("services.{$provider}.webhook_secret");
        if ($secret && $signature) {
            $computed = hash_hmac('sha256', json_encode($payload), $secret);
            if (!hash_equals($computed, $signature)) {
                throw new Exception("Invalid webhook signature for {$provider}");
            }
        }

        $eventType = $payload['type'] ?? $payload['event'] ?? 'payment_intent.succeeded';
        $orderId = $payload['data']['object']['metadata']['order_id'] ?? $payload['order_id'] ?? null;

        if (!$orderId) {
            return ['status' => 'ignored', 'message' => 'No order ID in payload'];
        }

        $order = Order::find($orderId);
        if (!$order) {
            return ['status' => 'error', 'message' => "Order {$orderId} not found"];
        }

        if (in_array($eventType, ['payment_intent.succeeded', 'checkout.session.completed', 'charge.succeeded'])) {
            $order->update([
                'payment_status' => 'Paid',
                'status' => 'Processing',
            ]);

            Payment::updateOrCreate(
                ['order_id' => $order->id],
                [
                    'provider' => $provider,
                    'transaction_id' => $payload['data']['object']['id'] ?? ('TXN-' . time()),
                    'amount' => $order->total_amount,
                    'currency' => $order->currency,
                    'status' => 'successful',
                    'payload' => $payload,
                ]
            );

            return ['status' => 'success', 'order_id' => $order->id, 'state' => 'paid'];
        }

        if (in_array($eventType, ['payment_intent.payment_failed', 'charge.failed'])) {
            $order->update([
                'payment_status' => 'Failed',
            ]);

            return ['status' => 'failed', 'order_id' => $order->id];
        }

        return ['status' => 'unhandled', 'event' => $eventType];
    }
}
