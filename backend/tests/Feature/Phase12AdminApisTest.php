<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\CustomerAddress;
use App\Models\CustomerProfile;
use App\Models\Inventory;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase12AdminApisTest extends TestCase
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
            'name' => $roleName . ' ' . Str::random(4),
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

    public function test_customer_management_api_crud_filters_privacy_and_rbac(): void
    {
        $superAdmin = $this->createUserWithRole('Super Admin');
        $invMgr = $this->createUserWithRole('Inventory Manager'); // no customers.*
        $customer1 = $this->createUserWithRole('Customer', ['name' => 'Elena Vance', 'phone' => '+33123456789']);
        $customer2 = $this->createUserWithRole('Customer', ['name' => 'Marcus Sterling', 'status' => 'Suspended']);

        CustomerProfile::create(['user_id' => $customer1->id, 'membership_tier' => 'VIP', 'notes' => 'VIP client']);
        CustomerAddress::create([
            'user_id' => $customer1->id,
            'label' => 'Home',
            'full_name' => 'Elena Vance',
            'street' => '12 Rue Saint-Honore',
            'city' => 'Paris',
            'postal_code' => '75001',
            'country' => 'France',
            'is_default' => true,
        ]);

        Order::create([
            'id' => 'ORD-C1-1',
            'order_number' => 'VEL-C1-1001',
            'user_id' => $customer1->id,
            'customer_name' => $customer1->name,
            'customer_email' => $customer1->email,
            'subtotal' => 250.00,
            'total_amount' => 250.00,
            'status' => 'Delivered',
            'payment_status' => 'Paid',
            'payment_method' => 'card',
            'shipping_address' => ['street' => '12 Rue Saint-Honore', 'city' => 'Paris', 'country' => 'France'],
        ]);

        $saToken = $superAdmin->createToken('sa')->plainTextToken;
        $invToken = $invMgr->createToken('inv')->plainTextToken;
        $custToken = $customer1->createToken('cust')->plainTextToken;

        // Unauthenticated -> 401
        $this->getJson('/api/v1/admin/customers')->assertStatus(401);

        // Customer -> 403
        $this->getJson('/api/v1/admin/customers', ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Staff without customers.view -> 403
        $this->getJson('/api/v1/admin/customers', ['Authorization' => 'Bearer ' . $invToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Super Admin: search, tier filter, status filter
        $list = $this->getJson('/api/v1/admin/customers?search=Elena&tier=VIP&status=Active', [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
        $this->assertCount(1, $list->json('data.customers'));
        $this->assertEquals(250.0, (float) $list->json('data.customers.0.lifetimeSpendRaw'));

        // Customer details
        $detail = $this->getJson("/api/v1/admin/customers/{$customer1->id}", [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
        $this->assertEquals('Elena Vance', $detail->json('data.customer.name'));
        $this->assertCount(1, $detail->json('data.customer.addresses'));
        $this->assertCount(1, $detail->json('data.customer.orders'));
        $this->assertArrayNotHasKey('password', $detail->json('data.customer'));

        // Cannot access Super Admin via customer endpoint -> 404
        $this->getJson("/api/v1/admin/customers/{$superAdmin->id}", [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(404);

        // Update customer notes & tier
        $this->putJson("/api/v1/admin/customers/{$customer1->id}", [
            'notes' => 'Updated atelier note',
            'membership_tier' => 'VIP',
        ], ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)
            ->assertJsonPath('data.customer.notes', 'Updated atelier note');

        // Suspend customer revokes tokens
        $this->patchJson("/api/v1/admin/customers/{$customer1->id}/status", [
            'status' => 'Suspended',
            'reason' => 'Fraud review',
        ], ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'Suspended');
        $this->assertCount(0, $customer1->fresh()->tokens);

        // Orders & addresses sub-endpoints
        $this->getJson("/api/v1/admin/customers/{$customer1->id}/orders", ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)->assertJsonCount(1, 'data.orders');
        $this->getJson("/api/v1/admin/customers/{$customer1->id}/addresses", ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)->assertJsonCount(1, 'data.addresses');
    }

    public function test_analytics_api_calculations_filters_and_empty_dataset(): void
    {
        $admin = $this->createUserWithRole('Super Admin');
        $customer = $this->createUserWithRole('Customer');
        $saToken = $admin->createToken('sa')->plainTextToken;
        $custToken = $customer->createToken('cust')->plainTextToken;

        // Unauthorized -> 401 / 403
        $this->getJson('/api/v1/admin/analytics/overview')->assertStatus(401);
        $this->getJson('/api/v1/admin/analytics/overview', ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Empty dataset check (prev_month has 0 orders)
        $emptyRes = $this->getJson('/api/v1/admin/analytics/overview?period=prev_month', [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
        $this->assertEquals(0.0, (float) $emptyRes->json('data.sales.totalSales'));
        $this->assertEquals(0, (int) $emptyRes->json('data.orders.totalOrders'));

        // Seed controlled orders: 1 paid ($200, refunded $50), 1 cancelled ($500 excluded)
        Payment::query()->delete();
        OrderItem::query()->delete();
        Order::query()->delete();
        $product = Product::firstOrFail();
        $paidOrder = Order::create([
            'id' => 'ORD-AN-1',
            'order_number' => 'VEL-AN-1001',
            'user_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'subtotal' => 200.00,
            'total_amount' => 200.00,
            'refunded_amount' => 50.00,
            'status' => 'Delivered',
            'payment_status' => 'Partially Refunded',
            'payment_method' => 'stripe',
            'shipping_address' => ['street' => '10 Ave Montaigne', 'city' => 'Paris', 'country' => 'France'],
        ]);
        OrderItem::create([
            'order_id' => $paidOrder->id,
            'product_id' => $product->id,
            'title' => $product->name,
            'sku' => 'SKU-AN-1',
            'price' => 100.00,
            'quantity' => 2,
            'total' => 200.00,
        ]);
        Payment::create([
            'order_id' => $paidOrder->id,
            'provider' => 'stripe',
            'payment_method_type' => 'card',
            'payment_reference' => 'PAY-AN-1',
            'transaction_id' => 'txn_an_1',
            'amount' => 200.00,
            'currency' => 'USD',
            'status' => 'successful',
        ]);
        // Failed duplicate payment attempt should NOT be counted
        Payment::create([
            'order_id' => $paidOrder->id,
            'provider' => 'stripe',
            'payment_method_type' => 'card',
            'payment_reference' => 'PAY-AN-FAIL',
            'transaction_id' => 'txn_an_fail',
            'amount' => 200.00,
            'currency' => 'USD',
            'status' => 'failed',
        ]);

        Order::create([
            'id' => 'ORD-AN-2',
            'order_number' => 'VEL-AN-1002',
            'user_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'subtotal' => 500.00,
            'total_amount' => 500.00,
            'status' => 'Cancelled',
            'payment_status' => 'Refunded',
            'payment_method' => 'stripe',
            'shipping_address' => ['street' => '10 Ave Montaigne', 'city' => 'Paris', 'country' => 'France'],
        ]);

        $ov = $this->getJson('/api/v1/admin/analytics/overview?period=30d', [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);

        // Gross = 200.00 (cancelled 500 excluded), Net = 150.00 (200 - 50 refund)
        $this->assertEquals(200.0, (float) $ov->json('data.sales.totalSales'));
        $this->assertEquals(150.0, (float) $ov->json('data.sales.netRevenue'));
        $this->assertEquals(50.0, (float) $ov->json('data.sales.refundedAmount'));
        $this->assertEquals(2, (int) $ov->json('data.orders.totalOrders'));
        $this->assertEquals(1, (int) $ov->json('data.orders.deliveredOrders'));
        $this->assertEquals(1, (int) $ov->json('data.orders.cancelledOrders'));
        $this->assertEquals(200.0, (float) $ov->json('data.orders.paymentMethods.0.amount'));
        $this->assertEquals(1, (int) $ov->json('data.orders.paymentMethods.0.transactions'));
        $this->assertEquals(2, (int) $ov->json('data.products.bestSelling.0.unitsSold'));

        // Individual analytics endpoints
        $this->getJson('/api/v1/admin/analytics/sales?period=today', ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);
        $this->getJson('/api/v1/admin/analytics/orders?period=7d', ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);
        $this->getJson('/api/v1/admin/analytics/products?period=this_month', ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);
        $this->getJson('/api/v1/admin/analytics/customers?period=this_year', ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);
        $this->getJson('/api/v1/admin/analytics/inventory', ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);
    }

    public function test_activity_logs_api_redaction_filtering_and_immutability(): void
    {
        $admin = $this->createUserWithRole('Super Admin');
        $customer = $this->createUserWithRole('Customer');
        $saToken = $admin->createToken('sa')->plainTextToken;
        $custToken = $customer->createToken('cust')->plainTextToken;

        $log = ActivityLogger::log(
            null,
            'customer.updated',
            $customer,
            'Updated customer record',
            [
                'password' => 'SecretPass123!',
                'token' => 'Bearer xyz',
                'card_number' => '424242424242',
                'notes' => 'Safe note',
            ],
            $admin
        );

        // Sensitive fields redacted
        $this->assertEquals('[REDACTED]', $log->properties['password']);
        $this->assertEquals('[REDACTED]', $log->properties['token']);
        $this->assertEquals('[REDACTED]', $log->properties['card_number']);
        $this->assertEquals('Safe note', $log->properties['notes']);

        // RBAC
        $this->getJson('/api/v1/admin/activity-logs')->assertStatus(401);
        $this->getJson('/api/v1/admin/activity-logs', ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        // Filter by module & search
        $res = $this->getJson('/api/v1/admin/activity-logs?module=customer&search=Updated', [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, count($res->json('data.logs')));

        $this->getJson("/api/v1/admin/activity-logs/{$log->id}", ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)
            ->assertJsonPath('data.log.action', 'customer.updated');

        // Immutable: cannot edit or delete logs via API (405 Method Not Allowed)
        $this->putJson("/api/v1/admin/activity-logs/{$log->id}", [], ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(405);
        $this->deleteJson("/api/v1/admin/activity-logs/{$log->id}", [], ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(405);
    }

    public function test_v1_inventory_api_listing_adjustment_and_rollback(): void
    {
        $admin = $this->createUserWithRole('Super Admin');
        $saToken = $admin->createToken('sa')->plainTextToken;

        $variant = ProductVariant::firstOrFail();
        $inv = Inventory::where('variant_id', $variant->id)->first()
            ?? Inventory::create(['variant_id' => $variant->id]);
        $variant->update(['stock' => 20]);

        $this->getJson('/api/v1/admin/inventory', ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200);

        $this->postJson("/api/v1/admin/inventory/{$inv->id}/adjustments", [
            'adjustment_type' => 'manual_addition',
            'quantity' => 5,
            'reason' => 'Phase 12 audit restock',
        ], ['Authorization' => 'Bearer ' . $saToken])->assertStatus(200);

        $this->assertEquals(25, $variant->fresh()->stock);

        // Negative reduction exceeding available stock -> 422 & rollback
        $this->postJson("/api/v1/admin/inventory/{$inv->id}/adjustments", [
            'adjustment_type' => 'manual_reduction',
            'quantity' => 999,
            'reason' => 'Invalid over-reduction',
        ], ['Authorization' => 'Bearer ' . $saToken])->assertStatus(422);

        $this->assertEquals(25, $variant->fresh()->stock);
    }
}
