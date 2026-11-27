<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase3CatalogTest extends TestCase
{
    public function test_admin_can_create_update_publish_archive_and_soft_delete_product(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $token = $admin->createToken('catalog_admin')->plainTextToken;

        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Atelier Merino Overshirt',
                'sku' => 'VEL-OSH-001',
                'category_id' => 'men',
                'gender' => 'men',
                'price' => 320.00,
                'sale_price' => 260.00,
                'description' => 'Tailored merino wool overshirt.',
                'status' => 'draft',
                'is_featured' => true,
                'images' => ['https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800'],
                'variants' => [
                    [
                        'sku' => 'VEL-OSH-001-BLK-M',
                        'color' => 'Black',
                        'color_hex' => '#111111',
                        'size' => 'M',
                        'stock' => 12,
                    ],
                ],
            ]);

        $create->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.product.status', 'Draft')
            ->assertJsonPath('data.product.regularPrice', 320)
            ->assertJsonPath('data.product.salePrice', 260)
            ->assertJsonPath('data.product.price', 260);

        $productId = $create->json('data.product.id');
        $slug = $create->json('data.product.slug');

        // Draft product is NOT exposed publicly
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/products/{$slug}")->assertStatus(404);

        // Publish product -> now visible publicly
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/products/{$productId}/publish")
            ->assertStatus(200)
            ->assertJsonPath('data.product.status', 'Active');

        $this->getJson("/api/v1/products/{$slug}")
            ->assertStatus(200)
            ->assertJsonPath('data.product.name', 'Atelier Merino Overshirt');

        // Update product & archive
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson("/api/v1/admin/products/{$productId}", [
                'name' => 'Atelier Merino Overshirt V2',
                'price' => 340.00,
                'sale_price' => null,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.product.name', 'Atelier Merino Overshirt V2');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/products/{$productId}/archive")
            ->assertStatus(200)
            ->assertJsonPath('data.product.status', 'Archived');

        // Soft delete preserves database row & historical order_items
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson("/api/v1/admin/products/{$productId}")
            ->assertStatus(200);

        $this->assertSoftDeleted('products', ['id' => $productId]);
        $this->assertGreaterThan(0, OrderItem::count());
    }

    public function test_invalid_sale_price_and_duplicate_sku_are_rejected(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $token = $admin->createToken('catalog_val')->plainTextToken;

        // Invalid sale price (> regular price)
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Invalid Sale Item',
                'category_id' => 'women',
                'gender' => 'women',
                'price' => 100.00,
                'sale_price' => 150.00,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sale_price']);

        // Duplicate variant SKU (VEL-CT-CAM-S already seeded)
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Duplicate SKU Item',
                'category_id' => 'men',
                'gender' => 'men',
                'price' => 200.00,
                'variants' => [
                    ['sku' => 'VEL-CT-CAM-S', 'size' => 'S', 'stock' => 5],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['variants.0.sku']);
    }

    public function test_product_without_variants_and_image_upload_management(): void
    {
        Storage::fake('public');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $token = $admin->createToken('media_admin')->plainTextToken;

        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Signature Silk Pocket Square',
                'sku' => 'VEL-PSQ-900',
                'category_id' => 'accessories',
                'gender' => 'unisex',
                'price' => 85.00,
                'variation_type' => 'none',
            ]);
        $create->assertStatus(201);
        $productId = $create->json('data.product.id');

        // Upload valid PNG image file (1x1 minimal PNG; avoids GD dependency in CLI)
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $file = UploadedFile::fake()->createWithContent('pocket-square.png', $pngBytes);
        $upload = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->post('/api/v1/admin/products/' . $productId . '/images', [
                'image' => $file,
                'is_primary' => true,
            ], ['Accept' => 'application/json']);

        $upload->assertStatus(201)
            ->assertJsonPath('success', true);

        $imageId = $upload->json('data.image.id');
        $imageUrl = $upload->json('data.image.url');
        $this->assertStringContainsString('/storage/products/' . $productId, $imageUrl);

        // Reject invalid non-image file
        $badFile = UploadedFile::fake()->create('malicious.php', 10, 'application/x-php');
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->post('/api/v1/admin/products/' . $productId . '/images', [
                'image' => $badFile,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);

        // Delete uploaded image
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson("/api/v1/admin/products/{$productId}/images/{$imageId}")
            ->assertStatus(200);
    }

    public function test_category_management_and_safe_deletion_protections(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $token = $admin->createToken('cat_admin')->plainTextToken;

        // Cannot delete 'men' because products exist
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson('/api/v1/admin/categories/men')
            ->assertStatus(422);

        // Create child category under clothing
        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/categories', [
                'name' => 'Resort Linen',
                'slug' => 'resort-linen',
                'parent_id' => 'clothing',
                'description' => 'Lightweight summer tailoring.',
            ]);
        $create->assertStatus(201)
            ->assertJsonPath('data.category.parentId', 'clothing');

        $catId = $create->json('data.category.id');

        // Update category
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson("/api/v1/admin/categories/{$catId}", [
                'name' => 'Resort Linen Collection',
                'is_active' => true,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.category.name', 'Resort Linen Collection');

        // Empty category can be deleted safely
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson("/api/v1/admin/categories/{$catId}")
            ->assertStatus(200);
    }

    public function test_public_listing_filtering_search_sorting_and_pagination(): void
    {
        $list = $this->getJson('/api/v1/products?category=men&min_price=100&max_price=1000&sort=price-asc&page=1&per_page=5');
        $list->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['data', 'meta' => ['current_page', 'last_page', 'per_page', 'total']]);

        // Search + size + color filter
        $search = $this->getJson('/api/v1/products?search=Coat&colors=Camel&sizes=M');
        $search->assertStatus(200)
            ->assertJsonPath('success', true);
        $this->assertGreaterThan(0, count($search->json('data')));

        // Public categories
        $this->getJson('/api/v1/categories')
            ->assertStatus(200)
            ->assertJsonPath('success', true);
    }

    public function test_unauthorized_users_cannot_modify_catalog(): void
    {
        // Unauthenticated
        $this->postJson('/api/v1/admin/products', ['name' => 'No Auth'])
            ->assertStatus(401);

        // Customer blocked
        $customer = User::where('role', 'Customer')->firstOrFail();
        $custToken = $customer->createToken('cust_cat')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $custToken)
            ->postJson('/api/v1/admin/products', ['name' => 'Cust Hack'])
            ->assertStatus(403);

        // Staff lacks products.create
        $staff = User::create([
            'name' => 'Catalog Staff',
            'email' => 'cat.staff.' . uniqid() . '@velora.com',
            'password' => Hash::make('StaffPass123'),
            'role' => 'Staff',
            'status' => 'Active',
        ]);
        if ($staffRole = Role::where('slug', 'staff')->first()) {
            $staff->roles()->sync([$staffRole->id]);
        }
        $staffToken = $staff->createToken('staff_cat')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Staff Unauthorized',
                'category_id' => 'men',
                'gender' => 'men',
                'price' => 100,
            ])
            ->assertStatus(403);
    }
}
