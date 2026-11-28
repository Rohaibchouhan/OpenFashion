<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Inventory;
use App\Models\Order;
use App\Models\Permission;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\PromotionUsage;
use App\Models\ReturnRequest;
use App\Models\Role;
use App\Models\User;
use App\Services\InventoryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase11SecurityRegressionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);
    }

    private function createUserWithRole(string $roleName, array $overrides = []): User
    {
        $user = User::create(array_merge([
            'name' => $roleName . ' User',
            'email' => strtolower(str_replace(' ', '.', $roleName)) . '.' . Str::random(5) . '@velora.com',
            'password' => Hash::make('Password123!'),
            'role' => $roleName,
            'status' => 'Active',
        ], $overrides));

        if ($role = Role::where('name', $roleName)->first()) {
            $user->roles()->sync([$role->id]);
        }

        return $user;
    }

    public function test_1_legacy_checkout_idor_and_session_ownership(): void
    {
        $customerA = $this->createUserWithRole('Customer');
        $customerB = $this->createUserWithRole('Customer');
        $variant = ProductVariant::firstOrFail();
        $variant->update(['stock' => 20]);

        $cartB = Cart::create([
            'user_id' => $customerB->id,
            'session_token' => 'token_b_' . Str::random(24),
        ]);
        CartItem::create([
            'cart_id' => $cartB->id,
            'item_key' => $variant->product_id . '_' . $variant->id,
            'product_id' => $variant->product_id,
            'variant_id' => $variant->id,
            'sku' => $variant->sku,
            'color' => $variant->color,
            'size' => $variant->size,
            'quantity' => 1,
            'unit_price' => $variant->price,
        ]);

        $payload = [
            'fullName' => 'Test Buyer',
            'email' => 'buyer@velora.com',
            'street' => '100 Main St',
            'city' => 'Paris',
            'postalCode' => '75001',
            'country' => 'France',
            'shippingMethod' => 'standard',
            'paymentMethod' => 'card',
            'session_token' => $cartB->session_token,
        ];

        // Customer A cannot check out Customer B's cart via session_token
        $tokenA = $customerA->createToken('a')->plainTextToken;
        $this->postJson('/api/checkout/process', $payload, [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(403);

        $this->app['auth']->forgetGuards();

        // Unauthenticated user cannot check out Customer B's user-owned cart
        $this->postJson('/api/checkout/process', $payload)
            ->assertStatus(403);

        // Expired guest cart is rejected
        $expiredGuest = Cart::create([
            'user_id' => null,
            'session_token' => 'expired_' . Str::random(24),
            'expires_at' => now()->subDay(),
        ]);
        $this->postJson('/api/checkout/process', array_merge($payload, [
            'session_token' => $expiredGuest->session_token,
        ]))->assertStatus(422);

        // Invalid session token with no items returns 404
        $this->postJson('/api/checkout/process', array_merge($payload, [
            'session_token' => 'nonexistent_' . Str::random(24),
        ]))->assertStatus(404);

        // Valid guest checkout succeeds
        $validGuest = Cart::create([
            'user_id' => null,
            'session_token' => 'guest_' . Str::random(24),
            'expires_at' => now()->addDays(7),
        ]);
        CartItem::create([
            'cart_id' => $validGuest->id,
            'item_key' => $variant->product_id . '_' . $variant->id,
            'product_id' => $variant->product_id,
            'variant_id' => $variant->id,
            'sku' => $variant->sku,
            'color' => $variant->color,
            'size' => $variant->size,
            'quantity' => 1,
            'unit_price' => $variant->price,
        ]);

        $this->postJson('/api/checkout/process', array_merge($payload, [
            'session_token' => $validGuest->session_token,
        ]))->assertStatus(201)->assertJsonPath('success', true);
    }

    public function test_2_and_3_legacy_admin_users_rbac_and_super_admin_protection(): void
    {
        $superAdmin = $this->createUserWithRole('Super Admin');
        $customer = $this->createUserWithRole('Customer');
        $support = $this->createUserWithRole('Customer Support'); // no users.* permissions
        $manager = $this->createUserWithRole('Admin'); // has users.view/create/update/delete

        $custToken = $customer->createToken('cust')->plainTextToken;
        $supportToken = $support->createToken('sup')->plainTextToken;
        $mgrToken = $manager->createToken('mgr')->plainTextToken;
        $saToken = $superAdmin->createToken('sa')->plainTextToken;

        // Unauthenticated -> 401
        $this->getJson('/api/admin/users')->assertStatus(401);

        // Customer -> 403
        $this->getJson('/api/admin/users', ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Staff without users.view -> 403
        $this->getJson('/api/admin/users', ['Authorization' => 'Bearer ' . $supportToken])->assertStatus(403);
        $this->postJson('/api/admin/users', [
            'name' => 'Escalate',
            'email' => 'esc@velora.com',
            'password' => 'Password123!',
            'role' => 'Super Admin',
            'status' => 'Active',
        ], ['Authorization' => 'Bearer ' . $supportToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Admin with users.create cannot create Super Admin -> 403
        $this->postJson('/api/admin/users', [
            'name' => 'Escalate',
            'email' => 'esc2@velora.com',
            'password' => 'Password123!',
            'role' => 'Super Admin',
            'status' => 'Active',
        ], ['Authorization' => 'Bearer ' . $mgrToken])->assertStatus(403);

        // Admin cannot modify or delete Super Admin -> 403
        $this->putJson("/api/admin/users/{$superAdmin->id}", ['name' => 'Hacked'], [
            'Authorization' => 'Bearer ' . $mgrToken,
        ])->assertStatus(403);
        $this->deleteJson("/api/admin/users/{$superAdmin->id}", [], [
            'Authorization' => 'Bearer ' . $mgrToken,
        ])->assertStatus(403);

        // Admin can create a regular staff user -> 201
        $created = $this->postJson('/api/admin/users', [
            'name' => 'New Staff',
            'email' => 'new.staff@velora.com',
            'password' => 'Password123!',
            'role' => 'Customer Support',
            'status' => 'Active',
        ], ['Authorization' => 'Bearer ' . $mgrToken])->assertStatus(201);

        $newId = $created->json('user.id');

        // Admin cannot self-escalate -> 422
        $this->putJson("/api/admin/users/{$manager->id}", ['role' => 'Super Admin'], [
            'Authorization' => 'Bearer ' . $mgrToken,
        ])->assertStatus(422);
        $this->app['auth']->forgetGuards();

        // Super Admin cannot deactivate or delete the last active Super Admin -> 422
        User::where('role', 'Super Admin')->where('id', '!=', $superAdmin->id)->delete();
        $this->putJson("/api/admin/users/{$superAdmin->id}/toggle", [], [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(422);
        $this->deleteJson("/api/admin/users/{$superAdmin->id}", [], [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(422);

        // Super Admin can delete non-super-admin staff -> 200
        $this->deleteJson("/api/admin/users/{$newId}", [], [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
    }

    public function test_4_and_5_inventory_id_collision_fix_and_audit_trail(): void
    {
        $admin = $this->createUserWithRole('Super Admin');
        $variants = ProductVariant::take(2)->get();
        $this->assertCount(2, $variants);

        $variantA = $variants[0];
        $variantB = $variants[1];
        $variantA->update(['stock' => 25]);
        $variantB->update(['stock' => 15]);

        // Force overlapping IDs: swap inventory records so inv.id == other variant.id
        Inventory::whereIn('variant_id', [$variantA->id, $variantB->id])->delete();
        $invForB = Inventory::create(['variant_id' => $variantB->id, 'low_stock_threshold' => 5, 'critical_stock_threshold' => 2]);
        $invForA = Inventory::create(['variant_id' => $variantA->id, 'low_stock_threshold' => 5, 'critical_stock_threshold' => 2]);

        // Confirm collision condition exists if variantA->id == invForA->id or similar,
        // and test adjusting variantB by its variant_id even when another Inventory row has id == variantB->id
        $service = app(InventoryService::class);
        $updatedB = $service->adjustStock($variantB->id, 42, 'Cycle count', $admin->id);

        $this->assertEquals($variantB->id, $updatedB->id);
        $this->assertEquals(42, $updatedB->stock);
        $this->assertEquals(25, $variantA->fresh()->stock); // Variant A untouched!

        $this->assertDatabaseHas('inventory_movements', [
            'inventory_id' => $invForB->id,
            'variant_id' => $variantB->id,
            'stock_before' => 15,
            'stock_after' => 42,
        ]);

        // Negative stock rejected & rolled back
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        $service->adjustStock($variantB->id, -5, 'Invalid negative', $admin->id);
    }

    public function test_6_and_7_legacy_payment_webhook_raw_hmac_and_idempotency(): void
    {
        config(['services.sandbox.webhook_secret' => 'whsec_test_phase11']);

        $customer = $this->createUserWithRole('Customer');
        $order = Order::create([
            'id' => 'ORD-P11-' . Str::random(5),
            'order_number' => 'VEL-P11-' . rand(10000, 99999),
            'user_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'subtotal' => 120.00,
            'total_amount' => 120.00,
            'currency' => 'USD',
            'status' => 'Pending Payment',
            'payment_status' => 'Pending',
            'payment_method' => 'sandbox',
            'shipping_address' => ['street' => '1 Test St', 'city' => 'Paris', 'country' => 'France'],
        ]);

        // Non-canonical JSON spacing (spaces after colons/commas) — previously broke $request->all() + json_encode()
        $rawBody = "{\n  \"event_id\" : \"evt_p11_001\",\n  \"event_type\" : \"payment.succeeded\",\n  \"order_id\" : \"{$order->id}\",\n  \"amount\" : 120.00,\n  \"currency\" : \"USD\"\n}";
        $validSig = hash_hmac('sha256', $rawBody, 'whsec_test_phase11');

        // Missing signature -> 400
        $this->call('POST', '/api/payments/webhook/sandbox', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody)->assertStatus(400);

        // Invalid signature -> 400
        $this->call('POST', '/api/payments/webhook/sandbox', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => 'bad_sig',
        ], $rawBody)->assertStatus(400);

        // Valid signature with non-canonical JSON -> 200 & marks Paid
        $this->call('POST', '/api/payments/webhook/sandbox', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $validSig,
        ], $rawBody)->assertStatus(200);

        $this->assertEquals('Paid', $order->fresh()->payment_status);

        // Duplicate / replayed event -> 200 idempotent no-op
        $this->call('POST', '/api/payments/webhook/sandbox', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $validSig,
        ], $rawBody)->assertStatus(200)->assertJsonPath('status', 'duplicate');
    }

    public function test_8_and_9_legacy_login_and_password_reset_throttling(): void
    {
        $customer = $this->createUserWithRole('Customer', ['email' => 'throttle@velora.com']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', [
                'email' => 'throttle@velora.com',
                'password' => 'WrongPass!',
            ])->assertStatus(422);
        }

        // 6th attempt -> 429 Too Many Requests
        $this->postJson('/api/auth/login', [
            'email' => 'throttle@velora.com',
            'password' => 'WrongPass!',
        ])->assertStatus(429);

        // Password reset throttling (non-enumerable 200 up to 5, then 429)
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/forgot-password', [
                'email' => 'nobody@velora.com',
            ])->assertStatus(200);
        }
        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'nobody@velora.com',
        ])->assertStatus(429);
    }

    public function test_10_discount_v1_controller_sanctum_auth_and_usage_limits(): void
    {
        $customer = $this->createUserWithRole('Customer');
        $token = $customer->createToken('cust')->plainTextToken;

        $promo = Promotion::create([
            'code' => 'MEMONLY10',
            'title' => 'Member Only 10%',
            'discount_type' => 'percentage',
            'value' => 10,
            'min_order' => 50,
            'per_customer_limit' => 1,
            'customer_eligibility' => 'authenticated',
            'is_active' => true,
        ]);

        // Guest cannot use member-only promo -> 422
        $this->postJson('/api/v1/discounts/validate', [
            'code' => 'MEMONLY10',
            'subtotal' => 100,
        ])->assertStatus(422);

        // Authenticated Sanctum Bearer user CAN validate it -> 200
        $this->postJson('/api/v1/discounts/validate', [
            'code' => 'MEMONLY10',
            'subtotal' => 100,
        ], ['Authorization' => 'Bearer ' . $token])
            ->assertStatus(200)->assertJsonPath('data.discountAmount', 10);

        // Record usage -> subsequent validation by same Bearer user is rejected -> 422
        PromotionUsage::create([
            'promotion_id' => $promo->id,
            'user_id' => $customer->id,
            'order_id' => 'ORD-USED-1',
            'discount_applied' => 10,
        ]);

        $this->postJson('/api/v1/discounts/validate', [
            'code' => 'MEMONLY10',
            'subtotal' => 100,
        ], ['Authorization' => 'Bearer ' . $token])->assertStatus(422);
    }

    public function test_11_and_12_public_endpoint_restrictions_and_customer_isolation(): void
    {
        $customerA = $this->createUserWithRole('Customer');
        $customerB = $this->createUserWithRole('Customer');
        $tokenA = $customerA->createToken('a')->plainTextToken;

        $product = Product::firstOrFail();
        $draft = Product::create([
            'id' => 'prod-draft-' . Str::random(4),
            'name' => 'Secret Draft',
            'slug' => 'secret-draft-' . Str::random(4),
            'price' => 100,
            'category_id' => $product->category_id,
            'status' => 'draft',
        ]);

        // Draft product hidden on legacy /api/products/{id} -> 404
        $this->getJson("/api/products/{$draft->id}")->assertStatus(404);

        // Legacy review POST requires auth -> 401; GET remains public -> 200
        $this->getJson("/api/products/{$product->id}/reviews")->assertStatus(200);
        $this->postJson("/api/products/{$product->id}/reviews", [
            'authorName' => 'Anon',
            'rating' => 5,
            'content' => 'Great product here!',
        ])->assertStatus(401);

        // Legacy returns require auth & ownership
        $orderB = Order::create([
            'id' => 'ORD-B-' . Str::random(5),
            'order_number' => 'VEL-B-' . rand(10000, 99999),
            'user_id' => $customerB->id,
            'customer_name' => $customerB->name,
            'customer_email' => $customerB->email,
            'subtotal' => 100,
            'total_amount' => 100,
            'status' => 'Delivered',
            'payment_status' => 'Paid',
            'payment_method' => 'card',
            'shipping_address' => ['street' => '1 Secret St', 'city' => 'Paris', 'country' => 'France'],
        ]);

        $retB = ReturnRequest::create([
            'id' => 'RET-' . rand(1000, 9999),
            'order_id' => $orderB->id,
            'user_id' => $customerB->id,
            'customer_name' => $customerB->name,
            'customer_email' => $customerB->email,
            'product_name' => 'Coat',
            'sku' => 'SKU-1',
            'quantity' => 1,
            'refund_amount' => 100,
            'status' => 'Requested',
            'requested_action' => 'Refund',
            'reason' => 'Too small',
        ]);

        $this->getJson("/api/returns/{$retB->id}")->assertStatus(401);
        $this->getJson("/api/returns/{$retB->id}", ['Authorization' => 'Bearer ' . $tokenA])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Legacy /api/orders/track requires ownership / valid guest token
        $this->postJson('/api/orders/track', ['orderId' => $orderB->id])->assertStatus(401);
        $this->postJson('/api/orders/track', ['orderId' => $orderB->id], [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(403);

        // Legacy /api/orders does not leak guest order matching email
        Order::create([
            'id' => 'ORD-GUEST-' . Str::random(4),
            'order_number' => 'VEL-G-' . rand(10000, 99999),
            'user_id' => null,
            'customer_name' => 'Guest',
            'customer_email' => $customerA->email,
            'subtotal' => 50,
            'total_amount' => 50,
            'status' => 'Confirmed',
            'payment_status' => 'Paid',
            'payment_method' => 'card',
            'shipping_address' => ['street' => '1 Guest St', 'city' => 'Paris', 'country' => 'France'],
        ]);

        $listA = $this->getJson('/api/orders', ['Authorization' => 'Bearer ' . $tokenA])->assertStatus(200);
        $this->assertCount(0, $listA->json('data'));
    }

    public function test_13_csrf_and_cors_configuration(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:3000',
        ])->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');

        // Disallowed origin does not receive Access-Control-Allow-Origin
        $evil = $this->withHeaders([
            'Origin' => 'https://evil.example.com',
        ])->getJson('/api/v1/health');
        $evil->assertStatus(200);
        $this->assertNull($evil->headers->get('Access-Control-Allow-Origin'));
    }
}
