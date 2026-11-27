<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\CategoryResource;
use App\Models\Category;
use Illuminate\Http\JsonResponse;

class CategoryCatalogController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::with(['subcategories', 'children'])
            ->withCount(['products' => fn ($q) => $q->where('status', 'active')])
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        return ApiResponse::success(
            CategoryResource::collection($categories),
            'Categories retrieved successfully.'
        );
    }

    public function show(string $slug): JsonResponse
    {
        $category = Category::with(['subcategories', 'children'])
            ->withCount(['products' => fn ($q) => $q->where('status', 'active')])
            ->where('is_active', true)
            ->where('slug', $slug)
            ->firstOrFail();

        return ApiResponse::success([
            'category' => new CategoryResource($category),
        ], 'Category retrieved successfully.');
    }
}
