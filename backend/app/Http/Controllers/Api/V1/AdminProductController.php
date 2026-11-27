<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreProductImageRequest;
use App\Http\Requests\Api\V1\StoreProductRequest;
use App\Http\Requests\Api\V1\StoreVariantRequest;
use App\Http\Requests\Api\V1\UpdateProductRequest;
use App\Http\Requests\Api\V1\UpdateVariantRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ProductResource;
use App\Models\Inventory;
use App\Models\Product;
use App\Models\ProductAttribute;
use App\Models\ProductAttributeValue;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Services\ActivityLogger;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminProductController extends Controller
{
    public function __construct(protected InventoryService $inventoryService) {}

    public function index(Request $request): JsonResponse
    {
        $query = Product::with(['category', 'subcategory', 'images', 'variants.inventory']);

        if ($request->boolean('include_deleted')) {
            $query->withTrashed();
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('id', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%");
            });
        }

        if ($category = $request->query('category')) {
            if (strtoupper($category) !== 'ALL') {
                $query->where('category_id', $category);
            }
        }

        if ($gender = $request->query('gender')) {
            if (strtoupper($gender) !== 'ALL') {
                $query->where('gender', strtolower($gender));
            }
        }

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', strtolower($status));
            }
        }

        $sort = (string) $request->query('sort', 'newest');
        match ($sort) {
            'name' => $query->orderBy('name', 'asc'),
            'price-low' => $query->orderByRaw('COALESCE(sale_price, price) ASC'),
            'price-high' => $query->orderByRaw('COALESCE(sale_price, price) DESC'),
            default => $query->orderBy('created_at', 'desc'),
        };

        $perPage = min(100, max(1, (int) $request->query('per_page', 50)));
        $paginator = $query->paginate($perPage);

        $items = collect($paginator->items())
            ->map(fn (Product $p) => (new ProductResource($p, includeDetails: false, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'products' => $items,
        ], 'Admin products retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $actorId = $request->user()?->id;

        $product = DB::transaction(function () use ($validated, $actorId) {
            $baseSlug = Str::slug($validated['slug'] ?? $validated['name']);
            $slug = $baseSlug ?: 'product-' . Str::lower(Str::random(6));
            $counter = 1;
            while (Product::withTrashed()->where('slug', $slug)->exists()) {
                $slug = "{$baseSlug}-" . (++$counter);
            }

            $productId = 'prod-' . Str::lower(Str::random(8));
            $status = strtolower((string) ($validated['status'] ?? 'active'));
            $regularPrice = (float) $validated['price'];
            $salePrice = isset($validated['sale_price']) ? (float) $validated['sale_price'] : null;

            $product = Product::create([
                'id' => $productId,
                'slug' => $slug,
                'sku' => $validated['sku'] ?? null,
                'name' => $validated['name'],
                'brand' => $validated['brand'] ?? null,
                'category_id' => $validated['category_id'],
                'subcategory_id' => $validated['subcategory_id'] ?? null,
                'gender' => $validated['gender'],
                'price' => $regularPrice,
                'sale_price' => $salePrice,
                'original_price' => $validated['original_price'] ?? null,
                'cost_price' => $validated['cost_price'] ?? null,
                'discount' => ($salePrice !== null && $regularPrice > 0 && $salePrice < $regularPrice)
                    ? (int) round((($regularPrice - $salePrice) / $regularPrice) * 100)
                    : 0,
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'details' => $validated['details'] ?? [],
                'material' => $validated['material'] ?? null,
                'fit' => $validated['fit'] ?? null,
                'pattern' => $validated['pattern'] ?? null,
                'season' => $validated['season'] ?? null,
                'care' => $validated['care'] ?? [],
                'variation_type' => $validated['variation_type'] ?? $this->inferVariationType($validated['variants'] ?? []),
                'badge' => $validated['badge'] ?? null,
                'is_featured' => (bool) ($validated['is_featured'] ?? false),
                'is_new_arrival' => (bool) ($validated['is_new_arrival'] ?? true),
                'is_bestseller' => (bool) ($validated['is_bestseller'] ?? false),
                'is_sale' => $salePrice !== null && $salePrice < $regularPrice,
                'status' => $status,
            ]);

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

            if (!empty($validated['variants'])) {
                foreach ($validated['variants'] as $v) {
                    $variant = ProductVariant::create([
                        'product_id' => $product->id,
                        'sku' => $v['sku'],
                        'color' => $v['color'] ?? null,
                        'color_code' => $v['color_code'] ?? (!empty($v['color']) ? Str::slug($v['color']) : null),
                        'color_hex' => $v['color_hex'] ?? null,
                        'size' => $v['size'] ?? null,
                        'price' => (float) ($v['price'] ?? ($salePrice ?? $regularPrice)),
                        'original_price' => $v['original_price'] ?? $regularPrice,
                        'stock' => (int) ($v['stock'] ?? 0),
                        'reserved_stock' => 0,
                        'damaged_stock' => 0,
                        'incoming_stock' => 0,
                        'is_active' => $v['is_active'] ?? true,
                    ]);

                    $this->syncVariantAttributesAndInventory($variant, $actorId, $variant->stock, $v);
                }
            } else {
                // Establish authoritative default sellable SKU & inventory record for products without variants
                $baseSku = $product->sku ?: ('VEL-' . strtoupper(Str::random(8)));
                $variantSku = ProductVariant::where('sku', $baseSku)->exists()
                    ? $baseSku . '-STD'
                    : $baseSku;

                $variant = ProductVariant::create([
                    'product_id' => $product->id,
                    'sku' => $variantSku,
                    'color' => null,
                    'color_code' => null,
                    'color_hex' => null,
                    'size' => null,
                    'price' => (float) ($salePrice ?? $regularPrice),
                    'original_price' => $regularPrice,
                    'stock' => (int) ($validated['stock'] ?? 0),
                    'reserved_stock' => 0,
                    'damaged_stock' => 0,
                    'incoming_stock' => 0,
                    'is_active' => true,
                ]);

                $this->syncVariantAttributesAndInventory($variant, $actorId, $variant->stock, $validated);
            }

            return $product;
        });

        ActivityLogger::log($request, 'product.created', $product, "Created product {$product->name} ({$product->id})");

        $product->load(['category', 'subcategory', 'images', 'variants.inventory']);

        return ApiResponse::success([
            'product' => (new ProductResource($product, includeDetails: true, adminView: true))->toArray($request),
        ], 'Product created successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $product = Product::withTrashed()
            ->with(['category', 'subcategory', 'images', 'variants.inventory', 'reviews'])
            ->findOrFail($id);

        return ApiResponse::success([
            'product' => (new ProductResource($product, includeDetails: true, adminView: true))->toArray($request),
        ], 'Product retrieved successfully.');
    }

    public function update(UpdateProductRequest $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $validated = $request->validated();
        $actorId = $request->user()?->id;

        $effectiveRegularPrice = isset($validated['price']) ? (float) $validated['price'] : (float) $product->price;
        $effectiveSalePrice = array_key_exists('sale_price', $validated)
            ? ($validated['sale_price'] !== null ? (float) $validated['sale_price'] : null)
            : ($product->sale_price !== null ? (float) $product->sale_price : null);

        if ($effectiveSalePrice !== null && $effectiveSalePrice > $effectiveRegularPrice) {
            throw ValidationException::withMessages([
                'sale_price' => ['The sale price must be less than or equal to regular price.'],
            ]);
        }

        // Validate variant SKUs are unique across other products
        if (isset($validated['variants']) && is_array($validated['variants'])) {
            foreach ($validated['variants'] as $idx => $v) {
                $existingSkuQuery = ProductVariant::where('sku', $v['sku'])
                    ->where('product_id', '!=', $product->id);
                if ($existingSkuQuery->exists()) {
                    throw ValidationException::withMessages([
                        "variants.{$idx}.sku" => ["The SKU '{$v['sku']}' is already assigned to another product."],
                    ]);
                }
            }
        }

        DB::transaction(function () use ($product, $validated, $effectiveRegularPrice, $effectiveSalePrice, $actorId) {
            $updateFields = collect($validated)->only([
                'name', 'slug', 'sku', 'brand', 'category_id', 'subcategory_id',
                'gender', 'price', 'sale_price', 'original_price', 'cost_price',
                'short_description', 'description', 'details', 'material', 'fit',
                'pattern', 'season', 'care', 'variation_type', 'badge',
                'is_featured', 'is_new_arrival', 'is_bestseller',
            ])->all();

            if (isset($validated['status'])) {
                $updateFields['status'] = strtolower($validated['status']);
            }

            if (array_key_exists('sale_price', $validated) || isset($validated['price'])) {
                $updateFields['is_sale'] = $effectiveSalePrice !== null && $effectiveSalePrice < $effectiveRegularPrice;
                $updateFields['discount'] = ($effectiveSalePrice !== null && $effectiveRegularPrice > 0 && $effectiveSalePrice < $effectiveRegularPrice)
                    ? (int) round((($effectiveRegularPrice - $effectiveSalePrice) / $effectiveRegularPrice) * 100)
                    : 0;
            }

            if (!isset($updateFields['variation_type']) && isset($validated['variants'])) {
                $updateFields['variation_type'] = $this->inferVariationType($validated['variants']);
            }

            $product->update($updateFields);

            if (isset($validated['images']) && is_array($validated['images'])) {
                $existingImages = $product->images()->get()->keyBy('image_url');
                $keptUrls = $validated['images'];

                // Delete images removed from list
                foreach ($existingImages as $url => $imgModel) {
                    if (!in_array($url, $keptUrls, true)) {
                        $this->deleteStoredFile($imgModel);
                        $imgModel->delete();
                    }
                }

                foreach ($keptUrls as $idx => $url) {
                    if (isset($existingImages[$url])) {
                        $existingImages[$url]->update([
                            'sort_order' => $idx,
                            'is_primary' => $idx === 0,
                        ]);
                    } else {
                        ProductImage::create([
                            'product_id' => $product->id,
                            'image_url' => $url,
                            'sort_order' => $idx,
                            'is_primary' => $idx === 0,
                        ]);
                    }
                }
            }

            if (isset($validated['variants']) && is_array($validated['variants']) && count($validated['variants']) > 0) {
                $keptVariantIds = [];
                foreach ($validated['variants'] as $v) {
                    $existing = !empty($v['id'])
                        ? $product->variants()->find($v['id'])
                        : $product->variants()->where('sku', $v['sku'])->first();

                    if ($existing) {
                        $oldStock = (int) $existing->stock;
                        $existing->update([
                            'sku' => $v['sku'],
                            'color' => $v['color'] ?? null,
                            'color_code' => $v['color_code'] ?? (!empty($v['color']) ? Str::slug($v['color']) : null),
                            'color_hex' => $v['color_hex'] ?? null,
                            'size' => $v['size'] ?? null,
                            'price' => (float) ($v['price'] ?? ($effectiveSalePrice ?? $effectiveRegularPrice)),
                            'original_price' => $v['original_price'] ?? $effectiveRegularPrice,
                            'is_active' => $v['is_active'] ?? true,
                        ]);
                        $inv = $this->syncVariantAttributesAndInventory($existing, $actorId, null, $v);
                        if (array_key_exists('stock', $v) && (int) $v['stock'] !== $oldStock && $actorId) {
                            $this->inventoryService->applyManualAdjustment(
                                inventoryId: $inv->id,
                                adjustmentType: 'stock_correction',
                                quantity: (int) $v['stock'],
                                reason: 'Stock updated via product catalog edit',
                                notes: null,
                                userId: $actorId
                            );
                        }
                        $keptVariantIds[] = $existing->id;
                    } else {
                        $created = ProductVariant::create([
                            'product_id' => $product->id,
                            'sku' => $v['sku'],
                            'color' => $v['color'] ?? null,
                            'color_code' => $v['color_code'] ?? (!empty($v['color']) ? Str::slug($v['color']) : null),
                            'color_hex' => $v['color_hex'] ?? null,
                            'size' => $v['size'] ?? null,
                            'price' => (float) ($v['price'] ?? ($effectiveSalePrice ?? $effectiveRegularPrice)),
                            'original_price' => $v['original_price'] ?? $effectiveRegularPrice,
                            'stock' => (int) ($v['stock'] ?? 0),
                            'reserved_stock' => 0,
                            'damaged_stock' => 0,
                            'incoming_stock' => 0,
                            'is_active' => $v['is_active'] ?? true,
                        ]);
                        $this->syncVariantAttributesAndInventory($created, $actorId, $created->stock, $v);
                        $keptVariantIds[] = $created->id;
                    }
                }

                // Deactivate removed variants rather than hard-deleting so inventory & movement history stay preserved
                if (!empty($keptVariantIds)) {
                    $product->variants()->whereNotIn('id', $keptVariantIds)->update(['is_active' => false]);
                }
            } elseif (
                array_key_exists('stock', $validated) ||
                array_key_exists('low_stock_threshold', $validated)
            ) {
                // Variantless or single-item product stock synchronization
                $defaultVariant = $product->variants()->first();
                if (!$defaultVariant) {
                    $baseSku = $product->sku ?: ('VEL-' . strtoupper(Str::random(8)));
                    $variantSku = ProductVariant::where('sku', $baseSku)->exists() ? $baseSku . '-STD' : $baseSku;
                    $defaultVariant = ProductVariant::create([
                        'product_id' => $product->id,
                        'sku' => $variantSku,
                        'price' => $effectiveSalePrice ?? $effectiveRegularPrice,
                        'original_price' => $effectiveRegularPrice,
                        'stock' => (int) ($validated['stock'] ?? 0),
                        'reserved_stock' => 0,
                        'damaged_stock' => 0,
                        'incoming_stock' => 0,
                        'is_active' => true,
                    ]);
                    $this->syncVariantAttributesAndInventory($defaultVariant, $actorId, $defaultVariant->stock, $validated);
                } else {
                    $inv = $this->syncVariantAttributesAndInventory($defaultVariant, $actorId, null, $validated);
                    if (array_key_exists('stock', $validated) && (int) $validated['stock'] !== (int) $defaultVariant->stock && $actorId) {
                        $this->inventoryService->applyManualAdjustment(
                            inventoryId: $inv->id,
                            adjustmentType: 'stock_correction',
                            quantity: (int) $validated['stock'],
                            reason: 'Stock updated via product catalog edit',
                            notes: null,
                            userId: $actorId
                        );
                    }
                }
            }
        });

        ActivityLogger::log($request, 'product.updated', $product, "Updated product {$product->name} ({$product->id})");

        $product->load(['category', 'subcategory', 'images', 'variants.inventory']);

        return ApiResponse::success([
            'product' => (new ProductResource($product, includeDetails: true, adminView: true))->toArray($request),
        ], 'Product updated successfully.');
    }

    public function publish(Request $request, string $id): JsonResponse
    {
        $product = Product::withTrashed()->findOrFail($id);
        if ($product->trashed()) {
            $product->restore();
        }
        $product->update(['status' => 'active']);

        ActivityLogger::log($request, 'product.published', $product, "Published product {$product->name}");

        $product->load(['category', 'subcategory', 'images', 'variants']);

        return ApiResponse::success([
            'product' => (new ProductResource($product, adminView: true))->toArray($request),
        ], 'Product published successfully.');
    }

    public function archive(Request $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $product->update(['status' => 'archived']);

        ActivityLogger::log($request, 'product.archived', $product, "Archived product {$product->name}");

        $product->load(['category', 'subcategory', 'images', 'variants']);

        return ApiResponse::success([
            'product' => (new ProductResource($product, adminView: true))->toArray($request),
        ], 'Product archived successfully.');
    }

    public function toggleFlags(Request $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $validated = $request->validate([
            'is_featured' => ['sometimes', 'boolean'],
            'is_new_arrival' => ['sometimes', 'boolean'],
            'is_bestseller' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'string', 'in:active,draft,inactive,archived,Active,Draft,Inactive,Archived'],
        ]);

        if (isset($validated['status'])) {
            $validated['status'] = strtolower($validated['status']);
        }

        $product->update($validated);

        ActivityLogger::log($request, 'product.flags_updated', $product, "Updated visibility flags for {$product->name}");

        $product->load(['category', 'subcategory', 'images', 'variants']);

        return ApiResponse::success([
            'product' => (new ProductResource($product, adminView: true))->toArray($request),
        ], 'Product visibility updated.');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $product->update(['status' => 'archived']);
        $product->delete();

        ActivityLogger::log($request, 'product.deleted', $product, "Archived & soft-deleted product {$product->name}");

        return ApiResponse::success(null, 'Product archived and deleted safely.');
    }

    public function uploadImage(StoreProductImageRequest $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $validated = $request->validated();

        $disk = null;
        $path = null;
        $mimeType = null;
        $sizeBytes = null;

        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $disk = 'public';
            $path = $file->store("products/{$product->id}", $disk);
            $imageUrl = Storage::disk($disk)->url($path);
            $mimeType = $file->getMimeType();
            $sizeBytes = $file->getSize();
        } else {
            $imageUrl = $validated['image_url'];
        }

        $isPrimary = !empty($validated['is_primary']) || !$product->images()->exists();
        if ($isPrimary) {
            $product->images()->update(['is_primary' => false]);
        }

        $sortOrder = $validated['sort_order'] ?? (($product->images()->max('sort_order') ?? -1) + 1);

        $image = ProductImage::create([
            'product_id' => $product->id,
            'variant_id' => $validated['variant_id'] ?? null,
            'image_url' => $imageUrl,
            'disk' => $disk,
            'path' => $path,
            'mime_type' => $mimeType,
            'size_bytes' => $sizeBytes,
            'color_code' => $validated['color_code'] ?? null,
            'sort_order' => $sortOrder,
            'is_primary' => $isPrimary,
        ]);

        ActivityLogger::log($request, 'product.image_added', $product, "Added image to product {$product->name}");

        return ApiResponse::success([
            'image' => [
                'id' => $image->id,
                'url' => $image->image_url,
                'variantId' => $image->variant_id,
                'colorCode' => $image->color_code,
                'sortOrder' => $image->sort_order,
                'isPrimary' => (bool) $image->is_primary,
            ],
        ], 'Product image saved successfully.', 201);
    }

    public function deleteImage(Request $request, string $id, int $imageId): JsonResponse
    {
        $product = Product::findOrFail($id);
        $image = $product->images()->findOrFail($imageId);
        $wasPrimary = $image->is_primary;

        $this->deleteStoredFile($image);
        $image->delete();

        if ($wasPrimary) {
            $next = $product->images()->orderBy('sort_order')->first();
            if ($next) {
                $next->update(['is_primary' => true]);
            }
        }

        ActivityLogger::log($request, 'product.image_deleted', $product, "Deleted image #{$imageId} from product {$product->name}");

        return ApiResponse::success(null, 'Product image deleted successfully.');
    }

    public function storeVariant(StoreVariantRequest $request, string $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $validated = $request->validated();

        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'sku' => $validated['sku'],
            'color' => $validated['color'] ?? null,
            'color_code' => $validated['color_code'] ?? (!empty($validated['color']) ? Str::slug($validated['color']) : null),
            'color_hex' => $validated['color_hex'] ?? null,
            'size' => $validated['size'] ?? null,
            'price' => (float) ($validated['price'] ?? ($product->sale_price ?? $product->price)),
            'original_price' => $validated['original_price'] ?? $product->price,
            'stock' => (int) ($validated['stock'] ?? 0),
            'reserved_stock' => 0,
            'damaged_stock' => 0,
            'incoming_stock' => 0,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        $this->syncVariantAttributesAndInventory($variant, $request->user()?->id, $variant->stock, $validated);

        ActivityLogger::log($request, 'product.variant_created', $product, "Added variant {$variant->sku} to {$product->name}");

        return ApiResponse::success(['variant' => $variant->load('inventory')], 'Variant created successfully.', 201);
    }

    public function updateVariant(UpdateVariantRequest $request, string $id, int $variantId): JsonResponse
    {
        $product = Product::findOrFail($id);
        $variant = $product->variants()->findOrFail($variantId);
        $validated = $request->validated();
        $oldStock = (int) $variant->stock;

        $variantFields = collect($validated)->except(['stock'])->all();
        $variant->update($variantFields);
        $inv = $this->syncVariantAttributesAndInventory($variant, $request->user()?->id, null, $validated);

        if (array_key_exists('stock', $validated) && (int) $validated['stock'] !== $oldStock && $request->user()) {
            $this->inventoryService->applyManualAdjustment(
                inventoryId: $inv->id,
                adjustmentType: 'stock_correction',
                quantity: (int) $validated['stock'],
                reason: 'Stock updated via variant editor',
                notes: null,
                userId: $request->user()->id
            );
            $variant->refresh();
        }

        ActivityLogger::log($request, 'product.variant_updated', $product, "Updated variant {$variant->sku}");

        return ApiResponse::success(['variant' => $variant->load('inventory')], 'Variant updated successfully.');
    }

    public function destroyVariant(Request $request, string $id, int $variantId): JsonResponse
    {
        $product = Product::findOrFail($id);
        $variant = $product->variants()->findOrFail($variantId);

        $variant->update(['is_active' => false]);

        ActivityLogger::log($request, 'product.variant_deactivated', $product, "Deactivated variant {$variant->sku}");

        return ApiResponse::success(null, 'Variant deactivated successfully.');
    }

    private function inferVariationType(array $variants): string
    {
        if (empty($variants)) {
            return 'none';
        }
        $hasColor = collect($variants)->contains(fn ($v) => !empty($v['color']));
        $hasSize = collect($variants)->contains(fn ($v) => !empty($v['size']) && strtolower((string) $v['size']) !== 'one size');

        if ($hasColor && $hasSize) {
            return 'color_size';
        }
        if ($hasColor) {
            return 'color';
        }
        if ($hasSize) {
            return 'size';
        }
        return 'none';
    }

    private function syncVariantAttributesAndInventory(
        ProductVariant $variant,
        ?int $userId = null,
        ?int $initialStock = null,
        array $inventoryDefaults = []
    ): Inventory {
        if ($initialStock !== null) {
            $inventory = $this->inventoryService->recordInitialStock($variant, $initialStock, $userId);
        } else {
            $inventory = $this->inventoryService->ensureInventoryForVariant($variant);
        }

        $thresholdUpdates = array_intersect_key($inventoryDefaults, array_flip([
            'low_stock_threshold',
            'critical_stock_threshold',
            'reorder_point',
            'warehouse_location',
        ]));
        if (!empty($thresholdUpdates)) {
            $inventory = $this->inventoryService->updateThresholds($inventory->id, $thresholdUpdates);
        }

        $attrValueIds = [];
        if (!empty($variant->color)) {
            $colorAttr = ProductAttribute::firstOrCreate(
                ['slug' => 'color'],
                ['name' => 'Color', 'type' => 'color', 'is_filterable' => true, 'sort_order' => 1]
            );
            $colorVal = ProductAttributeValue::firstOrCreate(
                ['attribute_id' => $colorAttr->id, 'slug' => Str::slug($variant->color)],
                ['value' => $variant->color, 'meta' => $variant->color_hex]
            );
            $attrValueIds[] = $colorVal->id;
        }

        if (!empty($variant->size)) {
            $sizeAttr = ProductAttribute::firstOrCreate(
                ['slug' => 'size'],
                ['name' => 'Size', 'type' => 'size', 'is_filterable' => true, 'sort_order' => 2]
            );
            $sizeVal = ProductAttributeValue::firstOrCreate(
                ['attribute_id' => $sizeAttr->id, 'slug' => Str::slug($variant->size)],
                ['value' => $variant->size]
            );
            $attrValueIds[] = $sizeVal->id;
        }

        if (!empty($attrValueIds)) {
            $variant->attributeValues()->sync($attrValueIds);
        }

        return $inventory;
    }

    private function deleteStoredFile(ProductImage $image): void
    {
        if (!empty($image->disk) && !empty($image->path)) {
            Storage::disk($image->disk)->delete($image->path);
        }
    }
}
