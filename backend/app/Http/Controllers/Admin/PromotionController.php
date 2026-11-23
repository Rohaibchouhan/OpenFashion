<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Promotion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PromotionController extends Controller
{
    /**
     * List all promotional codes.
     */
    public function index(): JsonResponse
    {
        $promotions = Promotion::withCount('usages')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $promotions,
        ]);
    }

    /**
     * Create promotional discount code.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|unique:promotions,code',
            'title' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'discount_type' => 'required|string|in:percentage,fixed,shipping',
            'value' => 'required|numeric|min:0',
            'min_order' => 'nullable|numeric|min:0',
            'usage_limit' => 'nullable|integer|min:1',
            'starts_at' => 'nullable|date',
            'expires_at' => 'nullable|date',
        ]);

        $promo = Promotion::create([
            'code' => strtoupper($validated['code']),
            'title' => $validated['title'] ?? $validated['code'],
            'description' => $validated['description'] ?? null,
            'discount_type' => $validated['discount_type'],
            'value' => $validated['value'],
            'min_order' => $validated['min_order'] ?? 0.00,
            'usage_limit' => $validated['usage_limit'] ?? null,
            'starts_at' => $validated['starts_at'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Promotion created successfully.',
            'promotion' => $promo,
        ], 201);
    }

    /**
     * Toggle promotion active state.
     */
    public function toggle(int $id): JsonResponse
    {
        $promo = Promotion::findOrFail($id);
        $promo->update(['is_active' => !$promo->is_active]);

        return response()->json([
            'success' => true,
            'message' => 'Promotion status updated.',
            'is_active' => $promo->is_active,
        ]);
    }

    /**
     * Delete promotion.
     */
    public function destroy(int $id): JsonResponse
    {
        Promotion::findOrFail($id)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Promotion deleted successfully.',
        ]);
    }
}
