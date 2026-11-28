<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\Promotion;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminPromotionV1Controller extends Controller
{
    protected function transform(Promotion $promo): array
    {
        return [
            'id' => (string) $promo->id,
            'code' => $promo->code,
            'title' => $promo->title ?: $promo->code,
            'description' => $promo->description,
            'discountType' => $promo->discount_type,
            'type' => match ($promo->discount_type) {
                'fixed' => 'Fixed Amount',
                'shipping' => 'Free Shipping',
                default => 'Percentage',
            },
            'value' => (float) $promo->value,
            'minOrder' => (float) ($promo->min_order ?? 0),
            'usageLimit' => $promo->usage_limit,
            'timesUsed' => (int) ($promo->times_used ?? 0),
            'status' => $promo->is_active ? 'Active' : 'Inactive',
            'isActive' => (bool) $promo->is_active,
            'startDate' => $promo->starts_at?->toDateString(),
            'endDate' => $promo->expires_at?->toDateString(),
            'validUntil' => $promo->expires_at?->toDateString(),
            'createdAt' => $promo->created_at?->toIso8601String(),
        ];
    }

    public function index(): JsonResponse
    {
        $promos = Promotion::withCount('usages')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Promotion $p) => $this->transform($p))
            ->values();

        return ApiResponse::success(['promotions' => $promos], 'Promotions retrieved successfully.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|unique:promotions,code',
            'title' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:1000',
            'discount_type' => 'required|string|in:percentage,fixed,shipping',
            'value' => 'required|numeric|min:0',
            'min_order' => 'nullable|numeric|min:0',
            'usage_limit' => 'nullable|integer|min:1',
            'starts_at' => 'nullable|date',
            'expires_at' => 'nullable|date',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validated['discount_type'] === 'percentage' && (float) $validated['value'] > 100) {
            return ApiResponse::error('Percentage discount cannot exceed 100%.', 422);
        }

        $promo = Promotion::create([
            'code' => strtoupper(trim($validated['code'])),
            'title' => $validated['title'] ?? strtoupper(trim($validated['code'])),
            'description' => $validated['description'] ?? null,
            'discount_type' => $validated['discount_type'],
            'value' => $validated['value'],
            'min_order' => $validated['min_order'] ?? 0,
            'usage_limit' => $validated['usage_limit'] ?? null,
            'starts_at' => $validated['starts_at'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        ActivityLogger::log($request, 'promotion.created', $promo, "Created promotion {$promo->code}");

        return ApiResponse::success([
            'promotion' => $this->transform($promo),
        ], 'Promotion created successfully.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $promo = Promotion::findOrFail($id);

        $validated = $request->validate([
            'code' => "sometimes|string|max:50|unique:promotions,code,{$promo->id}",
            'title' => 'sometimes|nullable|string|max:255',
            'description' => 'sometimes|nullable|string|max:1000',
            'discount_type' => 'sometimes|string|in:percentage,fixed,shipping',
            'value' => 'sometimes|numeric|min:0',
            'min_order' => 'sometimes|nullable|numeric|min:0',
            'usage_limit' => 'sometimes|nullable|integer|min:1',
            'starts_at' => 'sometimes|nullable|date',
            'expires_at' => 'sometimes|nullable|date',
            'is_active' => 'sometimes|boolean',
        ]);

        if (isset($validated['code'])) {
            $validated['code'] = strtoupper(trim($validated['code']));
        }

        $promo->update($validated);
        ActivityLogger::log($request, 'promotion.updated', $promo, "Updated promotion {$promo->code}");

        return ApiResponse::success([
            'promotion' => $this->transform($promo->fresh()),
        ], 'Promotion updated successfully.');
    }

    public function toggle(Request $request, int $id): JsonResponse
    {
        $promo = Promotion::findOrFail($id);
        $promo->update(['is_active' => !$promo->is_active]);

        ActivityLogger::log($request, 'promotion.toggled', $promo, "Toggled promotion {$promo->code}");

        return ApiResponse::success([
            'promotion' => $this->transform($promo->fresh()),
        ], 'Promotion status updated.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $promo = Promotion::findOrFail($id);
        $code = $promo->code;
        $promo->delete();

        ActivityLogger::log($request, 'promotion.deleted', null, "Deleted promotion {$code}");

        return ApiResponse::success([], 'Promotion deleted successfully.');
    }
}
