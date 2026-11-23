<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\InventoryMovement;
use App\Models\ProductVariant;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    public function __construct(protected InventoryService $inventoryService) {}

    /**
     * List all inventory variants with stock and health status.
     */
    public function index(Request $request): JsonResponse
    {
        $query = ProductVariant::with(['product.images']);

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('sku', 'like', "%{$search}%")
                  ->orWhere('color', 'like', "%{$search}%")
                  ->orWhere('size', 'like', "%{$search}%")
                  ->orWhereHas('product', function ($pq) use ($search) {
                      $pq->where('name', 'like', "%{$search}%");
                  });
            });
        }

        if ($request->boolean('low_stock')) {
            $query->where('stock', '<=', 5);
        }

        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $paginated = $query->orderBy('stock', 'asc')->paginate($perPage);

        $items = collect($paginated->items())->map(function ($v) {
            $product = $v->product;
            $status = $v->stock === 0 ? 'Out of Stock' : ($v->stock <= 5 ? 'Low Stock' : 'In Stock');

            return [
                'id' => $v->id,
                'sku' => $v->sku,
                'productId' => $product?->id,
                'productName' => $product?->name ?? 'N/A',
                'category' => $product?->category_id,
                'gender' => $product?->gender,
                'color' => $v->color,
                'size' => $v->size,
                'price' => (float) $v->price,
                'stock' => $v->stock,
                'reservedStock' => $v->reserved_stock,
                'availableStock' => $v->available_stock,
                'reorderPoint' => 8,
                'status' => $status,
                'valuation' => round((float) $v->price * $v->stock, 2),
                'image' => $product?->images->first()?->image_url,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Adjust stock quantity manually with audit note.
     */
    public function adjust(Request $request, int $variantId): JsonResponse
    {
        $validated = $request->validate([
            'stock' => 'required|integer|min:0',
            'notes' => 'nullable|string|max:500',
        ]);

        $adminUser = $request->user();
        $updatedVariant = $this->inventoryService->adjustStock(
            $variantId,
            (int) $validated['stock'],
            $validated['notes'] ?? 'Manual stock adjustment by administrator',
            $adminUser->id
        );

        return response()->json([
            'success' => true,
            'message' => 'Stock adjusted successfully.',
            'variant' => [
                'id' => $updatedVariant->id,
                'sku' => $updatedVariant->sku,
                'newStock' => $updatedVariant->stock,
                'availableStock' => $updatedVariant->available_stock,
            ],
        ]);
    }

    /**
     * Get inventory movement audit history for a variant.
     */
    public function movements(int $variantId): JsonResponse
    {
        $movements = InventoryMovement::with('user')
            ->where('variant_id', $variantId)
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(fn($m) => [
                'id' => $m->id,
                'type' => $m->type,
                'quantity' => $m->quantity,
                'stockBefore' => $m->stock_before,
                'stockAfter' => $m->stock_after,
                'referenceType' => $m->reference_type,
                'referenceId' => $m->reference_id,
                'notes' => $m->notes,
                'performedBy' => $m->user?->name ?? 'System',
                'createdAt' => $m->created_at->format('M d, Y H:i'),
            ]);

        return response()->json([
            'success' => true,
            'movements' => $movements,
        ]);
    }
}
