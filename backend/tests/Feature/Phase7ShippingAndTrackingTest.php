<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Shipment;
use App\Models\ShipmentTrackingEvent;
use App\Models\ShippingMethod;
use App\Models\User;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase7ShippingAndTrackingTest extends TestCase
{
    protected function makeCustomer(string $suffix): User
    {
        return User::create([
            'name' => "Phase7 Customer {$suffix}",
            'email' => "p7.{$suffix}." . uniqid() . '@velora.com',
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

    protected function createPublishedProduct(string $adminToken, string $name, float $price, int $stock = 15): string
    {
        $this->resetAuth();
        $res = $this->postJson('/api/v1/admin/products', [
            'name' => $name,
            'sku' => 'VEL-P7-' . strtoupper(substr(uniqid(), -6)),
            'category_id' => 'men',
            'gender' => 'men',
            'price' => $price,
            'variation_type' => 'none',
            'stock' => $stock,
            'status' => 'active',
        ], ['Authorization' => 'Bearer ' . $adminToken])->assertStatus(201);

        return (string) $res->json('data.product.id');
    }

    protected function createAndPayOrder(
        User $customer,
        string $productId,
        int $qty = 1,
        string $shippingMethod = 'standard',
        string $country = 'United States'
    ): array {
        $token = $customer->createToken('p7_cust')->plainTextToken;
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
            'phone' => '+1 555 444 9988',
            'street' => '415 Mercer St',
            'city' => 'New York',
            'postal_code' => '10013',
            'country' => $country,
            'shipping_method' => $shippingMethod,
            'payment_method' => 'card',
            'idempotency_key' => 'p7_chk_' . uniqid(),
        ], $headers)->assertStatus(201);

        $orderNo = $chk->json('data.order.orderNumber');
        $order = Order::where('order_number', $orderNo)->firstOrFail();

        // Set sandbox payment & mark Paid via signed sandbox payment webhook
        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p7_pay_secret');

        $this->resetAuth();
        $pay = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderNo,
            'provider' => 'sandbox',
        ], $headers)->assertStatus(201);

        $payRef = $pay->json('data.payment.paymentReference');
        $payload = json_encode([
            'event_id' => 'evt_p7_pay_' . uniqid(),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $payRef,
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
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $payload, 'sbx_p7_pay_secret'), 'CONTENT_TYPE' => 'application/json'],
            $payload
        )->assertStatus(200);

        return [$token, $order->fresh(['items'])];
    }

    public function test_shipping_methods_crud_zone_eligibility_and_backend_price_calculation(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p7_admin_m')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $customer = $this->makeCustomer('methods');
        $custToken = $customer->createToken('p7_cust_m')->plainTextToken;

        // Customer blocked from creating shipping methods -> 403
        $this->resetAuth();
        $this->postJson('/api/v1/admin/shipping-methods', [
            'code' => 'blocked-try',
            'name' => 'Unauthorized Method',
            'cost' => 10,
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);

        // Admin creates zone-restricted & min-order shipping method
        $code = 'eu_priority_' . strtolower(substr(uniqid(), -4));
        $this->resetAuth();
        $create = $this->postJson('/api/v1/admin/shipping-methods', [
            'code' => $code,
            'name' => 'EU Priority Courier',
            'carrier' => 'DHL Express',
            'cost' => 30.00,
            'min_order_amount' => 100.00,
            'free_threshold' => 300.00,
            'estimated_days' => '2-3 business days',
            'zones' => ['France', 'Germany', 'EU'],
            'is_active' => true,
        ], $adminHeaders)->assertStatus(201);

        $methodId = $create->json('data.shippingMethod.id');

        $productId = $this->createPublishedProduct($adminToken, 'Tailored Blazer', 120.00, 10);

        // Customer adds 1 unit ($120)
        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 1], [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200);

        // Zone mismatch (US country vs EU-only method) rejected with 422
        $this->resetAuth();
        $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 222 1111',
            'street' => '100 Greene St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => $code,
            'payment_method' => 'card',
            'idempotency_key' => 'm_chk_us_' . uniqid(),
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(422);

        // Eligible country ('France') succeeds with backend-calculated $30 shipping
        $this->resetAuth();
        $ok = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+33 1 55 55 00 00',
            'street' => '14 Rue Saint-Honore',
            'city' => 'Paris',
            'postal_code' => '75001',
            'country' => 'France',
            'shipping_method' => $code,
            'shipping_fee' => 0.00, // tampered frontend fee MUST be ignored
            'payment_method' => 'card',
            'idempotency_key' => 'm_chk_fr_' . uniqid(),
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(201);

        $this->assertEquals(30.0, (float) $ok->json('data.order.shipping'));

        // Disable shipping method & ensure it cannot be selected
        $this->resetAuth();
        $this->putJson("/api/v1/admin/shipping-methods/{$methodId}", ['is_active' => false], $adminHeaders)
            ->assertStatus(200);

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 1], [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200);

        $this->resetAuth();
        $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+33 1 55 55 00 00',
            'street' => '14 Rue Saint-Honore',
            'city' => 'Paris',
            'postal_code' => '75001',
            'country' => 'France',
            'shipping_method' => $code,
            'payment_method' => 'card',
            'idempotency_key' => 'm_chk_dis_' . uniqid(),
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(422);

        $this->resetAuth();
        $this->deleteJson("/api/v1/admin/shipping-methods/{$methodId}", [], $adminHeaders)->assertStatus(200);
    }

    public function test_shipment_creation_idempotency_ineligible_order_guard_and_partial_fulfillment(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p7_admin_part')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $productId = $this->createPublishedProduct($adminToken, 'Wool Trousers', 140.00, 12);
        $customer = $this->makeCustomer('partial');
        $custToken = $customer->createToken('p7_cust_part')->plainTextToken;

        // Place UNPAID order first
        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 1], [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200);

        $unpaidChk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 222 1111',
            'street' => '200 Mercer St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'unpaid_shp_' . uniqid(),
        ], ['Authorization' => 'Bearer ' . $custToken])->assertStatus(201);

        // Creating shipment on unpaid order MUST fail (422)
        $this->resetAuth();
        $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $unpaidChk->json('data.order.orderNumber'),
            'carrier' => 'DHL Express',
        ], $adminHeaders)->assertStatus(422);

        // Create & pay order with quantity = 3
        [, $order] = $this->createAndPayOrder($customer, $productId, 3);
        $orderItem = $order->items->first();
        $idem1 = 'shp_part_1_' . uniqid();

        // Create partial shipment #1 for qty 1 -> Order stays Confirmed (NOT Shipped!)
        $this->resetAuth();
        $shp1Res = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'carrier' => 'DHL Express',
            'service' => 'Standard',
            'weight_kg' => 0.85,
            'idempotency_key' => $idem1,
            'items' => [['order_item_id' => $orderItem->id, 'quantity' => 1]],
        ], $adminHeaders)->assertStatus(201);

        $shp1Id = $shp1Res->json('data.shipment.id');
        $order->refresh();
        $this->assertEquals('Confirmed', $order->status);

        // Duplicate idempotency_key -> 409 Conflict
        $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'carrier' => 'DHL Express',
            'idempotency_key' => $idem1,
            'items' => [['order_item_id' => $orderItem->id, 'quantity' => 1]],
        ], $adminHeaders)->assertStatus(409);

        // Over-allocating remaining quantity (3 requested when 2 remain) -> 422
        $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'carrier' => 'DHL Express',
            'items' => [['order_item_id' => $orderItem->id, 'quantity' => 3]],
        ], $adminHeaders)->assertStatus(422);

        // Dispatch partial shipment #1 -> Order moves to Processing (not Shipped yet since 2 units remain unshipped)
        $this->postJson("/api/v1/admin/shipments/{$shp1Id}/dispatch", [
            'tracking_number' => 'DHL-PART-1-' . strtoupper(substr(uniqid(), -5)),
        ], $adminHeaders)->assertStatus(200);

        $order->refresh();
        $this->assertEquals('Processing', $order->status);

        // Create & dispatch partial shipment #2 for remaining qty 2 -> Order now transitions to Shipped!
        $shp2Res = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'carrier' => 'FedEx Priority',
            'items' => [['order_item_id' => $orderItem->id, 'quantity' => 2]],
        ], $adminHeaders)->assertStatus(201);

        $shp2Id = $shp2Res->json('data.shipment.id');
        $this->postJson("/api/v1/admin/shipments/{$shp2Id}/dispatch", [
            'tracking_number' => 'FDX-PART-2-' . strtoupper(substr(uniqid(), -5)),
        ], $adminHeaders)->assertStatus(200);

        $order->refresh();
        $this->assertEquals('Shipped', $order->status);
    }

    public function test_sandbox_booking_labels_protected_download_and_cancellation(): void
    {
        Storage::fake('local');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p7_admin_lbl')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        // Inventory Manager has NO shipping.labels permission
        $invUser = User::where('role', 'Inventory Manager')->first();
        if (!$invUser) {
            $invUser = User::create([
                'name' => 'Inv User',
                'email' => 'inv.p7.' . uniqid() . '@velora.com',
                'password' => Hash::make('Pass1234!'),
                'role' => 'Inventory Manager',
                'status' => 'Active',
            ]);
        }
        $invToken = $invUser->createToken('p7_inv')->plainTextToken;

        $productId = $this->createPublishedProduct($adminToken, 'Cashmere Knit', 190.00, 10);
        $cust = $this->makeCustomer('labels');
        [$custToken, $order] = $this->createAndPayOrder($cust, $productId, 1);

        // Create shipment in Sandbox mode with booking & SVG label
        $this->resetAuth();
        $shpRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'provider' => 'sandbox',
            'carrier' => 'VELORA Sandbox Courier',
            'book_with_provider' => true,
        ], $adminHeaders)->assertStatus(201);

        $shpId = $shpRes->json('data.shipment.id');
        $this->assertEquals('Label Created', $shpRes->json('data.shipment.status'));
        $this->assertTrue((bool) $shpRes->json('data.shipment.hasLabel'));
        $this->assertStringStartsWith('SBX-', (string) $shpRes->json('data.shipment.trackingNumber'));

        // Unauthorized customer or inventory manager cannot download protected label
        $this->resetAuth();
        $this->get("/api/v1/admin/shipments/{$shpId}/label")->assertStatus(401);
        $this->resetAuth();
        $this->get("/api/v1/admin/shipments/{$shpId}/label", ['Authorization' => 'Bearer ' . $custToken])->assertStatus(403);
        $this->resetAuth();
        $this->get("/api/v1/admin/shipments/{$shpId}/label", ['Authorization' => 'Bearer ' . $invToken])->assertStatus(403);

        // Authorized admin downloads label
        $this->resetAuth();
        $dl = $this->get("/api/v1/admin/shipments/{$shpId}/label", $adminHeaders)->assertStatus(200);
        $this->assertStringContainsString('<svg', $dl->streamedContent());

        // Cancel pre-dispatch shipment
        $this->postJson("/api/v1/admin/shipments/{$shpId}/cancel", [
            'reason' => 'Switching carrier',
        ], $adminHeaders)->assertStatus(200)
            ->assertJsonPath('data.shipment.status', 'Cancelled');

        // Dispatching a cancelled shipment fails (422)
        $this->postJson("/api/v1/admin/shipments/{$shpId}/dispatch", [], $adminHeaders)->assertStatus(422);
    }

    public function test_courier_webhook_signature_duplicate_out_of_order_and_order_delivery_sync(): void
    {
        Config::set('services.shipping.sandbox.webhook_secret', 'sbx_ship_secret_p7');

        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p7_admin_wh')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $productId = $this->createPublishedProduct($adminToken, 'Silk Trench', 250.00, 10);
        $cust = $this->makeCustomer('webhooks');
        [, $order] = $this->createAndPayOrder($cust, $productId, 1);

        $this->resetAuth();
        $shpRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'provider' => 'sandbox',
            'carrier' => 'VELORA Sandbox Courier',
            'book_with_provider' => true,
        ], $adminHeaders)->assertStatus(201);

        $shpId = $shpRes->json('data.shipment.id');
        $tracking = $shpRes->json('data.shipment.trackingNumber');

        // Dispatch shipment -> Order becomes Shipped
        $this->postJson("/api/v1/admin/shipments/{$shpId}/dispatch", [], $adminHeaders)->assertStatus(200);
        $order->refresh();
        $this->assertEquals('Shipped', $order->status);

        // Invalid signature webhook rejected with 400
        $this->resetAuth();
        $this->postJson('/api/v1/shipping/webhooks/sandbox', [
            'event_id' => 'evt_bad_sig',
            'tracking_number' => $tracking,
            'status' => 'In Transit',
        ], ['X-Webhook-Signature' => 'tampered'])->assertStatus(400);

        // Valid In Transit webhook
        $inTransitPayload = json_encode([
            'event_id' => 'evt_shp_transit_' . uniqid(),
            'event_type' => 'shipment.in_transit',
            'tracking_number' => $tracking,
            'location' => 'Newark Air Hub',
            'description' => 'Departed origin facility',
            'occurred_at' => now()->subHours(4)->toIso8601String(),
        ]);
        $this->call(
            'POST',
            '/api/v1/shipping/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $inTransitPayload, 'sbx_ship_secret_p7'), 'CONTENT_TYPE' => 'application/json'],
            $inTransitPayload
        )->assertStatus(200)->assertJsonPath('data.shipment_status', 'In Transit');

        // Valid Delivered webhook -> syncs Order to Delivered & sends notification
        $deliveredEvtId = 'evt_shp_deliv_' . uniqid();
        $delivPayload = json_encode([
            'event_id' => $deliveredEvtId,
            'event_type' => 'shipment.delivered',
            'tracking_number' => $tracking,
            'location' => 'New York Front Desk',
            'description' => 'Delivered to recipient',
            'occurred_at' => now()->toIso8601String(),
        ]);
        $delivSig = hash_hmac('sha256', $delivPayload, 'sbx_ship_secret_p7');

        $this->call(
            'POST',
            '/api/v1/shipping/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => $delivSig, 'CONTENT_TYPE' => 'application/json'],
            $delivPayload
        )->assertStatus(200)->assertJsonPath('data.shipment_status', 'Delivered');

        $order->refresh();
        $this->assertEquals('Delivered', $order->status);
        $this->assertNotNull($order->delivered_at);
        $this->assertGreaterThan(
            0,
            DB::table('notifications')->where('notifiable_id', $cust->id)->where('data->event', 'shipment.delivered')->count()
        );

        $eventsCountAfterDelivery = ShipmentTrackingEvent::where('shipment_id', $shpId)->count();

        // Duplicate delivery webhook ignored idempotently
        $this->call(
            'POST',
            '/api/v1/shipping/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => $delivSig, 'CONTENT_TYPE' => 'application/json'],
            $delivPayload
        )->assertStatus(200)->assertJsonPath('data.status', 'duplicate');

        $this->assertEquals($eventsCountAfterDelivery, ShipmentTrackingEvent::where('shipment_id', $shpId)->count());

        // Out-of-order delayed In Transit webhook AFTER Delivered never regresses Shipment or Order
        $lateTransitPayload = json_encode([
            'event_id' => 'evt_late_transit_' . uniqid(),
            'event_type' => 'shipment.in_transit',
            'tracking_number' => $tracking,
            'location' => 'Philadelphia Relay',
            'description' => 'Delayed scan event',
            'occurred_at' => now()->subHours(10)->toIso8601String(),
        ]);
        $this->call(
            'POST',
            '/api/v1/shipping/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => hash_hmac('sha256', $lateTransitPayload, 'sbx_ship_secret_p7'), 'CONTENT_TYPE' => 'application/json'],
            $lateTransitPayload
        )->assertStatus(200)->assertJsonPath('data.shipment_status', 'Delivered');

        $order->refresh();
        $this->assertEquals('Delivered', $order->status);
    }

    public function test_customer_and_guest_shipment_ownership_and_private_note_exclusion(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $admin->createToken('p7_admin_sec')->plainTextToken;
        $adminHeaders = ['Authorization' => 'Bearer ' . $adminToken];

        $productId = $this->createPublishedProduct($adminToken, 'Merino Sweater', 165.00, 10);
        $custA = $this->makeCustomer('secA');
        $custB = $this->makeCustomer('secB');
        $tokenB = $custB->createToken('p7_cust_b')->plainTextToken;

        [$tokenA, $orderA] = $this->createAndPayOrder($custA, $productId, 1);

        $this->resetAuth();
        $shpRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $orderA->order_number,
            'carrier' => 'UPS Worldwide',
            'tracking_number' => '1Z999P7SEC' . strtoupper(substr(uniqid(), -6)),
            'notes' => 'INTERNAL CONFIDENTIAL STAFF NOTE',
        ], $adminHeaders)->assertStatus(201);

        $trackingA = $shpRes->json('data.shipment.trackingNumber');

        // Unauthenticated -> 401; Customer B -> 403
        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$orderA->order_number}/shipments")->assertStatus(401);
        $this->getJson("/api/v1/shipments/{$trackingA}")->assertStatus(401);

        $this->resetAuth();
        $this->getJson("/api/v1/orders/{$orderA->order_number}/shipments", ['Authorization' => 'Bearer ' . $tokenB])
            ->assertStatus(403);
        $this->resetAuth();
        $this->getJson("/api/v1/shipments/{$trackingA}", ['Authorization' => 'Bearer ' . $tokenB])
            ->assertStatus(403);

        // Customer A accesses shipment tracking without seeing internal admin notes or label paths
        $this->resetAuth();
        $custView = $this->getJson("/api/v1/shipments/{$trackingA}", ['Authorization' => 'Bearer ' . $tokenA])
            ->assertStatus(200);
        $this->assertEquals($trackingA, $custView->json('data.shipment.trackingNumber'));
        $this->assertArrayNotHasKey('notes', $custView->json('data.shipment'));
        $this->assertArrayNotHasKey('labelDownloadUrl', $custView->json('data.shipment'));

        // Guest order verified tracking
        $this->resetAuth();
        $guestSession = bin2hex(random_bytes(16));
        $this->postJson('/api/v1/cart/items', ['product_id' => $productId, 'quantity' => 1], [
            'X-Session-Token' => $guestSession,
        ])->assertStatus(200);

        $guestChk = $this->postJson('/api/v1/checkout', [
            'full_name' => 'Guest Ship',
            'email' => 'guest.ship@velora.com',
            'phone' => '+1 555 999 0000',
            'street' => '77 Crosby St',
            'city' => 'New York',
            'postal_code' => '10012',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'cod',
            'idempotency_key' => 'g_shp_chk_' . uniqid(),
        ], ['X-Session-Token' => $guestSession])->assertStatus(201);

        $guestOrderNo = $guestChk->json('data.order.orderNumber');
        $guestToken = $guestChk->json('data.order.guestAccessToken');

        $this->resetAuth();
        $gShpRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $guestOrderNo,
            'carrier' => 'FedEx Priority',
            'tracking_number' => 'FDX-GUEST-' . strtoupper(substr(uniqid(), -6)),
            'notes' => 'Guest internal pack note',
        ], $adminHeaders)->assertStatus(201);
        $guestTrack = $gShpRes->json('data.shipment.trackingNumber');

        // Unverified guest tracking rejected -> 403
        $this->resetAuth();
        $this->getJson("/api/v1/shipments/{$guestTrack}")->assertStatus(403);
        $this->getJson("/api/v1/shipments/{$guestTrack}?guest_token=wrong")->assertStatus(403);

        // Verified guest token + matching email succeeds cleanly without private admin fields
        $gView = $this->getJson("/api/v1/shipments/{$guestTrack}?guest_token={$guestToken}&email=guest.ship@velora.com")
            ->assertStatus(200);
        $this->assertEquals($guestTrack, $gView->json('data.shipment.trackingNumber'));
        $this->assertArrayNotHasKey('notes', $gView->json('data.shipment'));
    }
}
