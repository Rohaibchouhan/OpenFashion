<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase16BusinessWorkflowsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);

        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p16_pay_secret');
        Config::set('services.shipping.driver', 'sandbox');
        Config::set('services.shipping.sandbox.webhook_secret', 'sbx_p16_ship_secret');
    }

    private function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    private function createAdmin(): User
    {
        $user = User::create([
            'name' => 'Phase16 Admin',
            'email' => 'p16.admin.' . Str::random(6) . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Super Admin',
            'status' => 'Active',
        ]);

        if ($role = Role::where('name', 'Super Admin')->first()) {
            $user->roles()->sync([$role->id]);
        }

        return $user;
    }

    private function createCustomer(string $tag = 'cust'): User
    {
        $user = User::create([
            'name' => 'Phase16 ' . $tag,
            'email' => "p16.{$tag}." . Str::random(6) . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);

        if ($role = Role::where('name', 'Customer')->first()) {
            $user->roles()->sync([$role->id]);
        }

        return $user;
    }

    private function createProductWithVariant(array $adminHeaders, string $name, float $price, int $stock = 20): array
    {
        $this->resetAuth();
        $res = $this->postJson('/api/v1/admin/products', [
            'name' => $name,
            'sku' => 'VEL-P16-' . strtoupper(Str::random(6)),
            'category_id' => 'women',
            'gender' => 'women',
            'price' => $price,
            'variation_type' => 'size',
            'variants' => [
                [
                    'sku' => 'VEL-P16V-' . strtoupper(Str::random(6)),
                    'size' => 'M',
                    'stock' => $stock,
                    'price' => $price,
                ],
            ],
            'status' => 'active',
        ], $adminHeaders)->assertStatus(201);

        $product = Product::findOrFail((string) $res->json('data.product.id'));
        $variant = ProductVariant::where('product_id', $product->id)->firstOrFail();

        return [$product, $variant];
    }

    private function sendSignedWebhook(string $uri, array $payloadArray, string $secret): \Illuminate\Testing\TestResponse
    {
        $payload = json_encode($payloadArray);
        $sig = hash_hmac('sha256', $payload, $secret);

        $this->resetAuth();
        return $this->call(
            'POST',
            $uri,
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => $sig, 'CONTENT_TYPE' => 'application/json'],
            $payload
        );
    }

    private function createPaidOrder(User $customer, Product $product, ProductVariant $variant, int $qty = 1): Order
    {
        $custToken = $customer->createToken('p16_cust')->plainTextToken;
        $custHeaders = ['Authorization' => 'Bearer ' . $custToken];

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => $qty,
        ], $custHeaders)->assertStatus(200);

        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 222 8899',
            'street' => '720 Fifth Avenue',
            'city' => 'New York',
            'postal_code' => '10019',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p16_chk_' . Str::random(10),
        ], $custHeaders)->assertStatus(201);

        $orderNumber = $chk->json('data.order.orderNumber');
        $order = Order::with('items')->where('order_number', $orderNumber)->firstOrFail();

        $this->resetAuth();
        $pay = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNumber,
            'provider' => 'sandbox',
        ], $custHeaders)->assertStatus(201);

        $payRef = $pay->json('data.payment.paymentReference');
        $this->sendSignedWebhook('/api/v1/payments/webhooks/sandbox', [
            'event_id' => 'evt_p16_pay_' . Str::random(8),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $payRef,
            'order_id' => $order->id,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ], 'sbx_p16_pay_secret')->assertStatus(200);

        return $order->fresh('items');
    }

    public function test_journey_a_purchase_coupon_payment_shipment_and_delivery(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_a')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Cashmere Blazer', 200.00, 10);

        $promoCode = 'P16SAVE10_' . strtoupper(Str::random(4));
        $this->resetAuth();
        $this->postJson('/api/v1/admin/promotions', [
            'code' => $promoCode,
            'title' => 'Phase16 10% Off',
            'discount_type' => 'percentage',
            'value' => 10,
            'min_order' => 50,
        ], $adminHeaders)->assertStatus(201);

        $customer = $this->createCustomer('journeyA');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_ca')->plainTextToken];

        // Add to cart + apply coupon
        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => 2,
        ], $custHeaders)->assertStatus(200);

        $this->resetAuth();
        $this->postJson('/api/v1/cart/coupon', ['code' => $promoCode], $custHeaders)
            ->assertStatus(200);

        // Checkout (server ignores forged total if sent)
        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 111 2222',
            'street' => '100 Atelier Way',
            'city' => 'New York',
            'postal_code' => '10001',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p16_ja_' . Str::random(8),
        ], $custHeaders)->assertStatus(201);

        $orderNumber = $chk->json('data.order.orderNumber');
        $order = Order::where('order_number', $orderNumber)->firstOrFail();
        $this->assertEquals(40.00, (float) $order->discount_amount);
        $this->assertSame(2, (int) $variant->fresh()->reserved_stock);

        // Payment + Webhook
        $this->resetAuth();
        $pay = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNumber,
            'provider' => 'sandbox',
        ], $custHeaders)->assertStatus(201);

        $this->sendSignedWebhook('/api/v1/payments/webhooks/sandbox', [
            'event_id' => 'evt_p16_ja_' . Str::random(8),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $pay->json('data.payment.paymentReference'),
            'order_id' => $order->id,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ], 'sbx_p16_pay_secret')->assertStatus(200);

        $this->assertSame('Confirmed', $order->fresh()->status);
        $this->assertSame(8, (int) $variant->fresh()->stock);
        $this->assertSame(0, (int) $variant->fresh()->reserved_stock);

        // Admin create shipment & dispatch
        $this->resetAuth();
        $shipRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->id,
            'provider' => 'sandbox',
            'carrier' => 'Sandbox Courier',
        ], $adminHeaders)->assertStatus(201);
        $shipmentId = $shipRes->json('data.shipment.id');

        $this->resetAuth();
        $dispRes = $this->postJson("/api/v1/admin/shipments/{$shipmentId}/dispatch", [], $adminHeaders)
            ->assertStatus(200);
        $trackingNumber = $dispRes->json('data.shipment.trackingNumber');
        $this->assertNotEmpty($trackingNumber);
        $this->assertSame('Shipped', $order->fresh()->status);

        // Shipping webhook -> Delivered
        $this->sendSignedWebhook('/api/v1/shipping/webhooks/sandbox', [
            'event_id' => 'evt_p16_ship_' . Str::random(8),
            'event_type' => 'tracking.updated',
            'tracking_number' => $trackingNumber,
            'status' => 'Delivered',
            'description' => 'Delivered to front desk',
            'occurred_at' => now()->toIso8601String(),
        ], 'sbx_p16_ship_secret')->assertStatus(200);

        $this->assertSame('Delivered', $order->fresh()->status);
    }

    public function test_journey_b_failed_payment_and_retry_succeeds_cleanly(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_b')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Wool Scarf', 120.00, 5);

        $customer = $this->createCustomer('journeyB');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_cb')->plainTextToken];

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => 1,
        ], $custHeaders)->assertStatus(200);

        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 222 3333',
            'street' => '200 Fashion Blvd',
            'city' => 'New York',
            'postal_code' => '10001',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p16_jb_' . Str::random(8),
        ], $custHeaders)->assertStatus(201);

        $orderNumber = $chk->json('data.order.orderNumber');
        $order = Order::where('order_number', $orderNumber)->firstOrFail();

        // First payment attempt fails
        $this->resetAuth();
        $pay1 = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNumber,
            'provider' => 'sandbox',
        ], $custHeaders)->assertStatus(201);

        $this->sendSignedWebhook('/api/v1/payments/webhooks/sandbox', [
            'event_id' => 'evt_p16_fail_' . Str::random(8),
            'event_type' => 'payment.failed',
            'payment_reference' => $pay1->json('data.payment.paymentReference'),
            'order_id' => $order->id,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ], 'sbx_p16_pay_secret')->assertStatus(200);

        $this->assertNotSame('Paid', $order->fresh()->status);

        // Retry payment succeeds
        $this->resetAuth();
        $pay2 = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNumber,
            'provider' => 'sandbox',
        ], $custHeaders)->assertStatus(201);

        $this->sendSignedWebhook('/api/v1/payments/webhooks/sandbox', [
            'event_id' => 'evt_p16_ok_' . Str::random(8),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $pay2->json('data.payment.paymentReference'),
            'order_id' => $order->id,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ], 'sbx_p16_pay_secret')->assertStatus(200);

        $this->assertSame('Confirmed', $order->fresh()->status);
        $this->assertSame(4, (int) $variant->fresh()->stock);
        $this->assertSame(0, (int) $variant->fresh()->reserved_stock);
    }

    public function test_journey_c_paid_order_cancellation_restocks_and_refunds_and_blocks_delivered_cancel(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_c')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Silk Shirt', 150.00, 10);

        $customer = $this->createCustomer('journeyC');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_cc')->plainTextToken];

        $order = $this->createPaidOrder($customer, $product, $variant, 2);
        $this->assertSame(8, (int) $variant->fresh()->stock);

        // Customer cancels paid unshipped order -> stock restocked
        $this->resetAuth();
        $this->postJson("/api/v1/orders/{$order->order_number}/cancel", [
            'reason' => 'Ordered wrong size',
        ], $custHeaders)->assertStatus(200);

        $this->assertSame('Cancelled', $order->fresh()->status);
        $this->assertSame(10, (int) $variant->fresh()->stock);

        // Admin issues refund for cancelled order
        $this->resetAuth();
        $this->postJson("/api/v1/admin/orders/{$order->id}/refunds", [
            'amount' => (float) $order->total_amount,
            'reason' => 'Customer cancelled before shipment',
        ], $adminHeaders)->assertStatus(201);

        $this->assertSame('Refunded', $order->fresh()->status);

        // Delivered order cannot be cancelled
        $deliveredOrder = $this->createPaidOrder($customer, $product, $variant, 1);
        $deliveredOrder->update(['status' => 'Delivered', 'delivered_at' => now()]);

        $this->resetAuth();
        $this->postJson("/api/v1/orders/{$deliveredOrder->order_number}/cancel", [
            'reason' => 'Too late',
        ], $custHeaders)->assertStatus(422);
    }

    public function test_journey_d_return_inspect_restock_and_refund_lifecycle(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_d')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Trench Coat', 300.00, 10);

        $customer = $this->createCustomer('journeyD');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_cd')->plainTextToken];

        $order = $this->createPaidOrder($customer, $product, $variant, 1);
        $order->update(['status' => 'Delivered', 'delivered_at' => now()->subDay()]);
        $orderItem = $order->items->firstOrFail();
        $this->assertSame(9, (int) $variant->fresh()->stock);

        // Customer requests return
        $this->resetAuth();
        $retRes = $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
            'requested_action' => 'Refund',
        ], $custHeaders)->assertStatus(201);
        $returnId = $retRes->json('data.return.id');

        // Admin approves & receives
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/returns/{$returnId}/status", ['status' => 'Approved'], $adminHeaders)->assertStatus(200);
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/returns/{$returnId}/status", ['status' => 'Received'], $adminHeaders)->assertStatus(200);

        // Inspect as Resellable + restock
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/inspection", [
            'inspection_outcome' => 'Resellable',
            'restock' => true,
            'accept_return' => true,
        ], $adminHeaders)->assertStatus(200)
            ->assertJsonPath('data.return.status', 'Accepted')
            ->assertJsonPath('data.return.isRestocked', true);

        $this->assertSame(10, (int) $variant->fresh()->stock);

        // Issue refund -> Completed
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [
            'idempotency_key' => 'p16_ret_ref_' . Str::random(8),
        ], $adminHeaders)->assertStatus(200)
            ->assertJsonPath('data.return.status', 'Completed');
    }

    public function test_journey_e_exchange_approve_reserve_dispatch_and_complete(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_e')->plainTextToken];
        [$origProd, $origVar] = $this->createProductWithVariant($adminHeaders, 'Phase16 Denim Jacket M', 180.00, 10);
        [$replProd, $replVar] = $this->createProductWithVariant($adminHeaders, 'Phase16 Wool Jacket L', 220.00, 4);

        $customer = $this->createCustomer('journeyE');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_ce')->plainTextToken];

        $order = $this->createPaidOrder($customer, $origProd, $origVar, 1);
        $order->update(['status' => 'Delivered', 'delivered_at' => now()->subDay()]);
        $orderItem = $order->items->firstOrFail();

        $this->resetAuth();
        $excRes = $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'replacement_product_id' => $replProd->id,
            'replacement_variant_id' => $replVar->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $custHeaders)->assertStatus(201);

        $excId = $excRes->json('data.exchange.id');
        $this->assertEquals(40.00, (float) $excRes->json('data.exchange.priceDifference'));

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$excId}/status", ['status' => 'Approved'], $adminHeaders)
            ->assertStatus(200);
        $this->assertSame(1, (int) $replVar->fresh()->reserved_stock);

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$excId}/status", ['status' => 'Dispatched'], $adminHeaders)
            ->assertStatus(200);
        $this->assertSame(0, (int) $replVar->fresh()->reserved_stock);
        $this->assertSame(3, (int) $replVar->fresh()->stock);

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$excId}/status", ['status' => 'Completed'], $adminHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.exchange.status', 'Completed');
    }

    public function test_journey_f_guest_cart_and_wishlist_merge_on_registration(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_f')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Leather Tote', 250.00, 10);

        $guestToken = 'guest_p16_' . Str::random(32);
        $guestHeaders = ['X-Session-Token' => $guestToken];

        // Guest adds item to cart
        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => 1,
        ], $guestHeaders)->assertStatus(200);

        // Guest registers
        $email = 'p16.guestconv.' . Str::random(6) . '@velora.com';
        $this->resetAuth();
        $reg = $this->postJson('/api/v1/auth/register', [
            'name' => 'Guest Converted',
            'email' => $email,
            'password' => 'Pass1234!',
            'password_confirmation' => 'Pass1234!',
        ])->assertStatus(201);

        $token = $reg->json('data.token');
        $custHeaders = [
            'Authorization' => 'Bearer ' . $token,
            'X-Session-Token' => $guestToken,
        ];

        // Merge guest cart
        $this->resetAuth();
        $this->postJson('/api/v1/cart/merge', [
            'session_token' => $guestToken,
        ], $custHeaders)
            ->assertStatus(200);

        // Sync wishlist
        $this->resetAuth();
        $this->postJson('/api/v1/wishlist/sync', [
            'product_ids' => [$product->id],
        ], $custHeaders)->assertStatus(200);

        // Verify cart has merged item and checkout works (authenticated user cart without stale guest header)
        $this->resetAuth();
        $this->postJson('/api/v1/checkout', [
            'full_name' => 'Guest Converted',
            'email' => $email,
            'phone' => '+1 555 999 0000',
            'street' => '300 Mercer St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p16_jf_' . Str::random(8),
        ], ['Authorization' => 'Bearer ' . $token])->assertStatus(201);
    }

    public function test_admin_journey_reviews_support_rbac_and_activity_logs(): void
    {
        $admin = $this->createAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p16_adm')->plainTextToken];
        [$product, $variant] = $this->createProductWithVariant($adminHeaders, 'Phase16 Cashmere Sweater', 280.00, 10);

        $customer = $this->createCustomer('adminJourney');
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p16_cadm')->plainTextToken];

        // RBAC: Customer cannot access admin routes
        $this->resetAuth();
        $this->getJson('/api/v1/admin/activity-logs', $custHeaders)->assertStatus(403);

        // Customer delivers order, submits review, and creates support request
        $order = $this->createPaidOrder($customer, $product, $variant, 1);
        $order->update(['status' => 'Delivered', 'delivered_at' => now()]);

        $this->resetAuth();
        $revRes = $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 5,
            'title' => 'Exceptional drape',
            'content' => 'True to size and soft handfeel.',
        ], $custHeaders)->assertStatus(201);
        $reviewId = $revRes->json('data.review.id');

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/reviews/{$reviewId}/moderation", [
            'status' => 'approved',
        ], $adminHeaders)->assertStatus(200);

        $this->resetAuth();
        $supRes = $this->postJson('/api/v1/support-requests', [
            'name' => $customer->name,
            'email' => $customer->email,
            'subject' => 'Care instructions inquiry',
            'category' => 'product',
            'message' => 'Is dry clean only recommended?',
            'order_number' => $order->order_number,
        ], $custHeaders)->assertStatus(201);
        $ticketId = $supRes->json('data.supportRequest.id');

        $this->resetAuth();
        $this->postJson("/api/v1/admin/support-requests/{$ticketId}/reply", [
            'message' => 'Yes, we recommend specialist dry cleaning.',
        ], $adminHeaders)->assertStatus(200);

        // Admin activity logs endpoint responds with logged actions
        $this->resetAuth();
        $this->getJson('/api/v1/admin/activity-logs', $adminHeaders)
            ->assertStatus(200);
    }
}
