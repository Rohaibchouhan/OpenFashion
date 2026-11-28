<?php

namespace App\Http\Controllers;

use App\Services\PaymentService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(protected PaymentService $paymentService) {}

    /**
     * Webhook receiver for payment gateways (e.g. Stripe, PayPal, Razorpay).
     */
    public function webhook(Request $request, string $provider): JsonResponse
    {
        $rawPayload = $request->getContent();
        $signature = $request->header('Stripe-Signature', $request->header('X-Webhook-Signature'));

        try {
            $result = $this->paymentService->handleVerifiedWebhook($provider, $rawPayload, $signature);
            return response()->json($result);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'error' => $e->getMessage(),
            ], 400);
        }
    }
}
