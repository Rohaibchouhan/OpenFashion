<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\CreatePaymentRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\PaymentResource;
use App\Models\Order;
use App\Models\Payment;
use App\Services\ActivityLogger;
use App\Services\OrderLifecycleService;
use App\Services\PaymentService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PaymentV1Controller extends Controller
{
    public function __construct(
        protected PaymentService $paymentService,
        protected OrderLifecycleService $lifecycleService
    ) {}

    public function create(CreatePaymentRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $order = Order::with('items')
            ->where('order_number', $validated['order_number'])
            ->orWhere('id', $validated['order_number'])
            ->firstOrFail();

        if ($deny = $this->authorizeOrderAccess($request, $order, $validated['guest_token'] ?? null, $validated['email'] ?? null)) {
            return $deny;
        }

        $result = $this->paymentService->initiatePayment(
            order: $order,
            options: [
                'provider' => $validated['provider'] ?? null,
                'idempotency_key' => $validated['idempotency_key'] ?? null,
                'success_url' => $validated['success_url'] ?? null,
                'cancel_url' => $validated['cancel_url'] ?? null,
            ],
            actorId: $request->user('sanctum')?->id
        );

        ActivityLogger::log(
            $request,
            'payment.initiated',
            $result['payment'],
            "Initiated payment {$result['payment']->payment_reference} for order {$order->order_number}",
            ['provider' => $result['payment']->provider, 'amount' => (float) $result['payment']->amount],
            $request->user('sanctum')
        );

        return ApiResponse::success([
            'payment' => (new PaymentResource($result['payment']))->toArray($request),
            'checkoutUrl' => $result['checkoutUrl'],
            'clientToken' => $result['clientToken'],
        ], 'Payment session created successfully.', 201);
    }

    public function show(Request $request, string $paymentReference): JsonResponse
    {
        $payment = Payment::with('order')
            ->where('payment_reference', $paymentReference)
            ->orWhere('transaction_id', $paymentReference)
            ->firstOrFail();

        $order = $payment->order;
        if (!$order) {
            return ApiResponse::error('Associated order not found.', 404);
        }

        if ($deny = $this->authorizeOrderAccess(
            $request,
            $order,
            $request->header('X-Order-Token', $request->query('guest_token')),
            $request->query('email')
        )) {
            return $deny;
        }

        if ($request->boolean('reconcile') && $payment->status === 'pending') {
            try {
                $payment = $this->paymentService->reconcilePayment($payment);
                $order->refresh();
            } catch (Exception $e) {
                Log::warning('Payment reconciliation deferred', [
                    'payment_reference' => $payment->payment_reference,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return ApiResponse::success([
            'payment' => (new PaymentResource($payment))->toArray($request),
            'order' => [
                'orderNumber' => $order->order_number,
                'status' => $order->status,
                'paymentStatus' => $order->payment_status,
                'total' => (float) $order->total_amount,
                'currency' => $order->currency,
            ],
        ], 'Payment status retrieved successfully.');
    }

    public function webhook(Request $request, string $provider): JsonResponse
    {
        $rawPayload = $request->getContent();
        $signature = $request->header('Stripe-Signature') ?: $request->header('X-Webhook-Signature');

        try {
            $result = $this->paymentService->handleVerifiedWebhook($provider, $rawPayload, $signature);

            return ApiResponse::success($result, 'Webhook processed.');
        } catch (Exception $e) {
            Log::warning("Payment webhook verification failed for {$provider}", [
                'error' => $e->getMessage(),
            ]);

            return ApiResponse::error('Invalid webhook signature or payload.', 400);
        }
    }

    private function authorizeOrderAccess(
        Request $request,
        Order $order,
        ?string $guestToken = null,
        ?string $email = null
    ): ?JsonResponse {
        $user = $request->user('sanctum');

        if ($order->user_id !== null) {
            if (!$user) {
                return ApiResponse::error('Authentication required.', 401);
            }
            if ($user->id !== $order->user_id) {
                return ApiResponse::error('Unauthorized access to this payment record.', 403);
            }
            return null;
        }

        $resolvedToken = (string) ($request->header('X-Order-Token') ?: $guestToken ?: '');
        if (!$this->lifecycleService->verifyGuestToken($order, $resolvedToken, $email)) {
            return ApiResponse::error('Valid guest verification token is required.', 403);
        }

        return null;
    }
}
