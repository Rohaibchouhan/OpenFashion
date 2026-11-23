<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    /**
     * List products for admin table.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Product::with(['category', 'subcategory', 'images', 'variants']);

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('id', 'like', "%{$search}%")
                  ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category')) {
            $query->where('category_id', $request->query('category'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $paginated = $query->orderBy('created_at', 'desc')->paginate($perPage);

        $items = collect($paginated->items())->map(function ($p) {
            return [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'category' => $p->category_id,
                'categoryName' => $p->category?->name ?? ucfirst($p->category_id),
                'gender' => $p->gender,
                'price' => (float) $p->price,
                'originalPrice' => $p->original_price ? (float) $p->original_price : null,
                'discount' => $p->discount,
                'rating' => (float) $p->rating,
                'reviewCount' => $p->review_count,
                'status' => $p->status,
                'variationType' => $p->variation_type,
                'variantsCount' => $p->variants->count(),
                'totalStock' => $p->total_stock,
                'availableStock' => $p->available_stock,
                'image' => $p->images->first()?->image_url,
                'createdAt' => $p->created_at->format('M d, Y'),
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
     * Store new product with images and variants.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'category_id' => 'required|string|exists:categories,id',
            'subcategory_id' => 'nullable|string',
            'gender' => 'required|string|in:men,women,unisex',
            'price' => 'required|numeric|min:0',
            'original_price' => 'nullable|numeric|min:0',
            'short_description' => 'nullable|string',
            'description' => 'nullable|string',
            'details' => 'nullable|array',
            'variation_type' => 'required|string|in:none,color,size,color_size',
            'badge' => 'nullable|string|max:50',
            'is_featured' => 'boolean',
            'is_new_arrival' => 'boolean',
            'is_bestseller' => 'boolean',
            'images' => 'nullable|array',
            'images.*' => 'string|url',
            'variants' => 'nullable|array',
            'variants.*.sku' => 'required|string|distinct|unique:product_variants,sku',
            'variants.*.color' => 'nullable|string',
            'variants.*.size' => 'nullable|string',
            'variants.*.price' => 'nullable|numeric|min:0',
            'variants.*.stock' => 'required|integer|min:0',
        ]);

        return DB::transaction(function () use ($validated, $request) {
            $slug = Str::slug($validated['name']);
            $count = Product::where('slug', 'like', "{$slug}%")->count();
            if ($count > 0) {
                $slug .= '-' . ($count + 1);
            }

            $productId = 'prod-' . str_pad((Product::count() + 1), 2, '0', STR_PAD_LEFT);

            $product = Product::create([
                'id' => $productId,
                'slug' => $slug,
                'name' => $validated['name'],
                'category_id' => $validated['category_id'],
                'subcategory_id' => $validated['subcategory_id'] ?? null,
                'gender' => $validated['gender'],
                'price' => $validated['price'],
                'original_price' => $validated['original_price'] ?? null,
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'details' => $validated['details'] ?? [],
                'variation_type' => $validated['variation_type'],
                'badge' => $validated['badge'] ?? null,
                'is_featured' => $validated['is_featured'] ?? false,
                'is_new_arrival' => $validated['is_new_arrival'] ?? true,
                'is_bestseller' => $validated['is_bestseller'] ?? false,
                'status' => 'active',
            ]);

            // Save images
            if (!empty($validated['images'])) {
                foreach ($validated['images'] as $idx => $imgUrl) {
                    ProductImage::create([
                        'product_id' => $product->id,
                        'image_url' => $imgUrl,
                        'sort_order' => $idx,
                        'is_primary' => $idx === 0,
                    ]);
                }
            }

            // Save variants
            if (!empty($validated['variants'])) {
                foreach ($validated['variants'] as $v) {
                    $variant = ProductVariant::create([
                        'product_id' => $product->id,
                        'sku' => $v['sku'],
                        'color' => $v['color'] ?? null,
                        'size' => $v['size'] ?? null,
                        'price' => $v['price'] ?? $product->price,
                        'original_price' => $product->original_price,
                        'stock' => (int) $v['stock'],
                        'is_active' => true,
                    ]);

                    InventoryMovement::create([
                        'variant_id' => $variant->id,
                        'type' => 'addition',
                        'quantity' => $variant->stock,
                        'stock_before' => 0,
                        'stock_after' => $variant->stock,
                        'reference_type' => 'product_creation',
                        'reference_id' => $product->id,
                        'notes' => 'Product initial stock creation',
                        'user_id' => $request->user()->id,
                    ]);
                }
            } else {
                // Default variant for variation_type = 'none'
                $defVariant = ProductVariant::create([
                    'product_id' => $product->id,
                    'sku' => 'VEL-' . strtoupper(Str::random(6)),
                    'price' => $product->price,
                    'original_price' => $product->original_price,
                    'stock' => 10,
                    'is_active' => true,
                ]);

                InventoryMovement::create([
                    'variant_id' => $defVariant->id,
                    'type' => 'addition',
                    'quantity' => 10,
                    'stock_before' => 0,
                    'stock_after' => 10,
                    'reference_type' => 'product_creation',
                    'reference_id' => $product->id,
                    'notes' => 'Product initial standard stock',
                    'user_id' => $request->user()->id,
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Product created successfully.',
                'product' => $product->load(['images', 'variants']),
            ], 201);
        });
    }

    /**
     * Show product for editing.
     */
    public function show(string $id): JsonResponse
    {
        $product = Product::with(['category', 'subcategory', 'images', 'variants'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'product' => $product,
        ]);
    }

    /**
     * Update product details.
     */
    public function update(Request $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'category_id' => 'sometimes|required|string|exists:categories,id',
            'subcategory_id' => 'nullable|string',
            'gender' => 'sometimes|required|string|in:men,women,unisex',
            'price' => 'sometimes|required|numeric|min:0',
            'original_price' => 'nullable|numeric|min:0',
            'short_description' => 'nullable|string',
            'description' => 'nullable|string',
            'details' => 'nullable|array',
            'status' => 'sometimes|required|string|in:active,draft,archived',
            'badge' => 'nullable|string|max:50',
            'is_featured' => 'boolean',
            'is_new_arrival' => 'boolean',
            'is_bestseller' => 'boolean',
        ]);

        $product->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Product updated successfully.',
            'product' => $product->load(['images', 'variants']),
        ]);
    }

    /**
     * Archive or delete product.
     */
    public function destroy(string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $product->update(['status' => 'archived']);

        return response()->json([
            'success' => true,
            'message' => 'Product archived successfully.',
        ]);
    }
}
