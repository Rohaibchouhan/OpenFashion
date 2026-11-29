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

class Phase18AccountCompletionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);
        Config::set('services.payments.driver', 'sandbox');
        Config::set('services.sandbox.webhook_secret', 'sbx_p18_pay_secret');
    }

    private function resetAuth(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
    }

    private function makeCustomer(string $tag): User
    {
        $user = User::create([
            'name' => 'Phase18 ' . $tag,
            'email' => "p18.{$tag}." . Str::random(6) . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
        if ($role = Role::where('name', 'Customer')->first()) {
            $user->roles()->sync([$role->id]);
        }
        return $user;
    }

    private function makeAdmin(): User
    {
        $user = User::create([
            'name' => 'Phase18 Admin',
            'email' => 'p18.admin.' . Str::random(6) . '@velora.com',
            'password' => Hash::make('Pass1234!'),
            'role' => 'Super Admin',
            'status' => 'Active',
        ]);
        if ($role = Role::where('name', 'Super Admin')->first()) {
            $user->roles()->sync([$role->id]);
        }
        return $user;
    }

    public function test_address_management_crud_default_and_idor_protection(): void
    {
        $owner = $this->makeCustomer('addrOwner');
        $other = $this->makeCustomer('addrOther');

        $ownerHeaders = ['Authorization' => 'Bearer ' . $owner->createToken('p18_a')->plainTextToken];
        $otherHeaders = ['Authorization' => 'Bearer ' . $other->createToken('p18_b')->plainTextToken];

        // Invalid address rejected
        $this->resetAuth();
        $this->postJson('/api/v1/addresses', ['title' => ''], $ownerHeaders)->assertStatus(422);

        // Add first address (default)
        $this->resetAuth();
        $a1 = $this->postJson('/api/v1/addresses', [
            'title' => 'Home',
            'full_name' => $owner->name,
            'street' => '100 Atelier Way',
            'city' => 'New York',
            'postal_code' => '10001',
            'country' => 'United States',
            'is_default' => true,
        ], $ownerHeaders)->assertStatus(201);
        $a1Id = $a1->json('data.address.id');

        // Add second address and set as default
        $this->resetAuth();
        $a2 = $this->postJson('/api/v1/addresses', [
            'title' => 'Office',
            'full_name' => $owner->name,
            'street' => '200 Fifth Ave',
            'city' => 'New York',
            'postal_code' => '10010',
            'country' => 'United States',
            'is_default' => false,
        ], $ownerHeaders)->assertStatus(201);
        $a2Id = $a2->json('data.address.id');

        // Other customer cannot set default or delete owner's address
        $this->resetAuth();
        $this->putJson("/api/v1/addresses/{$a2Id}/default", [], $otherHeaders)->assertStatus(403);
        $this->resetAuth();
        $this->deleteJson("/api/v1/addresses/{$a1Id}", [], $otherHeaders)->assertStatus(403);

        // Owner sets a2 as default -> a1 is no longer default
        $this->resetAuth();
        $this->putJson("/api/v1/addresses/{$a2Id}/default", [], $ownerHeaders)
            ->assertStatus(200)
            ->assertJsonPath('data.address.isDefault', true);

        $this->resetAuth();
        $list = $this->getJson('/api/v1/addresses', $ownerHeaders)->assertStatus(200);
        $addresses = collect($list->json('data.addresses'));
        $this->assertFalse((bool) $addresses->firstWhere('id', $a1Id)['isDefault']);
        $this->assertTrue((bool) $addresses->firstWhere('id', $a2Id)['isDefault']);

        // Owner deletes a1
        $this->resetAuth();
        $this->deleteJson("/api/v1/addresses/{$a1Id}", [], $ownerHeaders)->assertStatus(200);
        $this->assertDatabaseMissing('customer_addresses', ['id' => $a1Id]);
    }

    public function test_change_password_validation_and_login_with_new_password(): void
    {
        $customer = $this->makeCustomer('pwd');
        $headers = ['Authorization' => 'Bearer ' . $customer->createToken('p18_pwd')->plainTextToken];

        // Incorrect current password rejected
        $this->resetAuth();
        $this->putJson('/api/v1/auth/password', [
            'current_password' => 'WrongPass99!',
            'password' => 'NewPass1234!',
            'password_confirmation' => 'NewPass1234!',
        ], $headers)->assertStatus(422);

        // Weak password rejected
        $this->resetAuth();
        $this->putJson('/api/v1/auth/password', [
            'current_password' => 'Pass1234!',
            'password' => 'weak',
            'password_confirmation' => 'weak',
        ], $headers)->assertStatus(422);

        // Valid password change succeeds
        $this->resetAuth();
        $this->putJson('/api/v1/auth/password', [
            'current_password' => 'Pass1234!',
            'password' => 'NewPass1234!',
            'password_confirmation' => 'NewPass1234!',
        ], $headers)->assertStatus(200);

        // Old password no longer works, new password succeeds
        $this->resetAuth();
        $this->postJson('/api/v1/auth/login', [
            'email' => $customer->email,
            'password' => 'Pass1234!',
        ])->assertStatus(422);

        $this->resetAuth();
        $this->postJson('/api/v1/auth/login', [
            'email' => $customer->email,
            'password' => 'NewPass1234!',
        ])->assertStatus(200);
    }

    public function test_exchange_and_review_management_with_ownership_protection(): void
    {
        $admin = $this->makeAdmin();
        $adminHeaders = ['Authorization' => 'Bearer ' . $admin->createToken('p18_adm')->plainTextToken];

        $this->resetAuth();
        $p1Res = $this->postJson('/api/v1/admin/products', [
            'name' => 'Phase18 Silk Shirt S',
            'sku' => 'VEL-P18-A-' . strtoupper(Str::random(4)),
            'category_id' => 'women',
            'gender' => 'women',
            'price' => 200,
            'variation_type' => 'size',
            'variants' => [['sku' => 'VEL-P18V-A-' . strtoupper(Str::random(4)), 'size' => 'S', 'stock' => 10, 'price' => 200]],
            'status' => 'active',
        ], $adminHeaders)->assertStatus(201);
        $p1 = Product::findOrFail((string) $p1Res->json('data.product.id'));
        $v1 = ProductVariant::where('product_id', $p1->id)->firstOrFail();

        $this->resetAuth();
        $p2Res = $this->postJson('/api/v1/admin/products', [
            'name' => 'Phase18 Silk Shirt M',
            'sku' => 'VEL-P18-B-' . strtoupper(Str::random(4)),
            'category_id' => 'women',
            'gender' => 'women',
            'price' => 220,
            'variation_type' => 'size',
            'variants' => [['sku' => 'VEL-P18V-B-' . strtoupper(Str::random(4)), 'size' => 'M', 'stock' => 5, 'price' => 220]],
            'status' => 'active',
        ], $adminHeaders)->assertStatus(201);
        $p2 = Product::findOrFail((string) $p2Res->json('data.product.id'));
        $v2 = ProductVariant::where('product_id', $p2->id)->firstOrFail();

        $owner = $this->makeCustomer('exOwner');
        $other = $this->makeCustomer('exOther');
        $ownerHeaders = ['Authorization' => 'Bearer ' . $owner->createToken('p18_eo')->plainTextToken];
        $otherHeaders = ['Authorization' => 'Bearer ' . $other->createToken('p18_ex')->plainTextToken];

        // Create & pay order, then deliver
        $this->resetAuth();
        $this->postJson('/api/v1/cart/items', ['product_id' => $p1->id, 'variant_id' => $v1->id, 'quantity' => 1], $ownerHeaders)->assertStatus(200);
        $this->resetAuth();
        $chk = $this->postJson('/api/v1/checkout', [
            'full_name' => $owner->name,
            'email' => $owner->email,
            'phone' => '+1 555 000 1111',
            'street' => '100 Main',
            'city' => 'New York',
            'postal_code' => '10001',
            'country' => 'United States',
            'shipping_method' => 'standard',
            'payment_method' => 'card',
            'idempotency_key' => 'p18_chk_' . Str::random(8),
        ], $ownerHeaders)->assertStatus(201);
        $order = Order::with('items')->where('order_number', $chk->json('data.order.orderNumber'))->firstOrFail();

        // Pending (undelivered) order cannot be exchanged
        $this->resetAuth();
        $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $order->items->first()->id,
            'replacement_product_id' => $p2->id,
            'replacement_variant_id' => $v2->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $ownerHeaders)->assertStatus(422);

        $order->update(['status' => 'Delivered', 'delivered_at' => now()->subDay()]);

        // Other customer cannot exchange owner's order
        $this->resetAuth();
        $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $order->items->first()->id,
            'replacement_product_id' => $p2->id,
            'replacement_variant_id' => $v2->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $otherHeaders)->assertStatus(403);

        // Owner submits valid exchange
        $this->resetAuth();
        $this->postJson('/api/v1/exchanges', [
            'order_number' => $order->order_number,
            'order_item_id' => $order->items->first()->id,
            'replacement_product_id' => $p2->id,
            'replacement_variant_id' => $v2->id,
            'quantity' => 1,
            'reason' => 'wrong_size',
        ], $ownerHeaders)->assertStatus(201);

        // Owner creates review, updates it, other user blocked, owner deletes it
        $this->resetAuth();
        $rev = $this->postJson("/api/v1/products/{$p1->slug}/reviews", [
            'rating' => 4,
            'title' => 'Nice fit',
            'content' => 'Lovely fabric and drape overall.',
        ], $ownerHeaders)->assertStatus(201);
        $revId = $rev->json('data.review.id');

        $this->resetAuth();
        $this->putJson("/api/v1/reviews/{$revId}", [
            'rating' => 5,
            'content' => 'Updated after wearing it out.',
        ], $otherHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->deleteJson("/api/v1/reviews/{$revId}", [], $otherHeaders)->assertStatus(403);

        $this->resetAuth();
        $this->putJson("/api/v1/reviews/{$revId}", [
            'rating' => 5,
            'title' => 'Perfect',
            'content' => 'Updated review: absolutely love the silk.',
        ], $ownerHeaders)->assertStatus(200)->assertJsonPath('data.review.rating', 5);

        $this->resetAuth();
        $this->deleteJson("/api/v1/reviews/{$revId}", [], $ownerHeaders)->assertStatus(200);
    }
}
