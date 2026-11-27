<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Services\Shipping\FulfillmentService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ShippingWebhookV1Controller extends Controller
{
    public function __construct(
        protected FulfillmentService $fulfillmentService
    ) {}

    public function handle(Request $request, string $provider): JsonResponse
    {
        $rawPayload = $request->getContent();
        $signature = $request->header('X-Webhook-Signature') ?: $request->header('X-Shipping-Signature');

        try {
            $result = $this->fulfillmentService->handleCourierWebhook($provider, $rawPayload, $signature);

            return ApiResponse::success($result, 'Shipping webhook processed.');
        } catch (Exception $e) {
            Log::warning("Shipping webhook rejected for {$provider}", [
                'error' => $e->getMessage(),
            ]);

            return ApiResponse::error('Invalid courier webhook signature or payload.', 400);
        }
    }
}
