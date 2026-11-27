<?php

namespace App\Contracts;

use App\Models\Order;
use App\Models\Payment;

interface PaymentGatewayInterface
{
    public function providerKey(): string;

    /**
     * Initiate a hosted checkout session or tokenized payment intent with the provider.
     *
     * @return array{
     *   transaction_id: string,
     *   checkout_url: ?string,
     *   expires_at: ?string,
     *   client_token: ?string,
     *   metadata: array
     * }
     */
    public function createCheckoutOrIntent(Order $order, Payment $payment, array $options = []): array;

    /**
     * Query the provider API for authoritative payment status reconciliation.
     *
     * @return array{
     *   status: string,
     *   transaction_id: string,
     *   amount: float,
     *   currency: string,
     *   payment_method_type: ?string,
     *   card_last4: ?string,
     *   card_brand: ?string,
     *   failure_reason: ?string,
     *   provider_event_id: ?string
     * }
     */
    public function retrievePaymentStatus(Payment $payment): array;

    /**
     * Request a full or partial refund through the provider API.
     *
     * @return array{
     *   status: string,
     *   transaction_reference: ?string,
     *   failure_reason: ?string,
     *   metadata: array
     * }
     */
    public function refundPayment(Payment $payment, float $amount, string $reason, string $idempotencyKey): array;

    /**
     * Verify webhook signature & authenticity, returning normalized event fields.
     *
     * @return array{
     *   event_id: string,
     *   event_type: string,
     *   payment_reference: ?string,
     *   transaction_id: ?string,
     *   order_id: ?string,
     *   amount: ?float,
     *   currency: ?string,
     *   payment_method_type: ?string,
     *   card_last4: ?string,
     *   card_brand: ?string,
     *   failure_reason: ?string
     * }
     */
    public function verifyWebhookSignature(string $rawPayload, ?string $signatureHeader): array;
}
