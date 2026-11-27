<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AdjustInventoryRequest;
use App\Http\Requests\Api\V1\DamageInventoryRequest;
use App\Http\Requests\Api\V1\InventoryFilterRequest;
use App\Http\Requests\Api\V1\ReceiveInventoryRequest;
use App\Http\Requests\Api\V1\UpdateInventoryThresholdsRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\InventoryMovementResource;
use App\Http\Resources\V1\InventoryResource;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Notification;
use App\Services\ActivityLogger;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminInventoryController extends Controller
{
    public function __construct(protected InventoryService $inventoryService) {}

    public function index(InventoryFilterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $query = $this->baseInventoryQuery();

        if (!empty($validated['search'])) {
            $search = trim($validated['search']);
            $query->where(function ($q) use ($search) {
                $q->where('product_variants.sku', 'like', "%{$search}%")
                    ->orWhere('product_variants.color', 'like', "%{$search}%")
                    ->orWhere('product_variants.size', 'like', "%{$search}%")
                    ->orWhere('products.name', 'like', "%{$search}%")
                    ->orWhere('products.sku', 'like', "%{$search}%");
            });
        }

        if (!empty($validated['product_id'])) {
            $query->where('products.id', $validated['product_id']);
        }

        if (!empty($validated['category']) && strtoupper($validated['category']) !== 'ALL') {
            $cat = trim($validated['category']);
            $catLower = strtolower($cat);
            $query->where(function ($q) use ($cat, $catLower) {
                $q->where('products.category_id', $cat)
                    ->orWhereRaw('LOWER(categories.slug) = ?', [$catLower])
                    ->orWhereRaw('LOWER(categories.name) = ?', [$catLower]);
            });
        }

        if (!empty($validated['size']) && strtoupper($validated['size']) !== 'ALL') {
            $query->whereRaw('LOWER(product_variants.size) = ?', [strtolower(trim($validated['size']))]);
        }

        if (!empty($validated['color']) && strtoupper($validated['color']) !== 'ALL') {
            $query->whereRaw('LOWER(product_variants.color) = ?', [strtolower(trim($validated['color']))]);
        }

        $status = strtolower((string) ($validated['status'] ?? $validated['stock_status'] ?? 'all'));
        if ($status !== '' && $status !== 'all') {
            if ($status === 'low_or_out') {
                $query->whereIn('inventory.stock_status', ['low_stock', 'critical_stock', 'out_of_stock']);
            } else {
                $query->where('inventory.stock_status', $status);
            }
        }

        $sort = $validated['sort'] ?? 'available_asc';
        match ($sort) {
            'available_desc' => $query->orderByRaw('(product_variants.stock - product_variants.reserved_stock - product_variants.damaged_stock) DESC'),
            'on_hand_asc' => $query->orderBy('product_variants.stock', 'asc'),
            'on_hand_desc' => $query->orderBy('product_variants.stock', 'desc'),
            'sku' => $query->orderBy('product_variants.sku', 'asc'),
            'name' => $query->orderBy('products.name', 'asc'),
            'valuation_desc' => $query->orderByRaw('(product_variants.stock * product_variants.price) DESC'),
            'newest' => $query->orderBy('inventory.updated_at', 'desc'),
            default => $query->orderByRaw('(product_variants.stock - product_variants.reserved_stock - product_variants.damaged_stock) ASC')->orderBy('inventory.id', 'asc'),
        };

        $perPage = (int) ($validated['per_page'] ?? 50);
        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Inventory $inv) => (new InventoryResource($inv))->toArray($request))
            ->values();

        return ApiResponse::success([
            'items' => $items,
        ], 'Inventory records retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function summary(Request $request): JsonResponse
    {
        $row = DB::table('inventory')
            ->join('product_variants', 'inventory.variant_id', '=', 'product_variants.id')
            ->join('products', 'product_variants.product_id', '=', 'products.id')
            ->whereNull('products.deleted_at')
            ->selectRaw('
                COUNT(inventory.id) as total_variants,
                COUNT(DISTINCT products.id) as total_products,
                COALESCE(SUM(product_variants.stock), 0) as total_units,
                COALESCE(SUM(product_variants.reserved_stock), 0) as reserved_units,
                COALESCE(SUM(product_variants.damaged_stock), 0) as damaged_units,
                COALESCE(SUM(product_variants.incoming_stock), 0) as incoming_units,
                COALESCE(SUM(GREATEST(0, product_variants.stock - product_variants.reserved_stock - product_variants.damaged_stock)), 0) as available_units,
                COALESCE(SUM(product_variants.stock * product_variants.price), 0) as total_valuation,
                COALESCE(SUM(GREATEST(0, product_variants.stock - product_variants.reserved_stock - product_variants.damaged_stock) * product_variants.price), 0) as available_valuation,
                COALESCE(SUM(CASE WHEN inventory.stock_status = "in_stock" THEN 1 ELSE 0 END), 0) as in_stock_count,
                COALESCE(SUM(CASE WHEN inventory.stock_status = "low_stock" THEN 1 ELSE 0 END), 0) as low_stock_count,
                COALESCE(SUM(CASE WHEN inventory.stock_status = "critical_stock" THEN 1 ELSE 0 END), 0) as critical_stock_count,
                COALESCE(SUM(CASE WHEN inventory.stock_status = "out_of_stock" THEN 1 ELSE 0 END), 0) as out_of_stock_count
            ')
            ->first();

        $activeAlerts = Notification::where('notifiable_type', Inventory::class)
            ->where('type', 'inventory.stock_alert')
            ->whereNull('read_at')
            ->orderByDesc('created_at')
            ->take(25)
            ->get()
            ->map(fn (Notification $n) => [
                'id' => $n->id,
                'inventoryId' => $n->notifiable_id,
                'data' => $n->data,
                'createdAt' => $n->created_at?->toIso8601String(),
            ])
            ->values();

        return ApiResponse::success([
            'summary' => [
                'totalVariants' => (int) ($row->total_variants ?? 0),
                'totalProducts' => (int) ($row->total_products ?? 0),
                'totalUnits' => (int) ($row->total_units ?? 0),
                'totalOnHandUnits' => (int) ($row->total_units ?? 0),
                'reservedUnits' => (int) ($row->reserved_units ?? 0),
                'damagedUnits' => (int) ($row->damaged_units ?? 0),
                'incomingUnits' => (int) ($row->incoming_units ?? 0),
                'availableUnits' => (int) ($row->available_units ?? 0),
                'totalValue' => round((float) ($row->total_valuation ?? 0), 2),
                'totalValuation' => round((float) ($row->total_valuation ?? 0), 2),
                'availableValuation' => round((float) ($row->available_valuation ?? 0), 2),
                'inStockCount' => (int) ($row->in_stock_count ?? 0),
                'lowStockCount' => (int) (($row->low_stock_count ?? 0) + ($row->critical_stock_count ?? 0)),
                'criticalStockCount' => (int) ($row->critical_stock_count ?? 0),
                'outOfStockCount' => (int) ($row->out_of_stock_count ?? 0),
                'activeAlertsCount' => Notification::where('notifiable_type', Inventory::class)
                    ->where('type', 'inventory.stock_alert')
                    ->whereNull('read_at')
                    ->count(),
            ],
            'activeAlerts' => $activeAlerts,
        ], 'Inventory summary retrieved successfully.');
    }

    public function lowStock(Request $request): JsonResponse
    {
        $includeOut = $request->boolean('include_out_of_stock', false);
        $statuses = $includeOut
            ? ['low_stock', 'critical_stock', 'out_of_stock']
            : ['low_stock', 'critical_stock'];

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $this->baseInventoryQuery()
            ->whereIn('inventory.stock_status', $statuses)
            ->orderByRaw('(product_variants.stock - product_variants.reserved_stock - product_variants.damaged_stock) ASC')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Inventory $inv) => (new InventoryResource($inv))->toArray($request))
            ->values();

        return ApiResponse::success([
            'items' => $items,
        ], 'Low-stock inventory items retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function outOfStock(Request $request): JsonResponse
    {
        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $this->baseInventoryQuery()
            ->where('inventory.stock_status', 'out_of_stock')
            ->orderBy('inventory.updated_at', 'desc')
            ->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Inventory $inv) => (new InventoryResource($inv))->toArray($request))
            ->values();

        return ApiResponse::success([
            'items' => $items,
        ], 'Out-of-stock inventory items retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $inventory = $this->findInventoryOrFail($id);
        $inventory->load(['variant.product.category', 'variant.product.images']);

        $movements = InventoryMovement::with(['user', 'variant.product'])
            ->where('inventory_id', $inventory->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->take(25)
            ->get();

        $openAlert = Notification::where('notifiable_type', Inventory::class)
            ->where('notifiable_id', $inventory->id)
            ->where('type', 'inventory.stock_alert')
            ->whereNull('read_at')
            ->latest()
            ->first();

        return ApiResponse::success([
            'item' => (new InventoryResource($inventory))->toArray($request),
            'movements' => InventoryMovementResource::collection($movements),
            'activeAlert' => $openAlert ? [
                'id' => $openAlert->id,
                'data' => $openAlert->data,
                'createdAt' => $openAlert->created_at?->toIso8601String(),
            ] : null,
        ], 'Inventory item retrieved successfully.');
    }

    public function movements(Request $request, int $id): JsonResponse
    {
        $inventory = $this->findInventoryOrFail($id);
        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));

        $paginator = InventoryMovement::with(['user', 'variant.product'])
            ->where('inventory_id', $inventory->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return ApiResponse::success([
            'movements' => InventoryMovementResource::collection($paginator->items()),
        ], 'Inventory movement history retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function allMovements(Request $request): JsonResponse
    {
        $query = InventoryMovement::with(['user', 'variant.product'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($type = $request->query('type')) {
            if (strtoupper($type) !== 'ALL') {
                $query->where('type', $type);
            }
        }

        if ($inventoryId = $request->query('inventory_id')) {
            $query->where('inventory_id', (int) $inventoryId);
        }

        if ($productId = $request->query('product_id')) {
            $query->where('product_id', $productId);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('reason', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhere('reference_id', 'like', "%{$search}%")
                    ->orWhereHas('variant', function ($vq) use ($search) {
                        $vq->where('sku', 'like', "%{$search}%");
                    })
                    ->orWhereHas('product', function ($pq) use ($search) {
                        $pq->where('name', 'like', "%{$search}%");
                    });
            });
        }

        $perPage = min(100, max(1, (int) $request->query('per_page', 30)));
        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'movements' => InventoryMovementResource::collection($paginator->items()),
        ], 'Stock movement history retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function adjust(AdjustInventoryRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $inventory = $this->findInventoryOrFail($id);

        $updated = $this->inventoryService->applyManualAdjustment(
            inventoryId: $inventory->id,
            adjustmentType: $validated['adjustment_type'],
            quantity: (int) $validated['quantity'],
            reason: $validated['reason'],
            notes: $validated['notes'] ?? null,
            userId: $request->user()->id
        );

        ActivityLogger::log(
            $request,
            'inventory.adjusted',
            $updated,
            "Adjusted inventory {$updated->variant->sku} ({$validated['adjustment_type']}): {$validated['reason']}",
            [
                'adjustment_type' => $validated['adjustment_type'],
                'quantity' => (int) $validated['quantity'],
                'sku' => $updated->variant->sku,
            ]
        );

        return ApiResponse::success([
            'item' => (new InventoryResource($updated))->toArray($request),
        ], 'Stock adjusted successfully.');
    }

    public function receive(ReceiveInventoryRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $inventory = $this->findInventoryOrFail($id);
        $reason = $validated['reason'] ?? 'Stock received into warehouse';

        $updated = $this->inventoryService->receiveStock(
            inventoryId: $inventory->id,
            quantity: (int) $validated['quantity'],
            reason: $reason,
            notes: $validated['notes'] ?? null,
            userId: $request->user()->id,
            referenceId: $validated['reference_id'] ?? null
        );

        ActivityLogger::log(
            $request,
            'inventory.received',
            $updated,
            "Received +{$validated['quantity']} unit(s) for {$updated->variant->sku}",
            ['quantity' => (int) $validated['quantity'], 'sku' => $updated->variant->sku]
        );

        return ApiResponse::success([
            'item' => (new InventoryResource($updated))->toArray($request),
        ], 'Stock received successfully.');
    }

    public function damage(DamageInventoryRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $inventory = $this->findInventoryOrFail($id);
        $damageType = $validated['damage_type'] ?? 'damaged';

        $updated = $this->inventoryService->recordDamage(
            inventoryId: $inventory->id,
            damageType: $damageType,
            quantity: (int) $validated['quantity'],
            reason: $validated['reason'],
            notes: $validated['notes'] ?? null,
            userId: $request->user()->id
        );

        ActivityLogger::log(
            $request,
            'inventory.damage_recorded',
            $updated,
            "Recorded {$damageType} stock ({$validated['quantity']} unit(s)) for {$updated->variant->sku}: {$validated['reason']}",
            ['damage_type' => $damageType, 'quantity' => (int) $validated['quantity'], 'sku' => $updated->variant->sku]
        );

        return ApiResponse::success([
            'item' => (new InventoryResource($updated))->toArray($request),
        ], 'Damaged stock recorded successfully.');
    }

    public function updateThresholds(UpdateInventoryThresholdsRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();
        $inventory = $this->findInventoryOrFail($id);

        $updated = $this->inventoryService->updateThresholds($inventory->id, $validated);

        ActivityLogger::log(
            $request,
            'inventory.thresholds_updated',
            $updated,
            "Updated inventory thresholds for {$updated->variant->sku}",
            $validated
        );

        return ApiResponse::success([
            'item' => (new InventoryResource($updated))->toArray($request),
        ], 'Inventory thresholds updated successfully.');
    }

    private function baseInventoryQuery()
    {
        return Inventory::query()
            ->select('inventory.*')
            ->join('product_variants', 'inventory.variant_id', '=', 'product_variants.id')
            ->join('products', 'product_variants.product_id', '=', 'products.id')
            ->leftJoin('categories', 'products.category_id', '=', 'categories.id')
            ->whereNull('products.deleted_at')
            ->with(['variant.product.category', 'variant.product.images']);
    }

    private function findInventoryOrFail(int $id): Inventory
    {
        $inventory = Inventory::where('id', $id)->first();
        if (!$inventory) {
            $inventory = Inventory::where('variant_id', $id)->firstOrFail();
        }

        return $inventory;
    }
}
