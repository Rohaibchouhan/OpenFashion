<?php

namespace App\Services\Payments;

use App\Contracts\PaymentGatewayInterface;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Local/Test Sandbox Gateway implementing the full hosted-redirect + signed-webhook
 * lifecycle when Stripe production keys are not configured. Disabled in production.
 */
class SandboxGateway implements PaymentGatewayInterface
{
    public function providerKey(): string
    {
        return 'sandbox';
    }

    protected function assertNonProduction(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Sandbox payment driver is disabled in production environments.');
        }
    }

    public function createCheckoutOrIntent(Order $order, Payment $payment, array $options = []): array
    {
        $this->assertNonProduction();

        $callbackBase = rtrim((string) config('services.payments.frontend_callback_url', 'http://localhost:3000/checkout/payment-callback'), '/');
        $transactionId = 'sbx_' . Str::lower(Str::random(18));

        return [
            'transaction_id' => $transactionId,
            'checkout_url' => "{$callbackBase}?payment_reference={$payment->payment_reference}&order_number={$order->order_number}&provider=sandbox",
            'expires_at' => now()->addMinutes(30)->toIso8601String(),
            'client_token' => 'sbx_tok_' . Str::random(24),
            'metadata' => [
                'sandbox_mode' => true,
            ],
        ];
    }

    public function retrievePaymentStatus(Payment $payment): array
    {
        $this->assertNonProduction();

        return [
            'status' => $payment->status,
            'transaction_id' => $payment->transaction_id,
            'amount' => (float) $payment->amount,
            'currency' => (string) $payment->currency,
            'payment_method_type' => $payment->payment_method_type ?: 'card',
            'card_last4' => $payment->card_last4,
            'card_brand' => $payment->card_brand,
            'failure_reason' => $payment->failure_reason,
            'provider_event_id' => $payment->provider_event_id,
        ];
    }

    public function refundPayment(Payment $payment, float $amount, string $reason, string $idempotencyKey): array
    {
        $this->assertNonProduction();

        return [
            'status' => 'processed',
            'transaction_reference' => 'sbx_ref_' . Str::upper(Str::random(12)),
            'failure_reason' => null,
            'metadata' => [
                'sandbox_mode' => true,
                'reason' => $reason,
            ],
        ];
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array
    {
        $this->assertNonProduction();

        $secret = (string) config('services.sandbox.webhook_secret', '');
        if ($secret === '' || !$signatureHeader) {
            throw new RuntimeException('Missing sandbox webhook signature.');
        }

        $expected = hash_hmac('sha256', $rawPayload, $secret);
        if (!hash_equals($expected, trim($signatureHeader))) {
            throw new RuntimeException('Invalid sandbox webhook signature.');
        }

        $payload = json_decode($rawPayload, true);
        if (!is_array($payload)) {
            throw new RuntimeException('Invalid JSON webhook payload.');
        }

        return [
            'event_id' => (string) ($payload['event_id'] ?? $payload['id'] ?? ''),
            'event_type' => (string) ($payload['event_type'] ?? $payload['type'] ?? 'ignored'),
            'payment_reference' => $payload['payment_reference'] ?? null,
            'transaction_id' => $payload['transaction_id'] ?? null,
            'order_id' => $payload['order_id'] ?? null,
            'amount' => isset($payload['amount']) ? (float) $payload['amount'] : null,
            'currency' => isset($payload['currency']) ? strtoupper((string) $payload['currency']) : null,
            'payment_method_type' => $payload['payment_method_type'] ?? 'card',
            'card_last4' => $payload['card_last4'] ?? '4242',
            'card_brand' => $payload['card_brand'] ?? 'Visa',
            'failure_reason' => $payload['failure_reason'] ?? null,
        ];
    }
}
