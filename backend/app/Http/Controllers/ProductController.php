<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * List products with filtering, search, sorting, and pagination.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Product::with(['category', 'subcategory', 'images', 'variants'])
            ->where('status', 'active');

        // Category filter
        if ($request->filled('category')) {
            $cat = $request->query('category');
            $query->where('category_id', $cat);
        }

        // Subcategory filter
        if ($request->filled('subcategory')) {
            $sub = $request->query('subcategory');
            $query->where(function ($q) use ($sub) {
                $q->where('subcategory_id', $sub)
                  ->orWhere('subcategory_id', 'like', "%-{$sub}");
            });
        }

        // Gender filter
        if ($request->filled('gender')) {
            $query->where('gender', $request->query('gender'));
        }

        // Price range
        if ($request->filled('min_price')) {
            $query->where('price', '>=', (float) $request->query('min_price'));
        }
        if ($request->filled('max_price')) {
            $query->where('price', '<=', (float) $request->query('max_price'));
        }

        // Search query
        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('short_description', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Flags
        if ($request->boolean('featured')) {
            $query->where('is_featured', true);
        }
        if ($request->boolean('new_arrival')) {
            $query->where('is_new_arrival', true);
        }
        if ($request->boolean('bestseller')) {
            $query->where('is_bestseller', true);
        }
        if ($request->boolean('sale')) {
            $query->where('is_sale', true);
        }

        // Sorting
        $sort = $request->query('sort', 'newest');
        switch ($sort) {
            case 'price-asc':
                $query->orderBy('price', 'asc');
                break;
            case 'price-desc':
                $query->orderBy('price', 'desc');
                break;
            case 'rating':
                $query->orderBy('rating', 'desc');
                break;
            case 'bestselling':
                $query->orderBy('is_bestseller', 'desc')->orderBy('review_count', 'desc');
                break;
            case 'newest':
            default:
                $query->orderBy('is_new_arrival', 'desc')->orderBy('created_at', 'desc');
                break;
        }

        $perPage = max(1, min(100, (int) $request->query('per_page', 24)));
        $paginated = $query->paginate($perPage);

        $items = collect($paginated->items())->map(fn($p) => $this->transformProduct($p));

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
     * Show product by slug or ID.
     */
    public function show(string $idOrSlug): JsonResponse
    {
        $product = Product::with(['category', 'subcategory', 'images', 'variants', 'reviews'])
            ->where('status', 'active')
            ->where(function ($q) use ($idOrSlug) {
                $q->where('id', $idOrSlug)->orWhere('slug', $idOrSlug);
            })
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'product' => $this->transformProduct($product, true),
        ]);
    }

    /**
     * Get featured products.
     */
    public function featured(): JsonResponse
    {
        $products = Product::with(['images', 'variants'])
            ->where('status', 'active')
            ->where('is_featured', true)
            ->take(8)
            ->get()
            ->map(fn($p) => $this->transformProduct($p));

        return response()->json(['success' => true, 'data' => $products]);
    }

    /**
     * Get new arrivals.
     */
    public function newArrivals(): JsonResponse
    {
        $products = Product::with(['images', 'variants'])
            ->where('status', 'active')
            ->where('is_new_arrival', true)
            ->take(8)
            ->get()
            ->map(fn($p) => $this->transformProduct($p));

        return response()->json(['success' => true, 'data' => $products]);
    }

    /**
     * Transform Eloquent Product model into frontend JSON structure.
     */
    protected function transformProduct(Product $p, bool $includeDetails = false): array
    {
        $variants = $p->variants;
        $images = $p->images->pluck('image_url')->toArray();

        // Unique colors from variants
        $colors = $variants->whereNotNull('color')->unique('color')->map(function ($v) use ($p) {
            $matchingImg = $p->images->firstWhere('color_code', strtolower($v->color));
            return [
                'name' => $v->color,
                'hex' => $v->color_hex ?: '#C19A6B',
                'code' => $v->color_code ?: strtolower($v->color),
                'image' => $matchingImg?->image_url ?? $p->images->first()?->image_url,
            ];
        })->values()->toArray();

        // Unique sizes from variants
        $sizes = $variants->whereNotNull('size')->pluck('size')->unique()->values()->toArray();

        $data = [
            'id' => $p->id,
            'slug' => $p->slug,
            'name' => $p->name,
            'category' => $p->category_id,
            'categoryName' => $p->category?->name ?? ucfirst($p->category_id),
            'subcategory' => $p->subcategory_id,
            'gender' => $p->gender,
            'price' => (float) $p->price,
            'originalPrice' => $p->original_price ? (float) $p->original_price : null,
            'discount' => $p->discount,
            'rating' => (float) $p->rating,
            'reviewCount' => $p->review_count,
            'isFeatured' => (bool) $p->is_featured,
            'isNewArrival' => (bool) $p->is_new_arrival,
            'isBestSeller' => (bool) $p->is_bestseller,
            'isSale' => (bool) $p->is_sale,
            'badge' => $p->badge,
            'shortDescription' => $p->short_description,
            'description' => $p->description,
            'variationType' => $p->variation_type,
            'colors' => $colors,
            'sizes' => $sizes,
            'images' => $images,
            'totalStock' => $p->total_stock,
            'availableStock' => $p->available_stock,
            'variants' => $variants->map(fn($v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'color' => $v->color,
                'size' => $v->size,
                'price' => (float) $v->price,
                'originalPrice' => $v->original_price ? (float) $v->original_price : null,
                'stock' => $v->stock,
                'availableStock' => $v->available_stock,
                'isActive' => (bool) $v->is_active,
            ])->toArray(),
        ];

        if ($includeDetails) {
            $data['details'] = $p->details ?? [];
            $data['reviews'] = $p->reviews->map(fn($r) => [
                'id' => $r->id,
                'authorName' => $r->author_name,
                'rating' => $r->rating,
                'title' => $r->title,
                'content' => $r->content,
                'isVerifiedPurchase' => (bool) $r->is_verified_purchase,
                'helpfulCount' => $r->helpful_count,
                'createdAt' => $r->created_at->format('M d, Y'),
            ]);
        }

        return $data;
    }
}
