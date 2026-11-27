<?php

namespace Tests\Feature;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase5CartAndCheckoutTest extends TestCase
{
    protected function makeCustomer(string $suffix): User
    {
        return User::create([
            'name' => "Customer {$suffix}",
            'email' => "cust.{$suffix}." . uniqid() . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
    }

    public function test_cart_operations_variantless_and_variant_persistence_and_validation(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p5_admin')->plainTextToken;

        // Create published variantless product ($120 regular -> $90 sale) with stock 5
        $noVar = $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Silk Tie',
                'sku' => 'VEL-TIE-P5',
                'category_id' => 'accessories',
                'gender' => 'men',
                'price' => 120.00,
                'sale_price' => 90.00,
                'variation_type' => 'none',
                'stock' => 5,
                'status' => 'active',
            ])->assertStatus(201);

        $noVarProdId = $noVar->json('data.product.id');

        // Create unpublished draft product
        $draftRes = $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Draft Jacket',
                'sku' => 'VEL-DRF-P5',
                'category_id' => 'men',
                'gender' => 'men',
                'price' => 300.00,
                'stock' => 5,
                'status' => 'draft',
            ])->assertStatus(201);
        $draftId = $draftRes->json('data.product.id');

        // Guest adds variantless product (does NOT reserve stock)
        $this->app['auth']->forgetGuards();
        $guestRes = $this->postJson('/api/v1/cart/items', [
            'product_id' => $noVarProdId,
            'quantity' => 2,
            // Attempt frontend price spoofing (must be ignored)
            'price' => 1.00,
            'total' => 2.00,
        ]);

        $guestRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.cart.totalItems', 2)
            ->assertJsonPath('data.cart.subtotal', 180); // 2 * $90 sale price

        $guestToken = $guestRes->json('data.cart.sessionToken');
        $this->assertGreaterThanOrEqual(32, strlen($guestToken));
        $itemId = $guestRes->json('data.cart.items.0.id');

        // Adding to cart must NOT reserve inventory
        $noVarVariant = ProductVariant::where('product_id', $noVarProdId)->firstOrFail();
        $this->assertSame(0, $noVarVariant->reserved_stock);

        // Guest adds seeded variant product (prod-01)
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', [
                'product_id' => 'prod-01',
                'color' => 'Camel',
                'size' => '48 / M',
                'quantity' => 1,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.cart.totalItems', 3);

        // Update item quantity
        $this->withHeader('X-Session-Token', $guestToken)
            ->putJson("/api/v1/cart/items/{$itemId}", ['quantity' => 3])
            ->assertStatus(200)
            ->assertJsonPath('data.cart.items.0.quantity', 3);

        // Exceeding available stock (6 > 5) rejected with 422
        $this->withHeader('X-Session-Token', $guestToken)
            ->putJson("/api/v1/cart/items/{$itemId}", ['quantity' => 6])
            ->assertStatus(422);

        // Unpublished product rejected
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', ['product_id' => $draftId, 'quantity' => 1])
            ->assertStatus(422);

        // Invalid product & mismatched variant rejected
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', ['product_id' => 'non-existent-id', 'quantity' => 1])
            ->assertStatus(422);

        $otherVariant = ProductVariant::where('product_id', '!=', $noVarProdId)->firstOrFail();
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', [
                'product_id' => $noVarProdId,
                'variant_id' => $otherVariant->id,
                'quantity' => 1,
            ])
            ->assertStatus(422);

        // Remove single item and verify persistence, then clear cart
        $this->withHeader('X-Session-Token', $guestToken)
            ->deleteJson("/api/v1/cart/items/{$itemId}")
            ->assertStatus(200)
            ->assertJsonPath('data.cart.totalItems', 1);

        $this->withHeader('X-Session-Token', $guestToken)
            ->deleteJson('/api/v1/cart')
            ->assertStatus(200)
            ->assertJsonPath('data.cart.totalItems', 0);
    }

    public function test_guest_to_customer_cart_merge_and_cart_access_protection(): void
    {
        $customerA = $this->makeCustomer('A');
        $customerB = $this->makeCustomer('B');

        $variant = ProductVariant::where('sku', 'VEL-CT-CAM-S')->firstOrFail();
        $variant->update(['stock' => 4, 'reserved_stock' => 0, 'damaged_stock' => 0]);

        // Customer A already has 2 units in their cart
        $tokenA = $customerA->createToken('custA')->plainTextToken;
        $addCustomer = $this->withHeader('Authorization', 'Bearer ' . $tokenA)
            ->postJson('/api/v1/cart/items', [
                'product_id' => 'prod-01',
                'variant_id' => $variant->id,
                'quantity' => 2,
            ])->assertStatus(200);
        $custASessionToken = $addCustomer->json('data.cart.sessionToken');
        $custAItemId = $addCustomer->json('data.cart.items.0.id');

        // Guest adds 3 units of the same variant (combined = 5, available = 4 -> merge should cap at 4!)
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $guestToken = bin2hex(random_bytes(24));
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', [
                'product_id' => 'prod-01',
                'variant_id' => $variant->id,
                'quantity' => 3,
            ])->assertStatus(200);

        // Security check: Guest cannot probe Customer A's cart token (403)
        $this->withHeader('X-Session-Token', $custASessionToken)
            ->getJson('/api/v1/cart')
            ->assertStatus(403);

        // Security check: Customer B cannot mutate Customer A's cart item ID (403)
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $tokenB = $customerB->createToken('custB')->plainTextToken;
        $this->withHeader('Authorization', 'Bearer ' . $tokenB)
            ->putJson("/api/v1/cart/items/{$custAItemId}", ['quantity' => 1])
            ->assertStatus(403);

        // Merge guest cart into Customer A -> combined capped at 4 & report recorded
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $mergeRes = $this->withHeader('Authorization', 'Bearer ' . $tokenA)
            ->postJson('/api/v1/cart/merge', ['session_token' => $guestToken]);

        $mergeRes->assertStatus(200)
            ->assertJsonPath('data.cart.totalItems', 4)
            ->assertJsonPath('data.mergeReport.mergedCount', 1);
        $this->assertNotEmpty($mergeRes->json('data.mergeReport.adjustedItems'));
        $this->assertNull(Cart::where('session_token', $guestToken)->first());
    }

    public function test_coupons_validation_recalculation_and_non_redemption_until_order(): void
    {
        $guestToken = bin2hex(random_bytes(24));

        // Create expired and fixed min-order coupons
        Promotion::create([
            'code' => 'EXPIRED50',
            'discount_type' => 'fixed',
            'value' => 50,
            'min_order' => 0,
            'is_active' => true,
            'expires_at' => now()->subDay(),
        ]);

        Promotion::create([
            'code' => 'MIN200FIX',
            'discount_type' => 'fixed',
            'value' => 40,
            'min_order' => 200,
            'is_active' => true,
        ]);

        // Add 1 unit of Camel Coat ($580)
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', [
                'product_id' => 'prod-01',
                'color' => 'Camel',
                'size' => '48 / M',
                'quantity' => 1,
            ])->assertStatus(200);

        // Invalid & expired coupons rejected
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/coupon', ['code' => 'NO_SUCH_CODE'])
            ->assertStatus(422);

        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/coupon', ['code' => 'EXPIRED50'])
            ->assertStatus(422);

        // Valid percentage coupon applies without incrementing times_used
        $velora15 = Promotion::where('code', 'VELORA15')->firstOrFail();
        $usedBefore = $velora15->times_used;

        $applyRes = $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/coupon', ['code' => 'VELORA15']);
        $applyRes->assertStatus(200)
            ->assertJsonPath('data.cart.subtotal', 580)
            ->assertJsonPath('data.cart.discount', 87) // 15% of 580
            ->assertJsonPath('data.cart.appliedPromo.code', 'VELORA15');

        $this->assertSame($usedBefore, $velora15->fresh()->times_used);

        // Update qty to 2 -> discount recalculates dynamically (15% of 1160 = 174)
        $itemId = $applyRes->json('data.cart.items.0.id');
        $this->withHeader('X-Session-Token', $guestToken)
            ->putJson("/api/v1/cart/items/{$itemId}", ['quantity' => 2])
            ->assertStatus(200)
            ->assertJsonPath('data.cart.subtotal', 1160)
            ->assertJsonPath('data.cart.discount', 174);

        // Remove coupon & verify minimum purchase check with cheaper item
        $this->withHeader('X-Session-Token', $guestToken)
            ->deleteJson('/api/v1/cart/coupon')
            ->assertStatus(200)
            ->assertJsonPath('data.cart.discount', 0);

        $this->withHeader('X-Session-Token', $guestToken)->deleteJson('/api/v1/cart')->assertStatus(200);

        // Add cheaper product (< $200)
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p5_cheap')->plainTextToken;
        $cheap = $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Cotton Scarf',
                'sku' => 'VEL-CH-P5',
                'category_id' => 'accessories',
                'gender' => 'unisex',
                'price' => 100.00,
                'variation_type' => 'none',
                'stock' => 5,
                'status' => 'active',
            ])->assertStatus(201);
        $cheapId = $cheap->json('data.product.id');

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/items', ['product_id' => $cheapId, 'quantity' => 1])
            ->assertStatus(200);

        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/coupon', ['code' => 'MIN200FIX'])
            ->assertStatus(422);

        // Bump qty to 2 ($200) -> MIN200FIX applies -> drop qty back to 1 ($100) -> coupon removed automatically
        $cheapItemId = Cart::where('session_token', $guestToken)->firstOrFail()->items()->firstOrFail()->id;
        $this->withHeader('X-Session-Token', $guestToken)
            ->putJson("/api/v1/cart/items/{$cheapItemId}", ['quantity' => 2])
            ->assertStatus(200);

        $this->withHeader('X-Session-Token', $guestToken)
            ->postJson('/api/v1/cart/coupon', ['code' => 'MIN200FIX'])
            ->assertStatus(200)
            ->assertJsonPath('data.cart.discount', 40);

        $this->withHeader('X-Session-Token', $guestToken)
            ->putJson("/api/v1/cart/items/{$cheapItemId}", ['quantity' => 1])
            ->assertStatus(200)
            ->assertJsonPath('data.cart.discount', 0)
            ->assertJsonPath('data.cart.appliedPromo', null);
    }

    public function test_checkout_validation_reservation_idempotency_and_price_change_guard(): void
    {
        $customer = $this->makeCustomer('Chk');
        $token = $customer->createToken('p5_chk')->plainTextToken;

        $variant = ProductVariant::where('sku', 'VEL-CT-CAM-S')->firstOrFail();
        $variant->update(['stock' => 5, 'reserved_stock' => 0, 'damaged_stock' => 0]);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/cart/items', [
                'product_id' => 'prod-01',
                'variant_id' => $variant->id,
                'quantity' => 2,
            ])->assertStatus(200);

        // Validation & summary endpoints
        $summaryRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/checkout/summary', ['shipping_method' => 'express'])
            ->assertStatus(200)
            ->assertJsonPath('data.valid', true);

        $expectedTotal = $summaryRes->json('data.summary.total');

        // Missing address / invalid email rejected (422)
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'A',
                'email' => 'not-an-email',
            ])
            ->assertStatus(422);

        // Price manipulation / changed price rejected cleanly & stock stays unreserved
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'Elena Checkout',
                'email' => $customer->email,
                'phone' => '+1555123456',
                'street' => '550 Madison Ave',
                'city' => 'New York',
                'postal_code' => '10022',
                'country' => 'United States',
                'shipping_method' => 'express',
                'expected_total' => 1.00,
            ])
            ->assertStatus(422);

        $variant->refresh();
        $this->assertSame(0, $variant->reserved_stock);

        // Valid checkout creates UNPAID pending order and reserves stock (physical stock untouched)
        $idempotencyKey = (string) Str::uuid();
        $checkoutRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'Elena Checkout',
                'email' => $customer->email,
                'phone' => '+1555123456',
                'street' => '550 Madison Ave',
                'city' => 'New York',
                'postal_code' => '10022',
                'country' => 'United States',
                'billing_same_as_shipping' => false,
                'billing_full_name' => 'Elena Billing',
                'billing_street' => '100 Fifth Ave',
                'billing_city' => 'New York',
                'billing_postal_code' => '10011',
                'billing_country' => 'United States',
                'shipping_method' => 'express',
                'payment_method' => 'card',
                'expected_total' => $expectedTotal,
                'idempotency_key' => $idempotencyKey,
            ]);

        $checkoutRes->assertStatus(201)
            ->assertJsonPath('data.order.status', 'Pending')
            ->assertJsonPath('data.order.paymentStatus', 'Pending')
            ->assertJsonPath('data.order.checkoutStatus', 'pending_payment');

        $orderNumber = $checkoutRes->json('data.order.orderNumber');
        $this->assertSame(0, Payment::where('order_id', $orderNumber)->count());

        $variant->refresh();
        $this->assertSame(5, $variant->stock); // Physical stock NOT deducted
        $this->assertSame(2, $variant->reserved_stock); // Reserved incremented atomically
        $this->assertSame(3, $variant->available_stock);

        $this->assertDatabaseHas('inventory_movements', [
            'variant_id' => $variant->id,
            'type' => 'order_reservation',
            'reference_id' => $orderNumber,
        ]);

        // Duplicate submission rejected with 409 Conflict
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'Elena Checkout',
                'email' => $customer->email,
                'phone' => '+1555123456',
                'street' => '550 Madison Ave',
                'city' => 'New York',
                'postal_code' => '10022',
                'country' => 'United States',
                'shipping_method' => 'express',
                'idempotency_key' => $idempotencyKey,
            ])
            ->assertStatus(409);

        // Unauthorized user cannot cancel Customer's order reservation (403)
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $otherCust = $this->makeCustomer('Other');
        $otherToken = $otherCust->createToken('other_chk')->plainTextToken;
        $this->withHeader('Authorization', 'Bearer ' . $otherToken)
            ->postJson("/api/v1/checkout/{$orderNumber}/cancel")
            ->assertStatus(403);

        // Owner cancels checkout -> releases reservation once (double-release idempotent!)
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/checkout/{$orderNumber}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.order.checkoutStatus', 'cancelled');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/checkout/{$orderNumber}/cancel")
            ->assertStatus(200);

        $variant->refresh();
        $this->assertSame(0, $variant->reserved_stock);
        $this->assertSame(1, InventoryMovement::where('variant_id', $variant->id)->where('type', 'reservation_release')->where('reference_id', $orderNumber)->count());
    }

    public function test_expired_reservation_and_guest_cart_cleanup_commands_and_oversell_prevention(): void
    {
        $variant = ProductVariant::where('sku', 'VEL-CT-CAM-S')->firstOrFail();
        $variant->update(['stock' => 2, 'reserved_stock' => 0, 'damaged_stock' => 0]);

        // Guest 1 checks out all 2 remaining units
        $guest1 = bin2hex(random_bytes(24));
        $this->withHeader('X-Session-Token', $guest1)
            ->postJson('/api/v1/cart/items', ['product_id' => 'prod-01', 'variant_id' => $variant->id, 'quantity' => 2])
            ->assertStatus(200);

        // Guest 2 puts the 2 units in bag before Guest 1 completes checkout
        $guest2 = bin2hex(random_bytes(24));
        $this->withHeader('X-Session-Token', $guest2)
            ->postJson('/api/v1/cart/items', ['product_id' => 'prod-01', 'variant_id' => $variant->id, 'quantity' => 2])
            ->assertStatus(200);

        // Guest 1 submits checkout -> reserves the 2 units
        $g1OrderRes = $this->withHeader('X-Session-Token', $guest1)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'Guest One',
                'email' => 'guest1@example.com',
                'phone' => '+15550001111',
                'street' => '100 Park Ave',
                'city' => 'New York',
                'postal_code' => '10001',
                'country' => 'United States',
                'shipping_method' => 'standard',
            ])->assertStatus(201);

        $orderNum = $g1OrderRes->json('data.order.orderNumber');

        // Guest 2 attempts checkout -> must FAIL (422) and prevent overselling!
        $this->withHeader('X-Session-Token', $guest2)
            ->postJson('/api/v1/checkout', [
                'full_name' => 'Guest Two',
                'email' => 'guest2@example.com',
                'phone' => '+15550002222',
                'street' => '200 Park Ave',
                'city' => 'New York',
                'postal_code' => '10002',
                'country' => 'United States',
                'shipping_method' => 'standard',
            ])->assertStatus(422);

        $variant->refresh();
        $this->assertSame(2, $variant->reserved_stock);

        // Expire Guest 1's reservation window and run scheduled cleanup command
        Order::where('order_number', $orderNum)->update(['reservation_expires_at' => now()->subMinutes(5)]);

        $this->artisan('checkout:release-expired-reservations')->assertExitCode(0);
        // Running a second time is safe/idempotent
        $this->artisan('checkout:release-expired-reservations')->assertExitCode(0);

        $variant->refresh();
        $this->assertSame(0, $variant->reserved_stock);
        $this->assertSame('expired', Order::where('order_number', $orderNum)->firstOrFail()->checkout_status);

        // Expired guest cart cleanup command purges expired guest carts
        Cart::where('session_token', $guest2)->update(['expires_at' => now()->subDay()]);
        $this->artisan('carts:cleanup-expired')->assertExitCode(0);
        $this->assertNull(Cart::where('session_token', $guest2)->first());
    }
}
