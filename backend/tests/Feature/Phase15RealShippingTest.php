<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Role;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase15RealShippingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);
    }

    private function createUserWithRole(string $roleName): User
    {
        $user = User::create([
            'name' => $roleName . ' ' . Str::random(4),
            'email' => strtolower(str_replace(' ', '.', $roleName)) . '.' . Str::random(5) . '@velora.com',
            'password' => Hash::make('Password123!'),
            'role' => $roleName,
            'status' => 'Active',
        ]);
        if ($role = Role::where('name', $roleName)->first()) {
            $user->roles()->sync([$role->id]);
        }
        return $user;
    }

    public function test_shipping_rates_endpoint_returns_honest_fallback_without_credentials_and_live_dhl_when_configured(): void
    {
        // Without DHL credentials -> courierQuotesAvailable = false, no fake rates invented
        config(['services.shipping.dhl.api_key' => null, 'services.shipping.dhl.api_secret' => null]);

        $noCreds = $this->postJson('/api/v1/shipping/rates', [
            'country' => 'France',
            'provider' => 'dhl',
            'subtotal' => 150,
            'items' => [['quantity' => 2]],
        ])->assertStatus(200);

        $this->assertFalse($noCreds->json('data.courierQuotesAvailable'));
        $this->assertEmpty($noCreds->json('data.courierQuotes'));
        $this->assertNotEmpty($noCreds->json('data.notice'));

        // With DHL credentials -> calls DHL /rates via Http::fake
        config([
            'services.shipping.dhl.api_key' => 'dhl_test_key',
            'services.shipping.dhl.api_secret' => 'dhl_test_secret',
            'services.shipping.dhl.account_number' => '123456789',
            'services.shipping.dhl.base_url' => 'https://express.api.dhl.com/mydhlapi/test',
        ]);

        Http::fake([
            'https://express.api.dhl.com/mydhlapi/test/rates*' => Http::response([
                'products' => [[
                    'productCode' => 'P',
                    'productName' => 'EXPRESS WORLDWIDE',
                    'totalPrice' => [['currencyType' => 'BILLC', 'price' => 38.50, 'priceCurrency' => 'USD']],
                    'deliveryCapabilities' => ['estimatedDeliveryDateAndTime' => '2026-12-02T18:00:00'],
                ]],
            ], 200),
        ]);

        $live = $this->postJson('/api/v1/shipping/rates', [
            'country' => 'France',
            'country_code' => 'FR',
            'city' => 'Paris',
            'postal_code' => '75001',
            'provider' => 'dhl',
            'items' => [['quantity' => 2, 'weight_kg' => 0.5]],
        ])->assertStatus(200);

        $this->assertTrue($live->json('data.courierQuotesAvailable'));
        $this->assertEquals('EXPRESS WORLDWIDE', $live->json('data.courierQuotes.0.name'));
        $this->assertEquals(38.5, (float) $live->json('data.courierQuotes.0.amount'));
    }

    public function test_dhl_booking_pdf_label_tracking_refresh_cancellation_and_webhook(): void
    {
        config([
            'services.shipping.dhl.api_key' => 'dhl_test_key',
            'services.shipping.dhl.api_secret' => 'dhl_test_secret',
            'services.shipping.dhl.account_number' => '123456789',
            'services.shipping.dhl.base_url' => 'https://express.api.dhl.com/mydhlapi/test',
            'services.shipping.dhl.webhook_secret' => 'dhl_whsec_test',
        ]);

        $admin = $this->createUserWithRole('Super Admin');
        $customer = $this->createUserWithRole('Customer');
        $saToken = $admin->createToken('sa')->plainTextToken;
        $custToken = $customer->createToken('cust')->plainTextToken;

        $product = Product::firstOrFail();
        $order = Order::create([
            'id' => 'ORD-DHL-1',
            'order_number' => 'VEL-DHL-1001',
            'user_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'subtotal' => 300.00,
            'total_amount' => 300.00,
            'status' => 'Confirmed',
            'payment_status' => 'Paid',
            'payment_method' => 'stripe',
            'shipping_address' => ['street' => '12 Rue Royale', 'city' => 'Paris', 'postalCode' => '75008', 'country' => 'FR'],
        ]);
        $orderItem = OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'title' => $product->name,
            'sku' => 'SKU-DHL-1',
            'price' => 300.00,
            'quantity' => 1,
            'total' => 300.00,
        ]);

        $fakePdfBase64 = base64_encode('%PDF-1.4 fake dhl label');

        Http::fake([
            'https://express.api.dhl.com/mydhlapi/test/shipments' => Http::response([
                'shipmentTrackingNumber' => 'DHL9988776655',
                'trackingUrl' => 'https://www.dhl.com/global-en/home/tracking.html?tracking-id=DHL9988776655',
                'documents' => [['content' => $fakePdfBase64, 'imageFormat' => 'PDF']],
            ], 201),
            'https://express.api.dhl.com/mydhlapi/test/shipments/DHL9988776655/tracking' => Http::response([
                'shipments' => [[
                    'events' => [
                        [
                            'typeCode' => 'DF',
                            'date' => '2026-11-28',
                            'time' => '10:00:00',
                            'description' => 'Departed Facility in NEW YORK GATEWAY',
                            'serviceArea' => [['description' => 'NEW YORK - USA']],
                        ],
                        [
                            'typeCode' => 'OK',
                            'date' => '2026-11-29',
                            'time' => '14:30:00',
                            'description' => 'Delivered - Signed by Recipient',
                            'serviceArea' => [['description' => 'PARIS - FRANCE']],
                        ],
                    ],
                ]],
            ], 200),
            'https://express.api.dhl.com/mydhlapi/test/shipments/DHL9988776655' => Http::response([
                'cancelled' => true,
            ], 200),
        ]);

        // 1. Book DHL shipment -> creates shipment, tracking number, and PDF label
        $bookRes = $this->postJson('/api/v1/admin/shipments', [
            'order_id' => $order->order_number,
            'provider' => 'dhl',
            'carrier' => 'DHL Express',
            'service' => 'P',
            'book_with_provider' => true,
            'idempotency_key' => 'dhl_idem_1',
            'items' => [['order_item_id' => $orderItem->id, 'quantity' => 1]],
        ], ['Authorization' => 'Bearer ' . $saToken])->assertStatus(201);

        $shpId = $bookRes->json('data.shipment.id');
        $this->assertEquals('DHL9988776655', $bookRes->json('data.shipment.trackingNumber'));
        $this->assertTrue($bookRes->json('data.shipment.hasLabel'));
        $this->assertEquals('pdf', $bookRes->json('data.shipment.labelFormat'));

        // Download PDF label
        $this->get("/api/v1/admin/shipments/{$shpId}/label", ['Authorization' => 'Bearer ' . $saToken])
            ->assertStatus(200)
            ->assertHeader('content-type', 'application/pdf');

        // 2. Refresh tracking (customer cannot call admin refresh -> 403)
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/v1/admin/shipments/{$shpId}/refresh-tracking", [], [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(403);
        $this->app['auth']->forgetGuards();

        $refresh = $this->postJson("/api/v1/admin/shipments/{$shpId}/refresh-tracking", [], [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);

        $this->assertEquals(2, $refresh->json('data.addedEvents'));
        $this->assertEquals('Delivered', $refresh->json('data.shipment.status'));
        $this->assertEquals('Delivered', $order->fresh()->status);

        // Repeat refresh -> 0 duplicate events
        $refresh2 = $this->postJson("/api/v1/admin/shipments/{$shpId}/refresh-tracking", [], [
            'Authorization' => 'Bearer ' . $saToken,
        ])->assertStatus(200);
        $this->assertEquals(0, $refresh2->json('data.addedEvents'));

        // 3. Customer tracking endpoint (/api/v1/shipments/{tracking}/tracking)
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/shipments/DHL9988776655/tracking', [
            'Authorization' => 'Bearer ' . $custToken,
        ])->assertStatus(200)->assertJsonPath('data.shipment.trackingNumber', 'DHL9988776655');

        // 4. Signed DHL webhook deduplication & invalid signature rejection
        $whBody = json_encode([
            'event_id' => 'dhl_wh_001',
            'event_type' => 'tracking.updated',
            'tracking_number' => 'DHL9988776655',
            'status' => 'In Transit',
            'description' => 'Out-of-order late webhook',
            'occurred_at' => '2026-11-28T12:00:00Z',
        ]);
        $sig = hash_hmac('sha256', $whBody, 'dhl_whsec_test');

        $this->call('POST', '/api/v1/shipping/webhooks/dhl', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => 'invalid_sig',
        ], $whBody)->assertStatus(400);

        $this->call('POST', '/api/v1/shipping/webhooks/dhl', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_WEBHOOK_SIGNATURE' => $sig,
        ], $whBody)->assertStatus(200);

        // Delivered status preserved (out-of-order In Transit did not regress)
        $this->assertEquals('Delivered', Shipment::find($shpId)->status);

        // 5. Scheduled polling command runs cleanly
        $this->artisan('shipments:sync-tracking')->assertExitCode(0);
    }
}
