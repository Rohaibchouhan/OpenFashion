<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\StoreSetting;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase8CustomerServiceTest extends TestCase
{
    protected function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    protected function makeCustomer(string $suffix): User
    {
        return User::create([
            'name' => "Phase8 Customer {$suffix}",
            'email' => "p8.{$suffix}." . uniqid() . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
    }

    protected function createProductWithVariant(string $adminToken, string $name, float $price, int $stock = 20): array
    {
        $this->resetAuth();
        $res = $this->postJson('/api/v1/admin/products', [
            'name' => $name,
            'sku' => 'VEL-P8-' . strtoupper(substr(uniqid(), -6)),
            'category_id' => 'women',
            'gender' => 'women',
            'price' => $price,
            'variation_type' => 'size',
            'variants' => [
                [
                    'sku' => 'VEL-P8V-' . strtoupper(substr(uniqid(), -6)),
                    'size' => 'M',
                    'stock' => $stock,
                    'price' => $price,
                ],
            ],
            'status' => 'active',
        ], ['Authorization' => 'Bearer ' . $adminToken])->assertStatus(201);

        $productId = (string) $res->json('data.product.id');
        $product = Product::findOrFail($productId);
        $variant = ProductVariant::where('product_id', $product->id)->firstOrFail();

        return [$product, $variant];
    }

    protected function createDeliveredOrder(User $customer, Product $product, ProductVariant $variant, int $qty = 2): Order
    {
        $token = $customer->createToken('p8_cust')->plainTextToken;
        $headers = ['Authorization' => 'Bearer ' . $token];

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => $qty,
        ], $headers)->assertStatus(200);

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
            'idempotency_key' => 'p8_chk_' . uniqid(),
        ], $headers)->assertStatus(201);

        $orderNo = $chk->json('data.order.orderNumber');
        $order = Order::with('items')->where('order_number', $orderNo)->firstOrFail();

        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p8_pay_secret');

        $this->resetAuth();
        $pay = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNo,
            'provider' => 'sandbox',
        ], $headers)->assertStatus(201);

        $payRef = $pay->json('data.payment.paymentReference');
        $payload = json_encode([
            'event_id' => 'evt_p8_pay_' . uniqid(),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $payRef,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ]);
        $sig = hash_hmac('sha256', $payload, 'sbx_p8_pay_secret');

        $this->resetAuth();
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => $sig, 'CONTENT_TYPE' => 'application/json'],
            $payload
        )->assertStatus(200);

        $order->update([
            'status' => 'Delivered',
            'delivered_at' => now()->subDays(2),
        ]);

        return $order->fresh('items');
    }

    public function test_returns_validation_window_inspection_restock_and_verified_refunds(): void
    {
        Storage::fake('public');

        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p8_admin')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        [$product, $variant] = $this->createProductWithVariant($adminToken, 'Phase8 Cashmere Coat', 320.00, 12);

        $custA = $this->makeCustomer('retA');
        $custAToken = $custA->createToken('p8_custA')->plainTextToken;
        $custAHeaders = ['Authorization' => 'Bearer ' . $custAToken];

        $custB = $this->makeCustomer('retB');
        $custBToken = $custB->createToken('p8_custB')->plainTextToken;
        $custBHeaders = ['Authorization' => 'Bearer ' . $custBToken];

        $order = $this->createDeliveredOrder($custA, $product, $variant, 2);
        $orderItem = $order->items->firstOrFail();

        // Stock was decremented by checkout+payment fulfillment from 12 -> 10
        $this->assertSame(10, (int) $variant->fresh()->stock);

        // Wrong customer cannot create return for CustA's order
        $this->resetAuth();
        $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $custBHeaders)->assertStatus(403);

        // Excess quantity rejected
        $this->resetAuth();
        $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 5,
            'reason' => 'wrong_size',
        ], $custAHeaders)->assertStatus(422);

        // Expired return window rejected
        $origWindow = StoreSetting::getValue('return_window_days', 30);
        StoreSetting::updateOrCreate(
            ['key' => 'return_window_days'],
            ['value' => '30', 'type' => 'integer', 'group' => 'returns']
        );
        $order->update(['delivered_at' => now()->subDays(45)]);

        $this->resetAuth();
        $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'changed_mind',
        ], $custAHeaders)->assertStatus(422);

        // Restore delivered_at within window & submit valid return with supporting image
        $order->update(['delivered_at' => now()->subDays(2)]);
        StoreSetting::updateOrCreate(
            ['key' => 'return_window_days'],
            ['value' => (string) ($origWindow ?: 30), 'type' => 'integer', 'group' => 'returns']
        );

        $idemKey = 'ret_idem_' . uniqid();
        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=');
        $this->resetAuth();
        $createRes = $this->post('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'damaged',
            'requested_action' => 'Refund',
            'customer_explanation' => 'Small seam defect on sleeve',
            'idempotency_key' => $idemKey,
            'images' => [UploadedFile::fake()->createWithContent('defect.png', $tinyPng)],
        ], array_merge($custAHeaders, ['Accept' => 'application/json']))->assertStatus(201);

        $returnId = $createRes->json('data.return.id');
        $this->assertNotEmpty($returnId);
        $this->assertSame('Requested', $createRes->json('data.return.status'));
        $this->assertNotEmpty($createRes->json('data.return.supportingImages'));

        // Duplicate idempotency rejected with 409
        $this->resetAuth();
        $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'damaged',
            'idempotency_key' => $idemKey,
        ], $custAHeaders)->assertStatus(409);

        // Second unit returned cleanly, then customer cancels that one
        $this->resetAuth();
        $secondRet = $this->postJson('/api/v1/returns', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'quantity' => 1,
            'reason' => 'changed_mind',
        ], $custAHeaders)->assertStatus(201);
        $secondRetId = $secondRet->json('data.return.id');

        $this->resetAuth();
        $this->postJson("/api/v1/returns/{$secondRetId}/cancel", ['reason' => 'Decided to keep'], $custAHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.return.status', 'Cancelled');

        // Invalid status jump Rejected -> Completed or Requested -> Completed blocked
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/returns/{$returnId}/status", [
            'status' => 'Completed',
        ], $adminHeaders)->assertStatus(422);

        // Admin transitions Requested -> Approved -> Received
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/returns/{$returnId}/status", [
            'status' => 'Approved',
            'carrier' => 'DHL Express',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.return.status', 'Approved');

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/returns/{$returnId}/status", [
            'status' => 'Received',
            'notes' => 'Package arrived at atelier QC bay',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.return.status', 'Received');

        // Attempting to restock a Damaged inspection outcome is rejected
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/inspection", [
            'inspection_outcome' => 'Damaged',
            'restock' => true,
        ], $adminHeaders)->assertStatus(422);

        // Attempting to refund before Accepted is rejected
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [], $adminHeaders)->assertStatus(422);

        // Inspect as Resellable + restock -> transitions to Accepted and restocks +1 unit via InventoryService
        $this->resetAuth();
        $inspectRes = $this->postJson("/api/v1/admin/returns/{$returnId}/inspection", [
            'inspection_outcome' => 'Resellable',
            'inspection_notes' => 'Unworn with tags intact; safe for resell',
            'restock' => true,
            'accept_return' => true,
        ], $adminHeaders)->assertStatus(200);

        $inspectRes->assertJsonPath('data.return.status', 'Accepted');
        $inspectRes->assertJsonPath('data.return.isRestocked', true);
        $this->assertSame(11, (int) $variant->fresh()->stock);

        // Duplicate inspection attempt cannot re-trigger restock
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/inspection", [
            'inspection_outcome' => 'Resellable',
            'restock' => true,
        ], $adminHeaders)->assertStatus(422);

        // Over-refund exceeding return amount is rejected
        $this->resetAuth();
        $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [
            'amount' => 9999.00,
        ], $adminHeaders)->assertStatus(422);

        // Partial refund processes (sandbox) and transitions towards Completed
        $partialIdem = 'ret_part_' . uniqid();
        $this->resetAuth();
        $partialRes = $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [
            'amount' => 1.00,
            'idempotency_key' => $partialIdem,
        ], $adminHeaders)->assertStatus(200);

        $partialStatus = $partialRes->json('data.return.status');
        // After a partial refund the return is in Accepted (partial) or Completed
        $this->assertContains($partialStatus, ['Accepted', 'Completed']);
        $this->assertGreaterThan(0.0, (float) $partialRes->json('data.return.refundedAmount'));

        // Duplicate refund idempotency key is blocked (conflict or status gate)
        $this->resetAuth();
        $dupRes = $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [
            'idempotency_key' => $partialIdem,
        ], $adminHeaders);
        $this->assertContains($dupRes->status(), [409, 422]);

        // Full settlement — refund remaining balance
        if ($partialStatus !== 'Completed') {
            $refundIdem = 'ret_full_' . uniqid();
            $this->resetAuth();
            $fullRes = $this->postJson("/api/v1/admin/returns/{$returnId}/refund", [
                'idempotency_key' => $refundIdem,
            ], $adminHeaders)->assertStatus(200);
            $fullRes->assertJsonPath('data.return.status', 'Completed');
            $this->assertGreaterThan(1.0, (float) $fullRes->json('data.return.refundedAmount'));
        }
    }

    public function test_exchanges_validate_stock_and_reserve_or_release_replacement_inventory(): void
    {
        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p8_exc_admin')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        [$origProd, $origVar] = $this->createProductWithVariant($adminToken, 'Phase8 Wool Trousers M', 180.00, 10);
        [$replProd, $replVar] = $this->createProductWithVariant($adminToken, 'Phase8 Cashmere Trousers L', 210.00, 3);

        $cust = $this->makeCustomer('exc');
        $custToken = $cust->createToken('p8_exc_cust')->plainTextToken;
        $custHeaders = ['Authorization' => 'Bearer ' . $custToken];

        $order = $this->createDeliveredOrder($cust, $origProd, $origVar, 2);
        $orderItem = $order->items->firstOrFail();

        // Request exceeding available replacement stock (3 available, requesting 4 on qty=2? qty=4 also fails item qty)
        $replVar->update(['stock' => 1]);
        $this->resetAuth();
        $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'replacement_product_id' => $replProd->id,
            'replacement_variant_id' => $replVar->id,
            'quantity' => 2,
            'reason' => 'wrong_size',
        ], $custHeaders)->assertStatus(422);

        $replVar->update(['stock' => 3]);

        // Valid exchange 1 -> Approved -> Dispatched (reserves then fulfills 1 unit)
        $this->resetAuth();
        $exc1Res = $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'replacement_product_id' => $replProd->id,
            'replacement_variant_id' => $replVar->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
            'customer_notes' => 'Need next size up',
        ], $custHeaders)->assertStatus(201);

        $exc1Id = $exc1Res->json('data.exchange.id');
        $this->assertEquals(30.00, (float) $exc1Res->json('data.exchange.priceDifference'));

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$exc1Id}/status", [
            'status' => 'Approved',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.exchange.status', 'Approved');
        $this->assertSame(1, (int) $replVar->fresh()->reserved_stock);

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$exc1Id}/status", [
            'status' => 'Dispatched',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.exchange.status', 'Dispatched');
        $this->assertSame(0, (int) $replVar->fresh()->reserved_stock);
        $this->assertSame(2, (int) $replVar->fresh()->stock);

        // Second exchange approved then rejected releases reservation
        $this->resetAuth();
        $exc2Res = $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $orderItem->id,
            'replacement_product_id' => $replProd->id,
            'replacement_variant_id' => $replVar->id,
            'quantity' => 1,
            'reason' => 'style_swap',
        ], $custHeaders)->assertStatus(201);
        $exc2Id = $exc2Res->json('data.exchange.id');

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$exc2Id}/status", ['status' => 'Approved'], $adminHeaders)->assertStatus(200);
        $this->assertSame(1, (int) $replVar->fresh()->reserved_stock);

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/exchanges/{$exc2Id}/status", ['status' => 'Rejected', 'admin_notes' => 'Item not returned in time'], $adminHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.exchange.status', 'Rejected');
        $this->assertSame(0, (int) $replVar->fresh()->reserved_stock);
        $this->assertSame(2, (int) $replVar->fresh()->stock);
    }

    public function test_reviews_purchase_verification_moderation_visibility_and_product_stats(): void
    {
        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p8_rev_admin')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        [$product, $variant] = $this->createProductWithVariant($adminToken, 'Phase8 Silk Trench', 450.00, 10);

        $buyer = $this->makeCustomer('revBuyer');
        $buyerToken = $buyer->createToken('p8_rev_b')->plainTextToken;
        $buyerHeaders = ['Authorization' => 'Bearer ' . $buyerToken];

        $nonBuyer = $this->makeCustomer('revNonBuyer');
        $nonBuyerToken = $nonBuyer->createToken('p8_rev_nb')->plainTextToken;
        $nonBuyerHeaders = ['Authorization' => 'Bearer ' . $nonBuyerToken];

        // Non-buyer rejected
        $this->resetAuth();
        $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 5,
            'title' => 'Never bought this',
            'content' => 'Trying to submit a review without purchase.',
        ], $nonBuyerHeaders)->assertStatus(422);

        // Delivered order unlocks review eligibility
        $this->createDeliveredOrder($buyer, $product, $variant, 1);

        // Out-of-range rating fails validation
        $this->resetAuth();
        $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 7,
            'content' => 'Invalid rating score here.',
        ], $buyerHeaders)->assertStatus(422);

        // Valid submission enters pending moderation (hidden from public listing)
        $origMod = StoreSetting::getValue('reviews_require_moderation', true);
        StoreSetting::updateOrCreate(
            ['key' => 'reviews_require_moderation'],
            ['value' => 'true', 'type' => 'boolean', 'group' => 'reviews']
        );

        $this->resetAuth();
        $revRes = $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 4,
            'title' => 'Structured drape',
            'content' => 'Tailoring and lining craftsmanship are exceptional.',
        ], $buyerHeaders)->assertStatus(201);

        $reviewId = $revRes->json('data.review.id');
        $this->assertSame('Pending', $revRes->json('data.review.status'));

        // Public reviews endpoint does NOT show pending reviews
        $this->resetAuth();
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertStatus(200)
            ->assertJsonPath('data.stats.totalReviews', 0)
            ->assertJsonCount(0, 'data.reviews');

        // Duplicate review rejected
        $this->resetAuth();
        $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 5,
            'content' => 'Trying a duplicate review for same product.',
        ], $buyerHeaders)->assertStatus(409);

        // Another user cannot edit/delete buyer's review
        $this->resetAuth();
        $this->putJson("/api/v1/reviews/{$reviewId}", [
            'rating' => 1,
            'content' => 'Hijack attempt on another customer review.',
        ], $nonBuyerHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->deleteJson("/api/v1/reviews/{$reviewId}", [], $nonBuyerHeaders)->assertStatus(403);

        // Owner updates review -> still pending until approved
        $this->resetAuth();
        $this->putJson("/api/v1/reviews/{$reviewId}", [
            'rating' => 5,
            'title' => 'Exceptional finish',
            'content' => 'Revised to 5 stars after wearing it in evening weather.',
        ], $buyerHeaders)->assertStatus(200)->assertJsonPath('data.review.rating', 5);

        // Admin approves review -> publicly visible & product rating/review_count updated
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/reviews/{$reviewId}/moderation", [
            'status' => 'approved',
            'note' => 'Verified buyer review approved',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.review.status', 'Published');

        $this->resetAuth();
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertStatus(200)
            ->assertJsonPath('data.stats.totalReviews', 1)
            ->assertJsonPath('data.stats.averageRating', 5)
            ->assertJsonCount(1, 'data.reviews');

        $freshProduct = $product->fresh();
        $this->assertSame(1, (int) $freshProduct->review_count);
        $this->assertEquals(5.0, (float) $freshProduct->rating);

        // Hiding review removes it from public endpoint & resets stats
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/reviews/{$reviewId}/moderation", [
            'status' => 'hidden',
            'note' => 'Temporarily hidden by concierge',
        ], $adminHeaders)->assertStatus(200)->assertJsonPath('data.review.status', 'Hidden');

        $this->resetAuth();
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertStatus(200)
            ->assertJsonPath('data.stats.totalReviews', 0)
            ->assertJsonCount(0, 'data.reviews');

        StoreSetting::updateOrCreate(
            ['key' => 'reviews_require_moderation'],
            ['value' => $origMod ? 'true' : 'false', 'type' => 'boolean', 'group' => 'reviews']
        );
    }

    public function test_notifications_and_support_requests_ownership_and_staff_workflow(): void
    {
        $admin = User::where('email', 'admin@velora.com')->firstOrFail();
        $adminToken = $admin->createToken('p8_sup_admin')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $custA = $this->makeCustomer('supA');
        $custAToken = $custA->createToken('p8_supA')->plainTextToken;
        $custAHeaders = ['Authorization' => 'Bearer ' . $custAToken];

        $custB = $this->makeCustomer('supB');
        $custBToken = $custB->createToken('p8_supB')->plainTextToken;
        $custBHeaders = ['Authorization' => 'Bearer ' . $custBToken];

        // Verify OrderLifecycleNotification skips mail channel when default mailer is log
        Config::set('mail.default', 'log');
        $notifInstance = new OrderLifecycleNotification('support.test', 'TEST-1', 'Test Notice', 'Message');
        $this->assertSame(['database'], $notifInstance->via($custA));

        $custA->notify($notifInstance);

        $this->resetAuth();
        $notifListRes = $this->getJson('/api/v1/notifications', $custAHeaders)->assertStatus(200);
        $notifId = $notifListRes->json('data.notifications.0.id');
        $this->assertGreaterThanOrEqual(1, (int) $notifListRes->json('data.unreadCount'));

        // Customer B cannot mark Customer A's notification read
        $this->resetAuth();
        $this->patchJson("/api/v1/notifications/{$notifId}/read", [], $custBHeaders)->assertStatus(403);

        // Customer A marks single notification read, then marks all read
        $this->resetAuth();
        $this->patchJson("/api/v1/notifications/{$notifId}/read", [], $custAHeaders)->assertStatus(200);

        $this->resetAuth();
        $this->patchJson('/api/v1/notifications/read-all', [], $custAHeaders)->assertStatus(200);

        // Customer A submits a support ticket
        $this->resetAuth();
        $supCreate = $this->postJson('/api/v1/support-requests', [
            'name' => $custA->name,
            'email' => $custA->email,
            'subject' => 'Sizing consultation for Wool Coat',
            'message' => 'Should I size down for an oversized drape?',
        ], $custAHeaders)->assertStatus(201);

        $ticketId = $supCreate->json('data.supportRequest.id');
        $this->assertStringStartsWith('SUP-', $supCreate->json('data.supportRequest.ticketReference'));

        // Customer B cannot view or reply to Customer A's ticket
        $this->resetAuth();
        $this->getJson("/api/v1/support-requests/{$ticketId}", $custBHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->postJson("/api/v1/support-requests/{$ticketId}/reply", [
            'message' => 'Unauthorized reply attempt',
        ], $custBHeaders)->assertStatus(403);

        // Customer B cannot call admin support reply endpoint
        $this->resetAuth();
        $this->postJson("/api/v1/admin/support-requests/{$ticketId}/reply", [
            'message' => 'Unauthorized staff reply',
        ], $custBHeaders)->assertStatus(403);

        // Authorized admin replies and resolves ticket -> sends notification to Customer A
        $this->resetAuth();
        $adminReply = $this->postJson("/api/v1/admin/support-requests/{$ticketId}/reply", [
            'message' => 'For a tailored shoulder fit, we recommend taking your true size.',
            'status' => 'Resolved',
        ], $adminHeaders)->assertStatus(200);

        $adminReply->assertJsonPath('data.supportRequest.status', 'Resolved');
        $adminReply->assertJsonCount(1, 'data.supportRequest.responses');

        $this->resetAuth();
        $custReply = $this->postJson("/api/v1/support-requests/{$ticketId}/reply", [
            'message' => 'Thank you, that helps!',
        ], $custAHeaders)->assertStatus(200);

        $custReply->assertJsonPath('data.supportRequest.status', 'Open');
        $custReply->assertJsonCount(2, 'data.supportRequest.responses');
    }
}
