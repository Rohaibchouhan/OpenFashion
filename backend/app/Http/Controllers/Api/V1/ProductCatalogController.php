<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\CatalogFilterRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ProductCatalogController extends Controller
{
    public function index(CatalogFilterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $query = Product::query()
            ->with(['category', 'subcategory', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')])
            ->where('status', 'active');

        if (!empty($validated['category']) && $validated['category'] !== 'all') {
            $cat = strtolower($validated['category']);
            if (in_array($cat, ['men', 'women'], true)) {
                $query->where(function ($q) use ($cat) {
                    $q->where('category_id', $cat)
                        ->orWhere('gender', $cat)
                        ->orWhere('gender', 'unisex');
                });
            } else {
                $query->where('category_id', $cat);
            }
        }

        if (!empty($validated['subcategory']) && $validated['subcategory'] !== 'all') {
            $sub = $validated['subcategory'];
            $query->where(function ($q) use ($sub) {
                $q->where('subcategory_id', $sub)
                    ->orWhere('subcategory_id', 'like', "%-{$sub}");
            });
        }

        if (!empty($validated['gender']) && $validated['gender'] !== 'all') {
            $gender = strtolower($validated['gender']);
            if ($gender === 'unisex') {
                $query->where('gender', 'unisex');
            } else {
                $query->whereIn('gender', [$gender, 'unisex']);
            }
        }

        if (isset($validated['min_price'])) {
            $minPrice = (float) $validated['min_price'];
            $query->whereRaw('COALESCE(sale_price, price) >= ?', [$minPrice]);
        }

        if (isset($validated['max_price'])) {
            $maxPrice = (float) $validated['max_price'];
            $query->whereRaw('COALESCE(sale_price, price) <= ?', [$maxPrice]);
        }

        $rawColors = $validated['colors'] ?? $validated['color'] ?? null;
        if (!empty($rawColors)) {
            $colors = array_values(array_filter(array_map(fn ($c) => strtolower(trim($c)), explode(',', $rawColors))));
            if (!empty($colors)) {
                $query->whereHas('variants', function ($vq) use ($colors) {
                    $vq->where('is_active', true)
                        ->whereIn(DB::raw('LOWER(color)'), $colors);
                });
            }
        }

        $rawSizes = $validated['sizes'] ?? $validated['size'] ?? null;
        if (!empty($rawSizes)) {
            $sizes = array_values(array_filter(array_map(fn ($s) => strtolower(trim($s)), explode(',', $rawSizes))));
            if (!empty($sizes)) {
                $query->whereHas('variants', function ($vq) use ($sizes) {
                    $vq->where('is_active', true)
                        ->where(function ($sq) use ($sizes) {
                            foreach ($sizes as $sz) {
                                $sq->orWhereRaw('LOWER(size) = ?', [$sz])
                                    ->orWhereRaw('LOWER(size) LIKE ?', ["%/ {$sz}"])
                                    ->orWhereRaw('LOWER(size) LIKE ?', ["{$sz} /%"]);
                            }
                        });
                });
            }
        }

        if ($request->boolean('in_stock') || $request->boolean('available')) {
            $query->whereHas('variants', function ($vq) {
                $vq->where('is_active', true)
                    ->whereRaw('(stock - reserved_stock - damaged_stock) > 0');
            });
        }

        if (!empty($validated['search'])) {
            $search = trim($validated['search']);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('short_description', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('material', 'like', "%{$search}%")
                    ->orWhereHas('variants', fn ($vq) => $vq->where('sku', 'like', "%{$search}%"));
            });
        }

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
            $query->where(function ($q) {
                $q->where('is_sale', true)
                    ->orWhereNotNull('sale_price');
            });
        }

        $sort = $validated['sort'] ?? 'newest';
        match ($sort) {
            'price-asc', 'price-low' => $query->orderByRaw('COALESCE(sale_price, price) ASC'),
            'price-desc', 'price-high' => $query->orderByRaw('COALESCE(sale_price, price) DESC'),
            'rating' => $query->orderBy('rating', 'desc'),
            'popular', 'bestselling' => $query->orderBy('is_bestseller', 'desc')->orderBy('review_count', 'desc'),
            'featured' => $query->orderBy('is_featured', 'desc')->orderBy('created_at', 'desc'),
            'name' => $query->orderBy('name', 'asc'),
            default => $query->orderBy('is_new_arrival', 'desc')->orderBy('created_at', 'desc'),
        };

        $perPage = (int) ($validated['per_page'] ?? 24);
        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Product $p) => (new ProductResource($p))->toArray($request))
            ->values();

        return ApiResponse::success($items, 'Products retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function featured(): JsonResponse
    {
        $products = Product::with(['category', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')])
            ->where('status', 'active')
            ->where('is_featured', true)
            ->orderByDesc('created_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->toArray(request()));

        return ApiResponse::success($products, 'Featured products retrieved successfully.');
    }

    public function newArrivals(): JsonResponse
    {
        $products = Product::with(['category', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')])
            ->where('status', 'active')
            ->where('is_new_arrival', true)
            ->orderByDesc('created_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->toArray(request()));

        return ApiResponse::success($products, 'New arrivals retrieved successfully.');
    }

    public function bestSellers(): JsonResponse
    {
        $products = Product::with(['category', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')])
            ->where('status', 'active')
            ->where('is_bestseller', true)
            ->orderByDesc('review_count')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->toArray(request()));

        return ApiResponse::success($products, 'Bestsellers retrieved successfully.');
    }

    public function show(string $slugOrId): JsonResponse
    {
        $product = Product::with([
            'category',
            'subcategory',
            'images',
            'variants' => fn ($q) => $q->where('is_active', true)->with('inventory'),
            'reviews',
        ])
            ->where('status', 'active')
            ->where(function ($q) use ($slugOrId) {
                $q->where('slug', $slugOrId)->orWhere('id', $slugOrId);
            })
            ->firstOrFail();

        $related = Product::with(['category', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')])
            ->where('status', 'active')
            ->where('id', '!=', $product->id)
            ->where(function ($q) use ($product) {
                $q->where('category_id', $product->category_id)
                    ->orWhere('gender', $product->gender);
            })
            ->take(4)
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->toArray(request()))
            ->values();

        return ApiResponse::success([
            'product' => (new ProductResource($product, includeDetails: true))->toArray(request()),
            'relatedProducts' => $related,
        ], 'Product retrieved successfully.');
    }
}
