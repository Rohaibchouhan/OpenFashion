<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase18PaymentVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);
        Config::set('services.payments.default', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p185_secret');
    }

    private function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    private function makeCustomer(string $tag): User
    {
        $user = User::create([
            'name' => 'Phase185 ' . $tag,
            'email' => "p185.{$tag}." . Str::random(6) . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
        if ($role = Role::where('name', 'Customer')->first()) {
            $user->roles()->sync([$role->id]);
        }
        return $user;
    }

    private function makeOrder(User $customer, string $paymentMethod = 'card'): Order
    {
        $headers = ['Authorization' => 'Bearer ' . $customer->createToken('p185_' . Str::random(4))->plainTextToken];
        $product = Product::where('status', 'active')->firstOrFail();
        $variant = ProductVariant::where('product_id', $product->id)->where('stock', '>', 2)->firstOrFail();

        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', [
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'quantity' => 1,
        ], $headers)->assertStatus(200);

        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+1 555 018 5555',
            'street' => '720 Fifth Avenue',
            'city' => 'New York',
            'postal_code' => '10019',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => $paymentMethod,
            'idempotency_key' => 'p185_chk_' . Str::random(10),
        ], $headers)->assertStatus(201);

        return Order::where('order_number', $chk->json('data.order.orderNumber'))->firstOrFail();
    }

    private function sendSandboxWebhook(array $payloadArray, string $secret = 'sbx_p185_secret'): \Illuminate\Testing\TestResponse
    {
        $payload = json_encode($payloadArray);
        $sig = hash_hmac('sha256', $payload, $secret);
        $this->resetAuth();
        return $this->call(
            'POST',
            '/api/v1/payments/webhooks/sandbox',
            [],
            [],
            [],
            ['HTTP_X_WEBHOOK_SIGNATURE' => $sig, 'CONTENT_TYPE' => 'application/json'],
            $payload
        );
    }

    public function test_cod_order_stays_pending_payment_and_server_computes_totals(): void
    {
        $customer = $this->makeCustomer('cod');
        $order = $this->makeOrder($customer, 'cod');

        $this->assertSame('cod', $order->payment_method);
        $this->assertSame('Pending', $order->payment_status);
        $this->assertSame('Pending', $order->status);
        $this->assertGreaterThan(0, (float) $order->total_amount);
    }

    public function test_payment_scenarios_success_failure_cancelled_pending_duplicate_and_security(): void
    {
        $owner = $this->makeCustomer('owner');
        $other = $this->makeCustomer('other');
        $ownerHeaders = ['Authorization' => 'Bearer ' . $owner->createToken('p185_o')->plainTextToken];
        $otherHeaders = ['Authorization' => 'Bearer ' . $other->createToken('p185_x')->plainTextToken];

        // 1. Pending payment & cross-customer IDOR rejection
        $orderPending = $this->makeOrder($owner, 'card');
        $this->resetAuth();
        $payPending = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderPending->order_number,
            'provider' => 'sandbox',
        ], $ownerHeaders)->assertStatus(201);
        $refPending = $payPending->json('data.payment.paymentReference');

        $this->resetAuth();
        $this->getJson("/api/v1/payments/{$refPending}", $ownerHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.payment.status', 'pending');

        $this->resetAuth();
        $this->getJson("/api/v1/payments/{$refPending}", $otherHeaders)->assertStatus(403);

        // 2. Invalid webhook signature rejected
        $this->sendSandboxWebhook([
            'event_id' => 'evt_bad_sig_' . Str::random(6),
            'event_type' => 'payment.succeeded',
            'payment_reference' => $refPending,
            'order_id' => $orderPending->id,
            'amount' => (float) $orderPending->total_amount,
            'currency' => 'USD',
        ], 'wrong_secret')->assertStatus(400);
        $this->assertSame('Pending', $orderPending->fresh()->payment_status);

        // 3. Cancelled payment webhook keeps order unpaid
        $this->sendSandboxWebhook([
            'event_id' => 'evt_cancel_' . Str::random(6),
            'event_type' => 'payment.cancelled',
            'payment_reference' => $refPending,
            'order_id' => $orderPending->id,
            'amount' => (float) $orderPending->total_amount,
            'currency' => 'USD',
        ])->assertStatus(200);
        $this->assertNotSame('Paid', $orderPending->fresh()->payment_status);

        // 4. Successful payment & duplicate webhook idempotency
        $orderSuccess = $this->makeOrder($owner, 'card');
        $this->resetAuth();
        $payOk = $this->postJson('/api/v1/payments/create', [
            'order_number' => $orderSuccess->order_number,
            'provider' => 'sandbox',
        ], $ownerHeaders)->assertStatus(201);
        $refOk = $payOk->json('data.payment.paymentReference');

        $evtId = 'evt_ok_' . Str::random(8);
        $this->sendSandboxWebhook([
            'event_id' => $evtId,
            'event_type' => 'payment.succeeded',
            'payment_reference' => $refOk,
            'order_id' => $orderSuccess->id,
            'amount' => (float) $orderSuccess->total_amount,
            'currency' => 'USD',
        ])->assertStatus(200);

        $this->assertSame('Paid', $orderSuccess->fresh()->payment_status);
        $this->assertSame('Confirmed', $orderSuccess->fresh()->status);

        // Duplicate webhook replay
        $this->sendSandboxWebhook([
            'event_id' => $evtId,
            'event_type' => 'payment.succeeded',
            'payment_reference' => $refOk,
            'order_id' => $orderSuccess->id,
            'amount' => (float) $orderSuccess->total_amount,
            'currency' => 'USD',
        ])->assertStatus(200);
        $this->assertSame(1, Payment::where('order_id', $orderSuccess->id)->where('status', 'successful')->count());
    }
}
