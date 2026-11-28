<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\CancelShipmentRequest;
use App\Http\Requests\Api\V1\DispatchShipmentRequest;
use App\Http\Requests\Api\V1\StoreShipmentRequest;
use App\Http\Requests\Api\V1\StoreTrackingEventRequest;
use App\Http\Requests\Api\V1\UpdateShipmentRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\OrderResource;
use App\Http\Resources\V1\ShipmentResource;
use App\Http\Resources\V1\ShipmentTrackingEventResource;
use App\Models\Order;
use App\Models\Shipment;
use App\Services\ActivityLogger;
use App\Services\Shipping\FulfillmentService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminShipmentV1Controller extends Controller
{
    public function __construct(
        protected FulfillmentService $fulfillmentService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Shipment::with(['order', 'items.orderItem', 'trackingEvents', 'shippingMethod']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('shipment_reference', 'like', "%{$search}%")
                    ->orWhere('tracking_number', 'like', "%{$search}%")
                    ->orWhere('order_id', 'like', "%{$search}%")
                    ->orWhereHas('order', function ($oq) use ($search) {
                        $oq->where('order_number', 'like', "%{$search}%")
                            ->orWhere('customer_name', 'like', "%{$search}%")
                            ->orWhere('customer_email', 'like', "%{$search}%");
                    });
            });
        }

        if ($carrier = $request->query('carrier')) {
            if (strtoupper($carrier) !== 'ALL') {
                $query->where('carrier', $carrier);
            }
        }

        if ($method = $request->query('shipping_method')) {
            if (strtoupper($method) !== 'ALL') {
                $query->where('shipping_method_code', $method);
            }
        }

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', $status);
            }
        }

        if ($orderId = $request->query('order_id')) {
            $query->where(function ($q) use ($orderId) {
                $q->where('order_id', $orderId)
                    ->orWhereHas('order', fn ($oq) => $oq->where('order_number', $orderId));
            });
        }

        if ($dateFrom = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $sort = (string) $request->query('sort', 'newest');
        match ($sort) {
            'oldest' => $query->orderBy('created_at', 'asc'),
            default => $query->orderBy('created_at', 'desc')->orderBy('id', 'desc'),
        };

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $query->paginate($perPage);

        $shipments = collect($paginator->items())
            ->map(fn (Shipment $s) => (new ShipmentResource($s, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'shipments' => $shipments,
        ], 'Admin shipments retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function eligibleOrders(Request $request): JsonResponse
    {
        $orders = Order::with(['items', 'shipments.items'])
            ->whereNotIn('status', ['Cancelled', 'Failed', 'Refunded', 'Delivered'])
            ->where(function ($q) {
                $q->whereIn('payment_status', ['Paid', 'Partially Refunded'])
                    ->orWhere('payment_method', 'cod');
            })
            ->orderByDesc('created_at')
            ->limit(100)
            ->get()
            ->filter(function (Order $order) {
                $remaining = $this->fulfillmentService->getRemainingQuantities($order);
                return array_sum($remaining) > 0;
            })
            ->map(function (Order $order) use ($request) {
                $remaining = $this->fulfillmentService->getRemainingQuantities($order);
                $arr = (new OrderResource($order, adminView: true))->toArray($request);
                $arr['remainingQuantities'] = $remaining;
                return $arr;
            })
            ->values();

        return ApiResponse::success([
            'orders' => $orders,
        ], 'Eligible fulfillment orders retrieved successfully.');
    }

    public function store(StoreShipmentRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $order = Order::where('id', $validated['order_id'])
            ->orWhere('order_number', $validated['order_id'])
            ->firstOrFail();

        $shipment = $this->fulfillmentService->createShipment($order, $validated, $request->user()->id);

        ActivityLogger::log(
            $request,
            'shipment.created',
            $shipment,
            "Created shipment {$shipment->shipment_reference} for order {$order->order_number}",
            ['carrier' => $shipment->carrier, 'tracking_number' => $shipment->tracking_number]
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($shipment, adminView: true))->toArray($request),
        ], 'Shipment created successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($shipment, adminView: true))->toArray($request),
        ], 'Shipment retrieved successfully.');
    }

    public function update(UpdateShipmentRequest $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $updated = $this->fulfillmentService->updateShipmentDetails($shipment, $request->validated(), $request->user()->id);

        ActivityLogger::log(
            $request,
            'shipment.updated',
            $updated,
            "Updated shipment {$updated->shipment_reference}",
            ['status' => $updated->status, 'tracking_number' => $updated->tracking_number]
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($updated, adminView: true))->toArray($request),
        ], 'Shipment updated successfully.');
    }

    public function dispatch(DispatchShipmentRequest $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $updated = $this->fulfillmentService->dispatchShipment($shipment, $request->validated(), $request->user()->id);

        ActivityLogger::log(
            $request,
            'shipment.dispatched',
            $updated,
            "Dispatched shipment {$updated->shipment_reference} ({$updated->tracking_number})"
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($updated, adminView: true))->toArray($request),
        ], 'Shipment dispatched successfully.');
    }

    public function cancel(CancelShipmentRequest $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $reason = trim((string) ($request->input('reason') ?: 'Cancelled by administrator'));
        $updated = $this->fulfillmentService->cancelShipment($shipment, $reason, $request->user()->id);

        ActivityLogger::log(
            $request,
            'shipment.cancelled',
            $updated,
            "Cancelled shipment {$updated->shipment_reference}: {$reason}"
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($updated, adminView: true))->toArray($request),
        ], 'Shipment cancelled successfully.');
    }

    public function tracking(Request $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $events = $shipment->trackingEvents
            ->map(fn ($ev) => (new ShipmentTrackingEventResource($ev, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'trackingEvents' => $events,
        ], 'Shipment tracking history retrieved successfully.');
    }

    public function addTracking(StoreTrackingEventRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $shipment = $this->findShipmentOrFail($id);

        $updated = $this->fulfillmentService->addTrackingEvent(
            shipment: $shipment,
            rawStatus: $validated['status'],
            location: $validated['location'] ?? null,
            description: $validated['description'] ?? null,
            source: 'admin',
            actorId: $request->user()->id,
            occurredAt: !empty($validated['occurred_at']) ? Carbon::parse($validated['occurred_at']) : null
        );

        ActivityLogger::log(
            $request,
            'shipment.tracking_updated',
            $updated,
            "Added tracking event '{$validated['status']}' on {$updated->shipment_reference}"
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($updated, adminView: true))->toArray($request),
        ], 'Tracking event recorded successfully.', 201);
    }

    public function generateLabel(Request $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $updated = $this->fulfillmentService->generateLabel($shipment, $request->user()->id);

        ActivityLogger::log(
            $request,
            'shipment.label_generated',
            $updated,
            "Generated shipping label for {$updated->shipment_reference}"
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($updated, adminView: true))->toArray($request),
        ], 'Shipping label generated successfully.');
    }

    public function downloadLabel(Request $request, string $id): StreamedResponse|JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);

        if (!$shipment->label_path || !Storage::disk('local')->exists($shipment->label_path)) {
            return ApiResponse::error('Shipping label file is not available for this shipment.', 404);
        }

        ActivityLogger::log(
            $request,
            'shipment.label_downloaded',
            $shipment,
            "Downloaded shipping label for {$shipment->shipment_reference}"
        );

        $ext = $shipment->label_format ?: 'svg';
        $mime = match ($ext) {
            'pdf' => 'application/pdf',
            'png' => 'image/png',
            'svg' => 'image/svg+xml',
            default => 'application/octet-stream',
        };

        return response()->streamDownload(function () use ($shipment) {
            echo Storage::disk('local')->get($shipment->label_path);
        }, "{$shipment->shipment_reference}-label.{$ext}", [
            'Content-Type' => $mime,
        ]);
    }

    public function refreshTracking(Request $request, string $id): JsonResponse
    {
        $shipment = $this->findShipmentOrFail($id);
        $result = $this->fulfillmentService->refreshTracking($shipment, $request->user()?->id);

        ActivityLogger::log(
            $request,
            'shipment.tracking_refreshed',
            $result['shipment'],
            $result['message']
        );

        return ApiResponse::success([
            'shipment' => (new ShipmentResource($result['shipment'], adminView: true))->toArray($request),
            'addedEvents' => $result['addedEvents'],
        ], $result['message']);
    }

    protected function findShipmentOrFail(string $id): Shipment
    {
        return Shipment::with(['order', 'items.orderItem', 'trackingEvents', 'shippingMethod'])
            ->where('id', $id)
            ->orWhere('shipment_reference', $id)
            ->orWhere('tracking_number', $id)
            ->firstOrFail();
    }
}
