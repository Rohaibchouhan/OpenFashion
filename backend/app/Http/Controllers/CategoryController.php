<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    /**
     * List all categories with subcategories and active product counts.
     */
    public function index(): JsonResponse
    {
        $categories = Category::with(['subcategories'])
            ->withCount(['products' => function ($q) {
                $q->where('status', 'active');
            }])
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $data = $categories->map(function ($c) {
            return [
                'id' => $c->id,
                'slug' => $c->slug,
                'name' => $c->name,
                'shortName' => $c->short_name ?: $c->name,
                'description' => $c->description,
                'image' => $c->image,
                'badge' => $c->badge,
                'itemCount' => $c->products_count,
                'subcategories' => $c->subcategories->map(fn($s) => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'slug' => $s->slug,
                ]),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * Show single category by slug.
     */
    public function show(string $slug): JsonResponse
    {
        $category = Category::with('subcategories')
            ->withCount('products')
            ->where('slug', $slug)
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'category' => $category,
        ]);
    }
}
