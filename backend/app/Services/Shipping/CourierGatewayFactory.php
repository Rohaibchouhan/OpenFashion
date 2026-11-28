<?php

namespace App\Services\Shipping;

use App\Contracts\CourierGatewayInterface;
use InvalidArgumentException;
use RuntimeException;

class CourierGatewayFactory
{
    public function make(?string $provider = null): CourierGatewayInterface
    {
        $resolved = strtolower(trim((string) ($provider ?: config('services.shipping.default', 'manual'))));

        if ($resolved === 'sandbox') {
            if (app()->isProduction()) {
                throw new RuntimeException('Sandbox courier provider is disabled in production.');
            }
            return app(SandboxCourierGateway::class);
        }

        if ($resolved === 'manual' || $resolved === '') {
            return app(ManualCourierGateway::class);
        }

        if ($resolved === 'dhl') {
            $creds = config('services.shipping.dhl', []);
            if (empty($creds['api_key']) || empty($creds['api_secret'])) {
                throw new RuntimeException(
                    'DHL courier API credentials are not configured. Configure environment credentials or use manual/sandbox mode.'
                );
            }

            return app(DhlCourierGateway::class);
        }

        if (in_array($resolved, ['fedex', 'ups'], true)) {
            $creds = config("services.shipping.{$resolved}", []);
            $hasCreds = !empty($creds['api_key']) || !empty($creds['client_id']);
            if (!$hasCreds) {
                throw new RuntimeException(
                    strtoupper($resolved) . ' courier API credentials are not configured. Configure environment credentials or use manual/sandbox mode.'
                );
            }

            // Until a live SDK/HTTP adapter is configured per carrier, fail explicitly instead of faking responses.
            throw new RuntimeException(
                strtoupper($resolved) . ' live API adapter is awaiting courier account onboarding. Use manual tracking or sandbox provider for testing.'
            );
        }

        throw new InvalidArgumentException("Unsupported courier provider '{$resolved}'.");
    }
}
