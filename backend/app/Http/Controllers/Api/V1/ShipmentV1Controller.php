<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ShipmentResource;
use App\Models\Order;
use App\Models\Shipment;
use App\Services\OrderLifecycleService;
use App\Services\Shipping\CourierGatewayFactory;
use App\Services\Shipping\DhlCourierGateway;
use App\Services\Shipping\ShippingMethodService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShipmentV1Controller extends Controller
{
    public function __construct(
        protected OrderLifecycleService $lifecycleService,
        protected ShippingMethodService $shippingMethodService,
        protected CourierGatewayFactory $gatewayFactory
    ) {}

    public function forOrder(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['shipments.items.orderItem', 'shipments.trackingEvents', 'shipments.order'])
            ->where('order_number', $orderNumber)
            ->orWhere('id', $orderNumber)
            ->firstOrFail();

        if ($deny = $this->authorizeOrderAccess($request, $order)) {
            return $deny;
        }

        $shipments = $order->shipments
            ->map(fn (Shipment $s) => (new ShipmentResource($s, adminView: false))->toArray($request))
            ->values();

        return ApiResponse::success([
            'orderNumber' => $order->order_number,
            'orderStatus' => $order->status,
            'shipments' => $shipments,
        ], 'Order shipments retrieved successfully.');
    }

    public function show(Request $request, string $trackingReference): JsonResponse
    {
        $shipment = Shipment::with(['order', 'items.orderItem', 'trackingEvents'])
            ->where('tracking_number', $trackingReference)
            ->orWhere('shipment_reference', $trackingReference)
            ->firstOrFail();

        $order = $shipment->order;
        if (!$order) {
            return ApiResponse::error('Associated order not found.', 404);
        }

        if ($deny = $this->authorizeOrderAccess($request, $order)) {
            return $deny;
        }

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($shipment, adminView: false))->toArray($request),
        ], 'Shipment tracking retrieved successfully.');
    }

    public function tracking(Request $request, string $trackingReference): JsonResponse
    {
        return $this->show($request, $trackingReference);
    }

    public function rates(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'country' => 'required|string|max:100',
            'country_code' => 'nullable|string|size:2',
            'city' => 'nullable|string|max:100',
            'postal_code' => 'nullable|string|max:20',
            'subtotal' => 'nullable|numeric|min:0',
            'items' => 'nullable|array|max:50',
            'items.*.quantity' => 'nullable|integer|min:1|max:100',
            'items.*.weight_kg' => 'nullable|numeric|min:0.05|max:100',
            'provider' => 'nullable|string|in:dhl,manual,sandbox',
        ]);

        $subtotal = (float) ($validated['subtotal'] ?? 0);
        $storeMethods = $this->shippingMethodService->listActiveForCheckout($subtotal, $validated['country']);

        $packages = collect($validated['items'] ?? [['quantity' => 1]])->map(function ($it) {
            $qty = max(1, (int) ($it['quantity'] ?? 1));
            $unitWeight = (float) ($it['weight_kg'] ?? 0.5);
            return ['weight_kg' => round($unitWeight * $qty, 2)];
        })->all();

        $provider = $validated['provider'] ?? config('services.shipping.default', 'manual');
        $courierQuotes = [];
        $courierQuotesAvailable = false;
        $notice = null;

        if ($provider === 'dhl') {
            try {
                $gateway = $this->gatewayFactory->make('dhl');
                if ($gateway instanceof DhlCourierGateway) {
                    $courierQuotes = $gateway->getRates([
                        'country_code' => $validated['country_code'] ?? substr(strtoupper($validated['country']), 0, 2),
                        'city' => $validated['city'] ?? '',
                        'postal_code' => $validated['postal_code'] ?? '',
                    ], $packages);
                    $courierQuotesAvailable = true;
                }
            } catch (\Throwable $e) {
                $notice = $e->getMessage();
            }
        } else {
            $notice = 'Live courier rate quotes are not enabled for the active provider; using store-configured shipping methods.';
        }

        return ApiResponse::success([
            'courierQuotesAvailable' => $courierQuotesAvailable,
            'weightEstimated' => true,
            'courierQuotes' => $courierQuotes,
            'storeMethods' => $storeMethods->map(fn ($m) => (new \App\Http\Resources\V1\ShippingMethodResource($m))->toArray($request))->values(),
            'notice' => $notice,
        ], 'Shipping rates retrieved successfully.');
    }

    private function authorizeOrderAccess(Request $request, Order $order): ?JsonResponse
    {
        $user = $request->user('sanctum');

        if ($order->user_id !== null) {
            if (!$user) {
                return ApiResponse::error('Authentication required to access shipment tracking.', 401);
            }
            if ($user->id !== $order->user_id) {
                return ApiResponse::error('You do not have permission to view this shipment.', 403);
            }
            return null;
        }

        $guestToken = (string) (
            $request->header('X-Order-Token')
            ?: $request->input('guest_token')
            ?: $request->query('guest_token')
            ?: ''
        );
        $email = $request->input('email', $request->query('email'));

        if (!$this->lifecycleService->verifyGuestToken($order, $guestToken, is_string($email) ? $email : null)) {
            return ApiResponse::error('Valid guest order verification token is required to track this shipment.', 403);
        }

        return null;
    }
}
