<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ProductResource;
use App\Services\WishlistService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WishlistV1Controller extends Controller
{
    public function __construct(protected WishlistService $wishlistService) {}

    public function index(Request $request): JsonResponse
    {
        $products = $this->wishlistService->getActiveProducts($request->user());

        return ApiResponse::success([
            'items' => $products->map(fn ($p) => (new ProductResource($p))->toArray($request))->values(),
            'count' => $products->count(),
        ], 'Wishlist retrieved successfully.');
    }

    public function addItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => 'required|string|max:100',
        ]);

        $result = $this->wishlistService->addItem($request->user(), $validated['product_id']);
        $products = $result['products'];

        return ApiResponse::success([
            'added' => $result['added'],
            'items' => $products->map(fn ($p) => (new ProductResource($p))->toArray($request))->values(),
            'count' => $products->count(),
        ], $result['added'] ? 'Product added to wishlist.' : 'Product is already in wishlist.', $result['added'] ? 201 : 200);
    }

    public function removeItem(Request $request, string $productId): JsonResponse
    {
        $products = $this->wishlistService->removeItem($request->user(), $productId);

        return ApiResponse::success([
            'items' => $products->map(fn ($p) => (new ProductResource($p))->toArray($request))->values(),
            'count' => $products->count(),
        ], 'Product removed from wishlist.');
    }

    public function clear(Request $request): JsonResponse
    {
        $this->wishlistService->clear($request->user());

        return ApiResponse::success([
            'items' => [],
            'count' => 0,
        ], 'Wishlist cleared.');
    }

    public function sync(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_ids' => 'present|array|max:100',
            'product_ids.*' => 'string|max:100',
        ]);

        $result = $this->wishlistService->syncItems($request->user(), $validated['product_ids']);
        $products = $result['products'];

        return ApiResponse::success([
            'items' => $products->map(fn ($p) => (new ProductResource($p))->toArray($request))->values(),
            'count' => $products->count(),
            'addedCount' => $result['addedCount'],
            'skippedCount' => $result['skippedCount'],
        ], 'Wishlist synchronized successfully.');
    }

    public function status(Request $request): JsonResponse
    {
        $rawIds = $request->query('product_ids');
        $productIds = [];
        if (is_string($rawIds) && trim($rawIds) !== '') {
            $productIds = array_slice(array_filter(array_map('trim', explode(',', $rawIds))), 0, 100);
        } elseif (is_array($rawIds)) {
            $productIds = array_slice(array_filter(array_map('strval', $rawIds)), 0, 100);
        }

        $statuses = $this->wishlistService->statusMap($request->user(), $productIds);

        return ApiResponse::success([
            'statuses' => $statuses,
        ], 'Wishlist status retrieved.');
    }
}
