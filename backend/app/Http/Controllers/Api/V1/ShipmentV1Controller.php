<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ShipmentResource;
use App\Models\Order;
use App\Models\Shipment;
use App\Services\OrderLifecycleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShipmentV1Controller extends Controller
{
    public function __construct(
        protected OrderLifecycleService $lifecycleService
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
