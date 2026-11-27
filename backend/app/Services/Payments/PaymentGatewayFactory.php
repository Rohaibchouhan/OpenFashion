<?php

namespace App\Services\Payments;

use App\Contracts\PaymentGatewayInterface;
use RuntimeException;

class PaymentGatewayFactory
{
    public function __construct(
        protected StripeGateway $stripeGateway,
        protected SandboxGateway $sandboxGateway
    ) {}

    public function make(?string $provider = null): PaymentGatewayInterface
    {
        $resolved = strtolower(trim((string) ($provider ?: config('services.payments.default', 'stripe'))));

        if ($resolved === 'stripe') {
            // In non-production dev/testing with no Stripe secret key, use SandboxGateway unless Stripe secret is set
            if (empty(config('services.stripe.secret')) && !app()->isProduction() && empty($provider)) {
                return $this->sandboxGateway;
            }
            return $this->stripeGateway;
        }

        if ($resolved === 'sandbox') {
            if (app()->isProduction()) {
                throw new RuntimeException('Sandbox payment provider cannot be used in production.');
            }
            return $this->sandboxGateway;
        }

        throw new RuntimeException("Unsupported payment provider '{$resolved}'.");
    }
}
