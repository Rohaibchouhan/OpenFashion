<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class Phase6OrdersAndPaymentsTest extends TestCase
{
    protected function makeCustomer(string $suffix): User
    {
        return User::create([
            'name' => "Phase6 Customer {$suffix}",
            'email' => "p6.{$suffix}." . uniqid() . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
    }

    protected function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    protected function stripeSignature(string $payload, string $secret, ?int $timestamp = null): string
    {
        $ts = $timestamp ?? time();
        $sig = hash_hmac('sha256', "{$ts}.{$payload}", $secret);
        return "t={$ts},v1={$sig}";
    }

    protected function createPublishedProduct(string $adminToken, string $name, string $sku, float $price, ?float $salePrice, int $stock): string
    {
        $this->resetAuth();
        $res = $this->postJson('/api/v1/admin/products', [
            'name' => $name,
            'sku' => $sku,
            'category_id' => 'men',
            'gender' => 'men',
            'price' => $price,
            'sale_price' => $salePrice,
            'variation_type' => 'none',
            'stock' => $stock,
            'status' => 'active',
        ], ['Authorization' => 'Bearer ' . $adminToken])->assertStatus(201);

        return (string) $res->json('data.product.id');
    }

    protected function placeCustomerOrder(User $customer, string $productId, int $qty, string $paymentMethod = 'card', ?string $idempotencyKey = null): array
    {
        $token = $customer->createToken('p6_cust')->plainTextToken;
        $headers = ['Authorization' => 'Bearer ' . $token];

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $productId,
            'quantity' => $qty,
        ], $headers)->assertStatus(200);

        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 210 9999',
            'street' => '742 Mercer Street',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => $paymentMethod,
            'idempotency_key' => $idempotencyKey ?: ('chk_' . uniqid()),
        ], $headers)->assertStatus(201);

        return [$token, $chk->json('data.order')];
    }

    protected function productVariant(string $productId): ProductVariant
    {
        return ProductVariant::where('product_id', $productId)->firstOrFail();
    }

    public function test_checkout_order_snapshots_immutability_and_duplicate_idempotency(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p6_admin')->plainTextToken;
        $sku = 'VEL-P6-SNAP-' . strtoupper(substr(uniqid(), -5));
        $productId = $this->createPublishedProduct($adminToken, 'Cashmere Trench Coat', $sku, 220.00, 180.00, 10);

        $customer = $this->makeCustomer('snap');
        $idem = 'idem_snap_' . uniqid();
        [$custToken, $orderData] = $this->placeCustomerOrder($customer, $productId, 2, 'card', $idem);

        $order = Order::where('order_number', $orderData['orderNumber'])->firstOrFail();
        $this->assertEquals('Pending', $order->status);
        $this->assertEquals('Pending', $order->payment_status);

        $variant = $this->productVariant($productId);
        $this->assertEquals(10, $variant->stock);
        $this->assertEquals(2, $variant->reserved_stock);

        // Mutate product name & price AFTER order placement
        $this->resetAuth();
        $this->putJson("/api/v1/admin/products/{$productId}", [
            'name' => 'Renamed Luxury Coat',
            'price' => 450.00,
            'sale_price' => 390.00,
        ], ['Authorization' => 'Bearer ' . $adminToken])->assertStatus(200);

        // Historical order snapshot stays untouched
        $this->resetAuth();
        $fetched = $this->getJson("/api/v1/orders/{$order->order_number}", [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200);

        $this->assertEquals('Cashmere Trench Coat', $fetched->json('data.order.items.0.title'));
        $this->assertEquals(180.0, (float) $fetched->json('data.order.items.0.price'));

        // Duplicate checkout with same idempotency_key returns 409 Conflict
        $this->resetAuth();
        $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 210 9999',
            'street' => '742 Mercer Street',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => $idem,
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(409);
    }

    public function test_customer_and_guest_order_ownership_verification(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p6_admin_own')->plainTextToken;
        $productId = $this->createPublishedProduct($adminToken, 'Linen Blazer', 'VEL-P6-OWN-' . strtoupper(substr(uniqid(), -5)), 150.00, null, 8);

        $custA = $this->makeCustomer('ownerA');
        $custB = $this->makeCustomer('ownerB');

        [$tokenA, $orderA] = $this->placeCustomerOrder($custA, $productId, 1, 'card');
        $tokenB = $custB->createToken('p6_custB')->plainTextToken;

        // Unauthenticated -> 401
        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$orderA['orderNumber']}")->assertStatus(401);

        // Wrong customer -> 403
        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$orderA['orderNumber']}", [
            'Authorization' => 'Bearer ' . $tokenB,
        ])->assertStatus(403);

        // Owner sees order list and single order
        $this->resetAuth();
        $list = $this->getJson('/api/v1/orders', [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(200);
        $this->assertContains($orderA['orderNumber'], collect($list->json('data.orders'))->pluck('orderNumber')->all());

        // Guest checkout receives guestAccessToken
        $this->resetAuth();
        $guestSession = bin2hex(random_bytes(16));
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 1], [
            'X-Session-Token' => $guestSession,
        ])->assertStatus(200);

        $this->resetAuth();
        $guestChk = $this->postJson('/api/v1/checkout', [
            'full_name' => 'Guest Buyer',
            'email' => 'guest.p6@velora.com',
            'phone' => '+1 555 000 1234',
            'street' => '100 Greene St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'g_chk_' . uniqid(),
        ], ['X-Session-Token' => $guestSession])->assertStatus(201);

        $guestOrderNo = $guestChk->json('data.order.orderNumber');
        $guestAccessToken = $guestChk->json('data.order.guestAccessToken');
        $this->assertNotEmpty($guestAccessToken);

        // Missing or wrong token -> 403
        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$guestOrderNo}")->assertStatus(403);
        $this->getJson("/api/v1/orders/{$guestOrderNo}?guest_token=invalid_token")->assertStatus(403);

        // Mismatched email -> 403
        $this->getJson("/api/v1/orders/{$guestOrderNo}?guest_token={$guestAccessToken}&email=wrong@velora.com")
            ->assertStatus(403);

        // Valid token & email -> 200
        $this->getJson("/api/v1/orders/{$guestOrderNo}?guest_token={$guestAccessToken}&email=guest.p6@velora.com")
            ->assertStatus(200)
            ->assertJsonPath('data.order.orderNumber', $guestOrderNo);
    }

    public function test_stripe_payment_webhook_verification_idempotency_out_of_order_and_reconciliation(): void
    {
        Config::set('services.payments.driver', 'stripe');
        Config::set('services.stripe.secret', 'sk_test_velora_secret');
        Config::set('services.stripe.webhook_secret', 'whsec_velora_secret');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p6_admin_stripe')->plainTextToken;
        $productId = $this->createPublishedProduct($adminToken, 'Silk Shirt', 'VEL-P6-STR-' . strtoupper(substr(uniqid(), -5)), 100.00, null, 10);

        $cust = $this->makeCustomer('stripe');
        [$custToken, $orderData] = $this->placeCustomerOrder($cust, $productId, 2, 'card');
        $order = Order::where('order_number', $orderData['orderNumber'])->firstOrFail();

        Http::fake([
            'https://api.stripe.com/v1/checkout/sessions' => Http::response([
                'id' => 'cs_test_velora_001',
                'payment_intent' => 'pi_test_velora_001',
                'url' => 'https://checkout.stripe.com/c/pay/cs_test_velora_001',
                'expires_at' => now()->addMinutes(30)->timestamp,
            ], 200),
            'https://api.stripe.com/v1/checkout/sessions/cs_test_rec_002' => Http::response([
                'id' => 'cs_test_rec_002',
                'payment_intent' => 'pi_test_rec_002',
                'payment_status' => 'paid',
                'status' => 'complete',
                'currency' => 'usd',
            ], 200),
        ]);

        // Initiate Stripe Checkout payment
        $this->resetAuth();
        $payRes = $this->postJson('/api/v1/payments/create', [
            'order_number' => $order->order_number,
            'provider' => 'stripe',
            'idempotency_key' => 'pay_str_' . uniqid(),
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(201);

        $paymentRef = $payRes->json('data.payment.paymentReference');
        $this->assertEquals('https://checkout.stripe.com/c/pay/cs_test_velora_001', $payRes->json('data.checkoutUrl'));

        // Reject invalid signature -> 400
        $this->resetAuth();
        $badPayload = json_encode(['id' => 'evt_bad', 'type' => 'checkout.session.completed']);
        $this->postJson('/api/v1/payments/webhooks/stripe', json_decode($badPayload, true), [
            'Stripe-Signature' => 't=123,v1=invalid',
        ])->assertStatus(400);

        // Send valid Stripe webhook
        $eventId = 'evt_stripe_ok_' . uniqid();
        $okPayloadArray = [
            'id' => $eventId,
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_velora_001',
                    'payment_intent' => 'pi_test_velora_001',
                    'amount_total' => (int) round((float) $order->total_amount * 100),
                    'currency' => strtolower($order->currency ?: 'USD'),
                    'payment_method_types' => ['card'],
                    'metadata' => [
                        'order_id' => $order->id,
                        'order_number' => $order->order_number,
                        'payment_reference' => $paymentRef,
                    ],
                ],
            ],
        ];
        $rawOkPayload = json_encode($okPayloadArray);
        $sigOk = $this->stripeSignature($rawOkPayload, 'whsec_velora_secret');

        $this->call(
            'POST',
            '/api/v1/payments/webhooks/stripe',
            [],
            [],
            [],
            ['HTTP_STRIPE_SIGNATURE' => $sigOk, 'CONTENT_TYPE' => 'application/json'],
            $rawOkPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'success');

        $order->refresh();
        $this->assertEquals('Confirmed', $order->status);
        $this->assertEquals('Paid', $order->payment_status);

        // Stock finalized: physical stock deducted from 10 to 8, reserved dropped from 2 to 0
        $variant = $this->productVariant($productId);
        $this->assertEquals(8, $variant->stock);
        $this->assertEquals(0, $variant->reserved_stock);

        // Notification stored in database
        $this->assertGreaterThan(0, DB::table('notifications')->where('notifiable_id', $cust->id)->count());

        // Replay identical webhook event -> duplicate, no second stock deduction
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/stripe',
            [],
            [],
            [],
            ['HTTP_STRIPE_SIGNATURE' => $sigOk, 'CONTENT_TYPE' => 'application/json'],
            $rawOkPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'duplicate');

        $variant->refresh();
        $this->assertEquals(8, $variant->stock);

        // Out-of-order failed webhook AFTER Paid -> ignored safely
        $lateFailPayload = json_encode([
            'id' => 'evt_late_fail_' . uniqid(),
            'type' => 'payment_intent.payment_failed',
            'data' => [
                'object' => [
                    'id' => 'pi_test_velora_001',
                    'metadata' => [
                        'order_id' => $order->id,
                        'payment_reference' => $paymentRef,
                    ],
                    'last_payment_error' => ['message' => 'Delayed timeout'],
                ],
            ],
        ]);
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/stripe',
            [],
            [],
            [],
            ['HTTP_STRIPE_SIGNATURE' => $this->stripeSignature($lateFailPayload, 'whsec_velora_secret'), 'CONTENT_TYPE' => 'application/json'],
            $lateFailPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'ignored_out_of_order');

        $order->refresh();
        $this->assertEquals('Paid', $order->payment_status);
        $this->assertEquals('Confirmed', $order->status);

        // Reconciliation test on second order via GET /api/v1/payments/{ref}?reconcile=1
        [$custToken2, $orderData2] = $this->placeCustomerOrder($cust, $productId, 1, 'card');
        $order2 = Order::where('order_number', $orderData2['orderNumber'])->firstOrFail();

        $pendingPayment = Payment::create([
            'order_id' => $order2->id,
            'payment_reference' => 'PAY-REC-' . strtoupper(uniqid()),
            'provider' => 'stripe',
            'transaction_id' => 'pi_test_rec_002',
            'amount' => $order2->total_amount,
            'currency' => $order2->currency ?: 'USD',
            'status' => 'pending',
            'metadata' => ['stripe_session_id' => 'cs_test_rec_002'],
        ]);

        $this->resetAuth();
        $this->getJson("/api/v1/payments/{$pendingPayment->payment_reference}?reconcile=1", [
            'Authorization' => 'Bearer ' . $custToken2,
        ])->assertStatus(200)
            ->assertJsonPath('data.payment.status', 'successful')
            ->assertJsonPath('data.order.status', 'Confirmed')
            ->assertJsonPath('data.order.paymentStatus', 'Paid');
    }

    public function test_sandbox_amount_mismatch_failure_reservation_release_and_retry(): void
    {
        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_secret_phase6');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p6_admin_sbx')->plainTextToken;
        $productId = $this->createPublishedProduct($adminToken, 'Wool Trousers', 'VEL-P6-SBX-' . strtoupper(substr(uniqid(), -5)), 140.00, null, 6);

        $this->resetAuth();
        $guestSession = bin2hex(random_bytes(16));
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 2], [
            'X-Session-Token' => $guestSession,
        ])->assertStatus(200);

        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => 'Sandbox Guest',
            'email' => 'sbx.guest@velora.com',
            'phone' => '+1 555 987 6543',
            'street' => '55 Crosby St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'sbx_chk_' . uniqid(),
        ], ['X-Session-Token' => $guestSession])->assertStatus(201);

        $orderNumber = $chk->json('data.order.orderNumber');
        $guestToken = $chk->json('data.order.guestAccessToken');
        $this->assertNotEmpty($guestToken);
        $order = Order::where('order_number', $orderNumber)->firstOrFail();

        // Initiate attempt #1
        $this->resetAuth();
        $pay1 = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNumber,
            'provider' => 'sandbox',
            'guest_token' => $guestToken,
        ])->assertStatus(201);
        $ref1 = $pay1->json('data.payment.paymentReference');

        // Tampered amount mismatch webhook rejected from marking Paid
        $mismatchPayload = json_encode([
            'event_id' => 'evt_sbx_mismatch_' . uniqid(),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $ref1,
            'amount' => 1.00,
            'currency' => 'USD',
        ]);
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $mismatchPayload, 'sbx_secret_phase6'), 'CONTENT_TYPE' => 'application/json'],
            $mismatchPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'mismatch');

        $order->refresh();
        $this->assertEquals('Pending', $order->payment_status);

        // Payment failed webhook releases reservation
        $failPayload = json_encode([
            'event_id' => 'evt_sbx_fail_' . uniqid(),
            'event_type' => 'payment.failed',
            'payment_reference' => $ref1,
            'failure_reason' => 'Insufficient funds',
        ]);
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $failPayload, 'sbx_secret_phase6'), 'CONTENT_TYPE' => 'application/json'],
            $failPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'failed');

        $order->refresh();
        $variant = $this->productVariant($productId);
        $this->assertEquals('Failed', $order->status);
        $this->assertEquals('Failed', $order->payment_status);
        $this->assertEquals(6, $variant->stock);
        $this->assertEquals(0, $variant->reserved_stock);

        // Retry payment re-reserves stock & creates new payment attempt
        $retry = $this->postJson("/api/v1/orders/{$orderNumber}/payment/retry", [
            'provider' => 'sandbox',
            'guest_token' => $guestToken,
        ])->assertStatus(200);

        $ref2 = $retry->json('data.payment.paymentReference');
        $this->assertNotEquals($ref1, $ref2);

        $variant->refresh();
        $this->assertEquals(2, $variant->reserved_stock);

        // Webhook succeeds on attempt #2
        $okPayload = json_encode([
            'event_id' => 'evt_sbx_ok_' . uniqid(),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $ref2,
            'amount' => (float) $order->total_amount,
            'currency' => 'USD',
        ]);
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $okPayload, 'sbx_secret_phase6'), 'CONTENT_TYPE' => 'application/json'],
            $okPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'success');

        $order->refresh();
        $variant->refresh();
        $this->assertEquals('Confirmed', $order->status);
        $this->assertEquals('Paid', $order->payment_status);
        $this->assertEquals(4, $variant->stock);
        $this->assertEquals(0, $variant->reserved_stock);
        $this->assertEquals(2, Payment::where('order_id', $order->id)->count());
    }

    public function test_admin_order_lifecycle_validation_notes_cancellation_and_refund_rules(): void
    {
        Config::set('services.payments.driver', 'stripe');
        Config::set('services.stripe.secret', 'sk_test_velora_secret');
        Config::set('services.stripe.webhook_secret', 'whsec_velora_secret');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p6_admin_life')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $productId = $this->createPublishedProduct($adminToken, 'Leather Tote', 'VEL-P6-LTH-' . strtoupper(substr(uniqid(), -5)), 150.00, null, 10);

        $cust = $this->makeCustomer('lifecycle');
        [$custToken, $unpaidOrderData] = $this->placeCustomerOrder($cust, $productId, 1, 'card');

        // Unpaid order CANNOT be manually confirmed or marked processing -> 422
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/orders/{$unpaidOrderData['orderNumber']}/status", ['status' => 'Confirmed'], $adminHeaders)
            ->assertStatus(422);

        // Place second order & pay it via Stripe webhook
        [, $paidOrderData] = $this->placeCustomerOrder($cust, $productId, 2, 'card');
        $paidOrder = Order::where('order_number', $paidOrderData['orderNumber'])->firstOrFail();

        $paidPayment = Payment::create([
            'order_id' => $paidOrder->id,
            'payment_reference' => 'PAY-LFE-' . strtoupper(uniqid()),
            'provider' => 'stripe',
            'transaction_id' => 'pi_life_001',
            'amount' => $paidOrder->total_amount,
            'currency' => 'USD',
            'status' => 'pending',
        ]);

        $rawPaid = json_encode([
            'id' => 'evt_life_ok_' . uniqid(),
            'type' => 'payment_intent.succeeded',
            'data' => [
                'object' => [
                    'id' => 'pi_life_001',
                    'amount_received' => (int) round((float) $paidOrder->total_amount * 100),
                    'currency' => 'usd',
                    'metadata' => ['order_id' => $paidOrder->id, 'payment_reference' => $paidPayment->payment_reference],
                ],
            ],
        ]);
        $this->resetAuth();
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/stripe',
            [],
            [],
            [],
            ['HTTP_STRIPE_SIGNATURE' => $this->stripeSignature($rawPaid, 'whsec_velora_secret'), 'CONTENT_TYPE' => 'application/json'],
            $rawPaid
        )->assertStatus(200);

        // Invalid jump Confirmed -> Delivered -> 422
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/orders/{$paidOrder->order_number}/status", ['status' => 'Delivered'], $adminHeaders)
            ->assertStatus(422);

        // Add internal note -> visible in admin show, hidden in customer show
        $this->resetAuth();
        $this->postJson("/api/v1/admin/orders/{$paidOrder->order_number}/notes", ['note' => 'VIP express packing required'], $adminHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.order.internalNotes.0.note', 'VIP express packing required');

        $this->resetAuth();
        $custView = $this->getJson("/api/v1/orders/{$paidOrder->order_number}", [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200);
        $this->assertArrayNotHasKey('internalNotes', $custView->json('data.order'));

        // Confirm stock deducted for paid order: initial 10 - 2 paid = 8
        $variant = $this->productVariant($productId);
        $this->assertEquals(8, $variant->stock);

        // Move Confirmed -> Processing -> Cancel restocks the 2 units!
        $this->resetAuth();
        $this->patchJson("/api/v1/admin/orders/{$paidOrder->order_number}/status", ['status' => 'Processing'], $adminHeaders)
            ->assertStatus(200);

        $this->patchJson("/api/v1/admin/orders/{$paidOrder->order_number}/status", [
            'status' => 'Cancelled',
            'notes' => 'Out of silk lining',
        ], $adminHeaders)->assertStatus(200)
            ->assertJsonPath('data.order.status', 'Cancelled');

        $variant->refresh();
        $this->assertEquals(10, $variant->stock);

        // Third order paid -> Shipped -> cancel blocked (422) -> Delivered succeeds -> Refunds tested
        [, $shipOrderData] = $this->placeCustomerOrder($cust, $productId, 1, 'card');
        $shipOrder = Order::where('order_number', $shipOrderData['orderNumber'])->firstOrFail();

        $shipPay = Payment::create([
            'order_id' => $shipOrder->id,
            'payment_reference' => 'PAY-SHP-' . strtoupper(uniqid()),
            'provider' => 'stripe',
            'transaction_id' => 'pi_shp_001',
            'amount' => $shipOrder->total_amount,
            'currency' => 'USD',
            'status' => 'pending',
        ]);

        $rawShip = json_encode([
            'id' => 'evt_shp_ok_' . uniqid(),
            'type' => 'payment_intent.succeeded',
            'data' => [
                'object' => [
                    'id' => 'pi_shp_001',
                    'amount_received' => (int) round((float) $shipOrder->total_amount * 100),
                    'currency' => 'usd',
                    'metadata' => ['order_id' => $shipOrder->id, 'payment_reference' => $shipPay->payment_reference],
                ],
            ],
        ]);
        $this->resetAuth();
        $this->call(
            'POST',
            '/api/v1/payments/webhooks/stripe',
            [],
            [],
            [],
            ['HTTP_STRIPE_SIGNATURE' => $this->stripeSignature($rawShip, 'whsec_velora_secret'), 'CONTENT_TYPE' => 'application/json'],
            $rawShip
        )->assertStatus(200);

        $this->resetAuth();
        $this->patchJson("/api/v1/admin/orders/{$shipOrder->order_number}/status", ['status' => 'Processing'], $adminHeaders)->assertStatus(200);
        $this->patchJson("/api/v1/admin/orders/{$shipOrder->order_number}/status", [
            'status' => 'Shipped',
            'tracking_number' => 'DHL-VEL-889900',
        ], $adminHeaders)->assertStatus(200);

        // Shipped order cannot be cancelled
        $this->patchJson("/api/v1/admin/orders/{$shipOrder->order_number}/status", ['status' => 'Cancelled'], $adminHeaders)
            ->assertStatus(422);

        $this->patchJson("/api/v1/admin/orders/{$shipOrder->order_number}/status", ['status' => 'Delivered'], $adminHeaders)
            ->assertStatus(200);

        $variant->refresh();
        $stockAfterSale = $variant->stock; // 9

        // Over-refund rejected -> 422
        $this->postJson("/api/v1/admin/orders/{$shipOrder->order_number}/refunds", [
            'amount' => (float) $shipOrder->total_amount + 50,
            'reason' => 'Too high',
        ], $adminHeaders)->assertStatus(422);

        // Partial refund ($40.00) via Stripe
        Http::fake([
            'https://api.stripe.com/v1/refunds' => Http::sequence()
                ->push(['id' => 're_vel_part_1', 'status' => 'succeeded'], 200)
                ->push(['error' => ['message' => 'Gateway declined refund']], 400)
                ->push(['id' => 're_vel_full_2', 'status' => 'succeeded'], 200),
        ]);

        $refundKey1 = 'ref_idem_' . uniqid();
        $partRes = $this->postJson("/api/v1/admin/orders/{$shipOrder->order_number}/refunds", [
            'amount' => 40.00,
            'reason' => 'Partial damage credit',
            'idempotency_key' => $refundKey1,
        ], $adminHeaders)->assertStatus(201);

        $this->assertEquals('Partially Refunded', $partRes->json('data.order.status'));
        $this->assertEquals('Partially Refunded', $partRes->json('data.order.paymentStatus'));
        $this->assertEquals(40.0, (float) $partRes->json('data.order.refundedAmount'));

        // Duplicate refund idempotency -> 409
        $this->postJson("/api/v1/admin/orders/{$shipOrder->order_number}/refunds", [
            'amount' => 40.00,
            'reason' => 'Partial damage credit',
            'idempotency_key' => $refundKey1,
        ], $adminHeaders)->assertStatus(409);

        // Failed gateway refund leaves refunded_amount intact (40.00)
        $this->postJson("/api/v1/admin/orders/{$shipOrder->order_number}/refunds", [
            'amount' => 10.00,
            'reason' => 'Fail test',
        ], $adminHeaders)->assertStatus(422);

        $shipOrder->refresh();
        $this->assertEquals(40.0, (float) $shipOrder->refunded_amount);

        // Refund remaining balance -> Full Refunded without auto-restocking physical stock!
        $remaining = round((float) $shipOrder->total_amount - 40.0, 2);
        $fullRes = $this->postJson("/api/v1/admin/orders/{$shipOrder->order_number}/refunds", [
            'amount' => $remaining,
            'reason' => 'Full refund settlement',
        ], $adminHeaders)->assertStatus(201);

        $this->assertEquals('Refunded', $fullRes->json('data.order.status'));
        $this->assertEquals('Refunded', $fullRes->json('data.order.paymentStatus'));

        // Confirm refund does NOT automatically restock physical inventory
        $variant->refresh();
        $this->assertEquals($stockAfterSale, $variant->stock);

        // Admin refunds listing includes records
        $refundList = $this->getJson('/api/v1/admin/refunds', $adminHeaders)->assertStatus(200);
        $this->assertGreaterThanOrEqual(2, count($refundList->json('data.refunds')));
    }
}
