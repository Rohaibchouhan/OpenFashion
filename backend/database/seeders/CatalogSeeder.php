<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductAttribute;
use App\Models\ProductAttributeValue;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Subcategory;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $dataPath = database_path('data');
        $adminUser = User::where('email', env('VELORA_ADMIN_EMAIL', 'admin@velora.com'))->first();

        // 1. Seed Base Product Attributes
        $colorAttr = ProductAttribute::updateOrCreate(
            ['slug' => 'color'],
            ['name' => 'Color', 'type' => 'color', 'is_filterable' => true, 'sort_order' => 1]
        );
        $sizeAttr = ProductAttribute::updateOrCreate(
            ['slug' => 'size'],
            ['name' => 'Size', 'type' => 'size', 'is_filterable' => true, 'sort_order' => 2]
        );
        ProductAttribute::updateOrCreate(
            ['slug' => 'material'],
            ['name' => 'Material', 'type' => 'select', 'is_filterable' => true, 'sort_order' => 3]
        );

        // 2. Seed Categories & Subcategories
        if (file_exists("$dataPath/categories.json")) {
            $categoriesData = json_decode(file_get_contents("$dataPath/categories.json"), true) ?? [];
            foreach ($categoriesData as $catIndex => $c) {
                $category = Category::updateOrCreate(
                    ['id' => $c['id']],
                    [
                        'slug' => $c['slug'],
                        'name' => $c['name'],
                        'short_name' => $c['shortName'] ?? null,
                        'description' => $c['description'] ?? null,
                        'image' => $c['image'] ?? null,
                        'badge' => $c['badge'] ?? null,
                        'is_active' => true,
                        'sort_order' => $catIndex,
                    ]
                );

                if (!empty($c['subcategories'])) {
                    foreach ($c['subcategories'] as $subIndex => $sub) {
                        Subcategory::updateOrCreate(
                            ['id' => $c['id'] . '-' . $sub['id']],
                            [
                                'category_id' => $category->id,
                                'slug' => $sub['slug'],
                                'name' => $sub['name'],
                                'is_active' => true,
                                'sort_order' => $subIndex,
                            ]
                        );
                    }
                }
            }
        }

        // Ensure core Men's, Women's, Unisex, Clothing, Footwear, and Accessories categories exist
        $requiredCategories = [
            [
                'id' => 'clothing',
                'slug' => 'clothing',
                'name' => 'Clothing',
                'short_name' => 'Clothing',
                'description' => 'Tailored apparel, outerwear, knitwear, and everyday garments.',
                'is_active' => true,
                'sort_order' => 4,
            ],
            [
                'id' => 'unisex',
                'slug' => 'unisex',
                'name' => 'Unisex Collection',
                'short_name' => 'Unisex',
                'description' => 'Gender-neutral essentials, relaxed outerwear, and minimalist silhouettes.',
                'is_active' => true,
                'sort_order' => 5,
            ],
        ];

        foreach ($requiredCategories as $cat) {
            Category::updateOrCreate(['id' => $cat['id']], $cat);
        }

        // 3. Seed Sample Products, Images, Variants & Inventory
        if (file_exists("$dataPath/products.json")) {
            $productsData = json_decode(file_get_contents("$dataPath/products.json"), true) ?? [];
            foreach ($productsData as $p) {
                $product = Product::updateOrCreate(
                    ['id' => $p['id']],
                    [
                        'slug' => $p['slug'],
                        'name' => $p['name'],
                        'category_id' => $p['category'],
                        'subcategory_id' => !empty($p['subcategory']) ? ($p['category'] . '-' . $p['subcategory']) : null,
                        'gender' => $p['gender'] ?? 'unisex',
                        'price' => (float) $p['price'],
                        'original_price' => !empty($p['originalPrice']) ? (float) $p['originalPrice'] : null,
                        'discount' => (int) ($p['discount'] ?? 0),
                        'rating' => (float) ($p['rating'] ?? 5.0),
                        'review_count' => (int) ($p['reviewCount'] ?? 0),
                        'is_featured' => (bool) ($p['isFeatured'] ?? false),
                        'is_new_arrival' => (bool) ($p['isNewArrival'] ?? false),
                        'is_bestseller' => (bool) ($p['isBestSeller'] ?? false),
                        'is_sale' => (bool) ($p['isSale'] ?? false),
                        'badge' => $p['badge'] ?? null,
                        'short_description' => $p['shortDescription'] ?? null,
                        'description' => $p['description'] ?? null,
                        'details' => $p['details'] ?? [],
                        'variation_type' => $p['variationType'] ?? 'none',
                        'status' => 'active',
                    ]
                );

                if (!empty($p['images'])) {
                    foreach ($p['images'] as $imgIndex => $imgUrl) {
                        ProductImage::updateOrCreate(
                            ['product_id' => $product->id, 'image_url' => $imgUrl],
                            ['sort_order' => $imgIndex, 'is_primary' => $imgIndex === 0]
                        );
                    }
                }

                $variantsInput = !empty($p['variants']) ? $p['variants'] : [[
                    'sku' => 'VEL-' . strtoupper(str_replace('prod-', '', $product->id)) . '-STD',
                    'price' => $product->price,
                    'originalPrice' => $product->original_price,
                    'stock' => 15,
                ]];

                foreach ($variantsInput as $v) {
                    $variant = ProductVariant::firstOrCreate(
                        ['sku' => $v['sku']],
                        [
                            'product_id' => $product->id,
                            'color' => $v['color'] ?? null,
                            'size' => $v['size'] ?? null,
                            'price' => (float) ($v['price'] ?? $product->price),
                            'original_price' => !empty($v['originalPrice']) ? (float) $v['originalPrice'] : $product->original_price,
                            'stock' => (int) ($v['stock'] ?? 10),
                            'reserved_stock' => 0,
                            'is_active' => true,
                        ]
                    );

                    // Link dynamic attribute values
                    $attrValueIds = [];
                    if (!empty($variant->color)) {
                        $colorVal = ProductAttributeValue::firstOrCreate(
                            ['attribute_id' => $colorAttr->id, 'slug' => Str::slug($variant->color)],
                            ['value' => $variant->color, 'meta' => $variant->color_hex]
                        );
                        $attrValueIds[] = $colorVal->id;
                    }
                    if (!empty($variant->size)) {
                        $sizeVal = ProductAttributeValue::firstOrCreate(
                            ['attribute_id' => $sizeAttr->id, 'slug' => Str::slug($variant->size)],
                            ['value' => $variant->size]
                        );
                        $attrValueIds[] = $sizeVal->id;
                    }
                    if (!empty($attrValueIds)) {
                        $variant->attributeValues()->syncWithoutDetaching($attrValueIds);
                    }

                    Inventory::firstOrCreate(
                        ['variant_id' => $variant->id],
                        [
                            'low_stock_threshold' => 5,
                            'reorder_point' => 10,
                            'warehouse_location' => 'MAIN-ATELIER',
                        ]
                    );

                    if (!$variant->inventoryMovements()->exists()) {
                        InventoryMovement::create([
                            'variant_id' => $variant->id,
                            'type' => 'addition',
                            'quantity' => $variant->stock,
                            'stock_before' => 0,
                            'stock_after' => $variant->stock,
                            'reference_type' => 'initial_intake',
                            'reference_id' => 'INIT-' . $variant->sku,
                            'notes' => 'Initial workshop inventory receipt',
                            'user_id' => $adminUser?->id,
                        ]);
                    }
                }
            }
        }
    }
}
