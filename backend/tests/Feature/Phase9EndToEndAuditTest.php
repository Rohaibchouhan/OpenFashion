<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\StoreSetting;
use App\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class Phase9EndToEndAuditTest extends TestCase
{
    protected function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    public function test_complete_customer_e2e_shopping_and_post_purchase_journey(): void
    {
        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p9_admin_setup')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        // Create active product with size variant & stock = 10
        $this->resetAuth();
        $prodRes = $this->postJson('/api/v1/admin/products', [
            'name' => 'Phase9 Atelier Wool Blazer',
            'sku' => 'VEL-P9-' . strtoupper(substr(uniqid(), -6)),
            'category_id' => 'women',
            'gender' => 'women',
            'price' => 240.00,
            'variation_type' => 'size',
            'variants' => [
                [
                    'sku' => 'VEL-P9V-' . strtoupper(substr(uniqid(), -6)),
                    'size' => 'S',
                    'stock' => 10,
                    'price' => 240.00,
                ],
            ],
            'status' => 'active',
        ], $adminHeaders)->assertStatus(201);

        $product = Product::findOrFail((string) $prodRes->json('data.product.id'));
        $variant = ProductVariant::where('product_id', $product->id)->firstOrFail();

        // Create promo code via new v1 admin promotions endpoint
        $promoCode = 'P9VIP' . strtoupper(substr(uniqid(), -4));
        $this->resetAuth();
        $this->postJson('/api/v1/admin/promotions', [
            'code' => $promoCode,
            'title' => 'Phase 9 VIP 10%',
            'discount_type' => 'percentage',
            'value' => 10,
            'min_order' => 100,
        ], $adminHeaders)->assertStatus(201);

        // 1. Register customer
        $custEmail = 'p9.e2e.' . uniqid() . '@velora.com';
        $this->resetAuth();
        $regRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Phase9 Shopper',
            'email' => $custEmail,
            'password' => 'Pass1234!',
            'password_confirmation' => 'Pass1234!',
            'role' => 'Super Admin', // Attempted privilege escalation must be ignored
        ])->assertStatus(201);

        $this->assertSame('Customer', $regRes->json('data.user.role'));

        // 2. Login & fetch profile
        $this->resetAuth();
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'email' => $custEmail,
            'password' => 'Pass1234!',
        ])->assertStatus(200);

        $token = $loginRes->json('data.token');
        $custHeaders = ['Authorization' => 'Bearer ' . $token];

        $this->resetAuth();
        $this->getJson('/api/v1/customers/profile', $custHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.user.email', $custEmail);

        // 3. Manage addresses & test ownership protection
        $this->resetAuth();
        $addrRes = $this->postJson('/api/v1/addresses', [
            'title' => 'Atelier Residence',
            'full_name' => 'Phase9 Shopper',
            'street' => '500 Madison Ave',
            'city' => 'New York',
            'postal_code' => '10022',
            'country' => 'United States',
            'is_default' => true,
        ], $custHeaders)->assertStatus(201);
        $addrId = $addrRes->json('data.address.id');

        $otherUser = User::create([
            'name' => 'Other Customer',
            'email' => 'p9.other.' . uniqid() . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
        $otherHeaders = ['Authorization' => 'Bearer ' . $otherUser->createToken('p9_other')->plainTextToken];

        $this->resetAuth();
        $this->deleteJson("/api/v1/addresses/{$addrId}", [], $otherHeaders)->assertStatus(403);

        // 4. Browse categories, search & filter products, view details
        $this->resetAuth();
        $this->getJson('/api/v1/categories')->assertStatus(200);

        $this->resetAuth();
        $this->getJson('/api/v1/products?search=Phase9+Atelier')
            ->assertStatus(200)
            ->assertJsonFragment(['slug' => $product->slug]);

        $this->resetAuth();
        $this->getJson("/api/v1/products/{$product->slug}")
            ->assertStatus(200)
            ->assertJsonPath('data.product.id', $product->id);

        // 5. Add variant to cart & update quantity
        $this->resetAuth();
        $cartAdd = $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => 1,
        ], $custHeaders)->assertStatus(200);
        $cartItemId = $cartAdd->json('data.cart.items.0.id');

        $this->resetAuth();
        $this->putJson("/api/v1/cart/items/{$cartItemId}", [
            'quantity' => 2,
        ], $custHeaders)->assertStatus(200)->assertJsonPath('data.cart.items.0.quantity', 2);

        // 6. Validate promo code & apply to cart
        $this->resetAuth();
        $this->postJson('/api/v1/discounts/validate', [
            'code' => $promoCode,
            'subtotal' => 480.00,
        ], $custHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.discountAmount', 48);

        $this->resetAuth();
        $this->postJson('/api/v1/cart/coupon', ['code' => $promoCode], $custHeaders)->assertStatus(200);

        // 7. Complete checkout + sandbox payment
        $this->resetAuth();
        $chkRes = $this->postJson('/api/v1/checkout', [
            'full_name' => 'Phase9 Shopper',
            'email' => $custEmail,
            'phone' => '+1 555 888 1212',
            'street' => '500 Madison Ave',
            'city' => 'New York',
            'postal_code' => '10022',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p9_chk_' . uniqid(),
        ], $custHeaders)->assertStatus(201);

        $orderNo = $chkRes->json('data.order.orderNumber');
        $order = Order::with('items')->where('order_number', $orderNo)->firstOrFail();

        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p9_secret');

        $this->resetAuth();
        $payRes = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNo,
            'provider' => 'sandbox',
        ], $custHeaders)->assertStatus(201);

        $payPayload = json_encode([
            'event_id' => 'evt_p9_' . uniqid(),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $payRes->json('data.payment.paymentReference'),
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ]);

        $this->resetAuth();
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $payPayload, 'sbx_p9_secret'), 'CONTENT_TYPE' => 'application/json'],
            $payPayload
        )->assertStatus(200);

        $this->assertSame(8, (int) $variant->fresh()->stock);

        // 8. Order history & shipment creation + customer shipment view
        $this->resetAuth();
        $this->getJson('/api/v1/orders', $custHeaders)
            ->assertStatus(200)
            ->assertJsonFragment(['orderNumber' => $orderNo]);

        $this->resetAuth();
        $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->id,
            'carrier' => 'Sandbox Courier',
            'service_level' => 'express',
            'provider' => 'sandbox',
        ], $adminHeaders)->assertStatus(201);

        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$orderNo}/shipments", $custHeaders)
            ->assertStatus(200)
            ->assertJsonCount(1, 'data.shipments');

        // 9. Mark delivered -> return request + product review
        $order->update(['status' => 'Delivered', 'delivered_at' => now()->subDay()]);
        $orderItem = $order->items->firstOrFail();

        $this->resetAuth();
        $this->postJson('/api/v1/returns', [
            'order_number' => $orderNo,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $custHeaders)->assertStatus(201);

        $this->resetAuth();
        $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 5,
            'title' => 'Impeccable structure',
            'content' => 'Beautiful wool weight and clean shoulder line.',
        ], $custHeaders)->assertStatus(201);

        // 10. Logout
        $this->resetAuth();
        $this->postJson('/api/v1/auth/logout', [], $custHeaders)->assertStatus(200);
    }

    public function test_admin_dashboard_settings_promotions_and_rbac_security_audit(): void
    {
        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p9_admin_sec')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $customer = User::create([
            'name' => 'Phase9 NonAdmin',
            'email' => 'p9.nonadmin.' . uniqid() . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
        $custHeaders = ['Authorization' => 'Bearer ' . $customer->createToken('p9_cust_sec')->plainTextToken];

        // Customer cannot login to admin or access v1 admin endpoints
        $this->resetAuth();
        $this->postJson('/api/v1/admin/auth/login', [
            'email' => $customer->email,
            'password' => 'Pass1234!',
        ])->assertStatus(403);

        $this->resetAuth();
        $this->getJson('/api/v1/admin/dashboard', $custHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->putJson('/api/v1/admin/settings', ['general' => ['storeName' => 'Hacked']], $custHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->postJson('/api/v1/admin/promotions', ['code' => 'HACK50', 'discount_type' => 'percentage', 'value' => 50], $custHeaders)->assertStatus(403);

        // Admin dashboard returns real structured KPIs (never 501)
        $this->resetAuth();
        $dashRes = $this->getJson('/api/v1/admin/dashboard', $adminHeaders)->assertStatus(200);
        $dashRes->assertJsonStructure([
            'data' => [
                'kpis' => ['totalRevenue', 'ordersCount', 'newClients', 'averageOrderValue', 'returnRate'],
                'kpisByPeriod' => ['30d', 'quarter', 'ytd'],
                'summary' => ['pendingReturns', 'lowStockCount', 'activeProducts', 'totalCustomers'],
                'categorySales',
                'regionalSales',
            ],
        ]);

        // Admin settings GET & PUT persist to store_settings
        $this->resetAuth();
        $this->putJson('/api/v1/admin/settings', [
            'logistics' => [
                'freeShippingThreshold' => 300,
            ],
        ], $adminHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.settings.logistics.freeShippingThreshold', 300);

        $persisted = StoreSetting::getValue('admin_settings_logistics');
        $this->assertSame(300, (int) ($persisted['freeShippingThreshold'] ?? 0));

        // Admin promotions CRUD via v1 endpoints
        $code = 'P9PROMO' . strtoupper(substr(uniqid(), -4));
        $this->resetAuth();
        $pRes = $this->postJson('/api/v1/admin/promotions', [
            'code' => $code,
            'title' => 'Audit Promo',
            'discount_type' => 'fixed',
            'value' => 25,
        ], $adminHeaders)->assertStatus(201);
        $promoId = $pRes->json('data.promotion.id');

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/promotions/{$promoId}/toggle", [], $adminHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.promotion.status', 'Inactive');

        $this->resetAuth();
        $this->deleteJson("/api/v1/admin/promotions/{$promoId}", [], $adminHeaders)->assertStatus(200);
        $this->assertNull(Promotion::find($promoId));
    }
}
