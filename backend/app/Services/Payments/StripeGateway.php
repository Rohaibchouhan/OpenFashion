<?php

namespace App\Services\Payments;

use App\Contracts\PaymentGatewayInterface;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class StripeGateway implements PaymentGatewayInterface
{
    protected string $baseUrl = 'https://api.stripe.com/v1';

    public function providerKey(): string
    {
        return 'stripe';
    }

    protected function secret(): string
    {
        $secret = (string) config('services.stripe.secret', '');
        if ($secret === '') {
            throw new RuntimeException('Stripe secret API key (STRIPE_SECRET) is not configured.');
        }

        return $secret;
    }

    public function createCheckoutOrIntent(Order $order, Payment $payment, array $options = []): array
    {
        $callbackBase = rtrim((string) config('services.payments.frontend_callback_url', 'http://localhost:3000/checkout/payment-callback'), '/');
        $successUrl = $options['success_url'] ?? "{$callbackBase}?payment_reference={$payment->payment_reference}&order_number={$order->order_number}&state=return";
        $cancelUrl = $options['cancel_url'] ?? "{$callbackBase}?payment_reference={$payment->payment_reference}&order_number={$order->order_number}&state=cancelled";

        $amountCents = (int) round((float) $payment->amount * 100);
        $currency = strtolower((string) $payment->currency);

        $response = Http::asForm()
            ->withToken($this->secret())
            ->withHeaders(['Idempotency-Key' => $payment->idempotency_key ?: $payment->payment_reference])
            ->post("{$this->baseUrl}/checkout/sessions", [
                'mode' => 'payment',
                'success_url' => $successUrl,
                'cancel_url' => $cancelUrl,
                'client_reference_id' => $order->order_number,
                'customer_email' => $order->customer_email,
                'line_items[0][quantity]' => 1,
                'line_items[0][price_data][currency]' => $currency,
                'line_items[0][price_data][unit_amount]' => $amountCents,
                'line_items[0][price_data][product_data][name]' => "VELORA Order {$order->order_number}",
                'metadata[order_id]' => $order->id,
                'metadata[order_number]' => $order->order_number,
                'metadata[payment_reference]' => $payment->payment_reference,
                'payment_intent_data[metadata][order_id]' => $order->id,
                'payment_intent_data[metadata][order_number]' => $order->order_number,
                'payment_intent_data[metadata][payment_reference]' => $payment->payment_reference,
            ]);

        if (!$response->successful()) {
            $errMsg = $response->json('error.message') ?? 'Unable to initialize Stripe Checkout session.';
            throw new RuntimeException($errMsg);
        }

        $data = $response->json();

        return [
            'transaction_id' => (string) ($data['payment_intent'] ?? $data['id'] ?? ('cs_' . $payment->payment_reference)),
            'checkout_url' => $data['url'] ?? null,
            'expires_at' => isset($data['expires_at']) ? now()->setTimestamp((int) $data['expires_at'])->toIso8601String() : now()->addMinutes(30)->toIso8601String(),
            'client_token' => null,
            'metadata' => [
                'stripe_session_id' => $data['id'] ?? null,
                'payment_intent' => $data['payment_intent'] ?? null,
            ],
        ];
    }

    public function retrievePaymentStatus(Payment $payment): array
    {
        $sessionId = $payment->metadata['stripe_session_id'] ?? null;
        $endpoint = $sessionId
            ? "{$this->baseUrl}/checkout/sessions/{$sessionId}"
            : "{$this->baseUrl}/payment_intents/{$payment->transaction_id}";

        $response = Http::withToken($this->secret())->get($endpoint);
        if (!$response->successful()) {
            throw new RuntimeException($response->json('error.message') ?? 'Unable to reconcile Stripe payment status.');
        }

        $data = $response->json();
        $rawStatus = $sessionId ? ($data['payment_status'] ?? $data['status'] ?? 'open') : ($data['status'] ?? 'requires_payment_method');

        $mappedStatus = match ($rawStatus) {
            'paid', 'succeeded' => 'successful',
            'expired' => 'expired',
            'canceled', 'cancelled' => 'cancelled',
            'requires_payment_method', 'failed' => 'failed',
            default => 'pending',
        };

        $amountTotal = $sessionId ? ($data['amount_total'] ?? null) : ($data['amount_received'] ?? $data['amount'] ?? null);

        return [
            'status' => $mappedStatus,
            'transaction_id' => (string) ($data['payment_intent'] ?? $data['id'] ?? $payment->transaction_id),
            'amount' => $amountTotal !== null ? round(((int) $amountTotal) / 100, 2) : (float) $payment->amount,
            'currency' => strtoupper((string) ($data['currency'] ?? $payment->currency)),
            'payment_method_type' => $data['payment_method_types'][0] ?? $payment->payment_method_type ?? 'card',
            'card_last4' => $payment->card_last4,
            'card_brand' => $payment->card_brand,
            'failure_reason' => $data['last_payment_error']['message'] ?? null,
            'provider_event_id' => 'reconcile_' . ($data['id'] ?? $payment->transaction_id),
        ];
    }

    public function refundPayment(Payment $payment, float $amount, string $reason, string $idempotencyKey): array
    {
        $amountCents = (int) round($amount * 100);
        $paymentIntentId = $payment->metadata['payment_intent'] ?? $payment->transaction_id;

        $response = Http::asForm()
            ->withToken($this->secret())
            ->withHeaders(['Idempotency-Key' => $idempotencyKey])
            ->post("{$this->baseUrl}/refunds", [
                'payment_intent' => $paymentIntentId,
                'amount' => $amountCents,
                'reason' => in_array($reason, ['duplicate', 'fraudulent', 'requested_by_customer'], true)
                    ? $reason
                    : 'requested_by_customer',
                'metadata[order_id]' => $payment->order_id,
                'metadata[payment_reference]' => $payment->payment_reference,
                'metadata[admin_reason]' => $reason,
            ]);

        if (!$response->successful()) {
            return [
                'status' => 'failed',
                'transaction_reference' => null,
                'failure_reason' => $response->json('error.message') ?? 'Stripe refund request failed.',
                'metadata' => ['http_status' => $response->status()],
            ];
        }

        $data = $response->json();
        $stripeStatus = (string) ($data['status'] ?? 'succeeded');
        if ($stripeStatus === 'failed' || $stripeStatus === 'canceled') {
            return [
                'status' => 'failed',
                'transaction_reference' => $data['id'] ?? null,
                'failure_reason' => $data['failure_reason'] ?? 'Stripe declined refund request.',
                'metadata' => ['stripe_refund_status' => $stripeStatus],
            ];
        }

        return [
            'status' => 'processed',
            'transaction_reference' => (string) ($data['id'] ?? ('re_' . $idempotencyKey)),
            'failure_reason' => null,
            'metadata' => ['stripe_refund_status' => $stripeStatus],
        ];
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array
    {
        $webhookSecret = (string) config('services.stripe.webhook_secret', '');
        if ($webhookSecret === '') {
            throw new RuntimeException('Stripe webhook secret (STRIPE_WEBHOOK_SECRET) is not configured.');
        }

        if (!$signatureHeader) {
            throw new RuntimeException('Missing Stripe-Signature header.');
        }

        $parts = [];
        foreach (explode(',', $signatureHeader) as $segment) {
            if (str_contains($segment, '=')) {
                [$k, $v] = explode('=', trim($segment), 2);
                $parts[$k][] = $v;
            }
        }

        $timestamp = $parts['t'][0] ?? null;
        $signatures = $parts['v1'] ?? [];

        if (!$timestamp || empty($signatures) || !ctype_digit((string) $timestamp)) {
            throw new RuntimeException('Malformed Stripe-Signature header.');
        }

        $tolerance = (int) config('services.stripe.webhook_tolerance', 300);
        if (abs(time() - (int) $timestamp) > $tolerance) {
            throw new RuntimeException('Stripe webhook timestamp outside allowed tolerance window.');
        }

        $signedPayload = "{$timestamp}.{$rawPayload}";
        $expected = hash_hmac('sha256', $signedPayload, $webhookSecret);

        $valid = false;
        foreach ($signatures as $sig) {
            if (hash_equals($expected, $sig)) {
                $valid = true;
                break;
            }
        }

        if (!$valid) {
            throw new RuntimeException('Invalid Stripe webhook signature.');
        }

        $payload = json_decode($rawPayload, true);
        if (!is_array($payload)) {
            throw new RuntimeException('Invalid JSON webhook payload.');
        }

        $rawType = (string) ($payload['type'] ?? '');
        $obj = (array) ($payload['data']['object'] ?? []);
        $metadata = (array) ($obj['metadata'] ?? []);

        $normalizedType = match ($rawType) {
            'checkout.session.completed', 'payment_intent.succeeded', 'charge.succeeded' => 'payment.succeeded',
            'payment_intent.payment_failed', 'checkout.session.async_payment_failed', 'charge.failed' => 'payment.failed',
            'payment_intent.canceled' => 'payment.cancelled',
            'checkout.session.expired' => 'payment.expired',
            default => 'ignored',
        };

        $amountCents = $obj['amount_total'] ?? $obj['amount_received'] ?? $obj['amount'] ?? null;

        return [
            'event_id' => (string) ($payload['id'] ?? ''),
            'event_type' => $normalizedType,
            'payment_reference' => $metadata['payment_reference'] ?? null,
            'transaction_id' => (string) ($obj['payment_intent'] ?? $obj['id'] ?? ''),
            'order_id' => $metadata['order_id'] ?? ($obj['client_reference_id'] ?? null),
            'amount' => $amountCents !== null ? round(((int) $amountCents) / 100, 2) : null,
            'currency' => isset($obj['currency']) ? strtoupper((string) $obj['currency']) : null,
            'payment_method_type' => $obj['payment_method_types'][0] ?? 'card',
            'card_last4' => $obj['charges']['data'][0]['payment_method_details']['card']['last4'] ?? null,
            'card_brand' => $obj['charges']['data'][0]['payment_method_details']['card']['brand'] ?? null,
            'failure_reason' => $obj['last_payment_error']['message'] ?? null,
        ];
    }
}
