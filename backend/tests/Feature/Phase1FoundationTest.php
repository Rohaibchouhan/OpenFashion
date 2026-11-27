<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Inventory;
use App\Models\Product;
use App\Models\ProductAttribute;
use App\Models\ProductVariant;
use App\Models\Role;
use App\Models\StoreSetting;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class Phase1FoundationTest extends TestCase
{
    public function test_api_v1_health_endpoint_returns_standardized_response(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => ['status', 'service', 'version', 'database', 'timestamp'],
            ])
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'ok')
            ->assertJsonPath('data.version', 'v1')
            ->assertJsonPath('data.database', 'connected');
    }

    public function test_api_v1_error_responses_follow_standardized_structure(): void
    {
        $notFound = $this->getJson('/api/v1/does-not-exist');
        $notFound->assertStatus(404)
            ->assertJson([
                'success' => false,
                'message' => 'Resource or endpoint not found.',
            ]);

        $unauthenticated = $this->getJson('/api/v1/orders');
        $unauthenticated->assertStatus(401)
            ->assertJson([
                'success' => false,
                'message' => 'Unauthenticated or invalid token.',
            ]);
    }

    public function test_database_seeders_are_idempotent(): void
    {
        $this->seed();
        $rolesCountFirst = Role::count();
        $settingsCountFirst = StoreSetting::count();
        $productsCountFirst = Product::count();

        $this->seed();

        $this->assertGreaterThan(0, $rolesCountFirst);
        $this->assertGreaterThan(0, $settingsCountFirst);
        $this->assertGreaterThan(0, $productsCountFirst);
        $this->assertSame($rolesCountFirst, Role::count());
        $this->assertSame($settingsCountFirst, StoreSetting::count());
        $this->assertSame($productsCountFirst, Product::count());
    }

    public function test_unique_and_foreign_key_constraints_are_enforced(): void
    {
        $this->seed();

        $this->expectException(QueryException::class);
        Role::create([
            'name' => 'Duplicate Super Admin',
            'slug' => 'super-admin',
        ]);
    }

    public function test_inventory_foreign_key_constraint_prevents_orphan_records(): void
    {
        $this->expectException(QueryException::class);
        Inventory::create([
            'variant_id' => 999999,
            'low_stock_threshold' => 5,
        ]);
    }

    public function test_all_required_phase1_tables_and_indexes_exist(): void
    {
        $expectedTables = [
            'users', 'roles', 'permissions', 'role_user', 'permission_role',
            'personal_access_tokens', 'password_reset_tokens', 'customer_addresses',
            'categories', 'subcategories', 'products', 'product_images', 'product_variants',
            'product_attributes', 'product_attribute_values', 'product_variant_attribute_values',
            'inventory', 'inventory_movements', 'carts', 'cart_items',
            'promotions', 'promotion_usages', 'orders', 'order_items', 'order_addresses',
            'order_status_history', 'payments', 'refunds', 'shipping_methods', 'shipments',
            'shipment_items', 'shipment_tracking_events', 'return_requests', 'return_items',
            'return_status_history', 'reviews', 'store_settings', 'notifications', 'activity_logs',
        ];

        foreach ($expectedTables as $table) {
            $this->assertTrue(Schema::hasTable($table), "Expected table '{$table}' to exist.");
        }

        $indexes = collect(DB::select('SHOW INDEX FROM product_variants'))->pluck('Key_name')->all();
        $this->assertContains('product_variants_sku_unique', $indexes);
    }

    public function test_category_hierarchy_and_required_seeded_categories_work(): void
    {
        $this->seed();

        foreach (['men', 'women', 'unisex', 'clothing', 'footwear', 'accessories'] as $slug) {
            $this->assertTrue(Category::where('slug', $slug)->exists(), "Category '{$slug}' should be seeded.");
        }

        $child = Category::create([
            'id' => 'clothing-outerwear',
            'parent_id' => 'clothing',
            'slug' => 'clothing-outerwear',
            'name' => 'Outerwear',
            'is_active' => true,
            'sort_order' => 1,
        ]);

        $this->assertSame('clothing', $child->parent?->id);
        $this->assertTrue(Category::find('clothing')->children->contains('id', 'clothing-outerwear'));
    }
}
