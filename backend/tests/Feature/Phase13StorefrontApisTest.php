<?php

namespace Tests\Feature;

use App\Models\NewsletterSubscription;
use App\Models\Product;
use App\Models\Role;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

class Phase13StorefrontApisTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolePermissionSeeder::class);
        $this->seed(\Database\Seeders\CatalogSeeder::class);
    }

    private function createCustomer(): User
    {
        $user = User::create([
            'name' => 'Customer ' . Str::random(4),
            'email' => 'cust.' . Str::random(5) . '@velora.com',
            'password' => Hash::make('Password123!'),
            'role' => 'Customer',
            'status' => 'Active',
        ]);
        if ($role = Role::where('name', 'Customer')->first()) {
            $user->roles()->sync([$role->id]);
        }
        return $user;
    }

    public function test_wishlist_v1_crud_isolation_validation_and_idempotent_sync(): void
    {
        $customerA = $this->createCustomer();
        $customerB = $this->createCustomer();
        $tokenA = $customerA->createToken('a')->plainTextToken;
        $tokenB = $customerB->createToken('b')->plainTextToken;

        $products = Product::where('status', 'active')->take(2)->get();
        $this->assertCount(2, $products);
        $prod1 = $products[0];
        $prod2 = $products[1];

        $draft = Product::create([
            'id' => 'prod-wsh-draft',
            'name' => 'Draft Coat',
            'slug' => 'draft-coat-' . Str::random(4),
            'price' => 200,
            'category_id' => $prod1->category_id,
            'status' => 'draft',
        ]);

        // Unauthenticated -> 401
        $this->getJson('/api/v1/wishlist')->assertStatus(401);
        $this->postJson('/api/v1/wishlist/items', ['product_id' => $prod1->id])->assertStatus(401);

        // Add active product -> 201
        $this->postJson('/api/v1/wishlist/items', ['product_id' => $prod1->id], [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(201)->assertJsonPath('data.added', true)->assertJsonPath('data.count', 1);

        // Duplicate add is idempotent -> 200 added=false, count still 1
        $this->postJson('/api/v1/wishlist/items', ['product_id' => $prod1->id], [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(200)->assertJsonPath('data.added', false)->assertJsonPath('data.count', 1);

        // Invalid & draft product rejected -> 422
        $this->postJson('/api/v1/wishlist/items', ['product_id' => 'nonexistent'], [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(422);
        $this->postJson('/api/v1/wishlist/items', ['product_id' => $draft->id], [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(422);

        // Customer B cannot see Customer A's wishlist items
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/wishlist', ['Authorization' => 'Bearer ' . $tokenB])
            ->assertStatus(200)->assertJsonPath('data.count', 0);

        // Status check for multiple products
        $this->app['auth']->forgetGuards();
        $statusRes = $this->getJson("/api/v1/wishlist/status?product_ids={$prod1->id},{$prod2->id}", [
            'Authorization' => 'Bearer ' . $tokenA,
        ])->assertStatus(200);
        $this->assertTrue($statusRes->json("data.statuses.{$prod1->id}"));
        $this->assertFalse($statusRes->json("data.statuses.{$prod2->id}"));

        // Guest-to-customer sync: merges prod2, skips draft & nonexistent, preserves prod1
        $syncRes = $this->postJson('/api/v1/wishlist/sync', [
            'product_ids' => [$prod1->id, $prod2->id, $draft->id, 'bad-id'],
        ], ['Authorization' => 'Bearer ' . $tokenA])
            ->assertStatus(200)
            ->assertJsonPath('data.count', 2)
            ->assertJsonPath('data.addedCount', 1)
            ->assertJsonPath('data.skippedCount', 2);

        // Repeated sync is idempotent
        $this->postJson('/api/v1/wishlist/sync', [
            'product_ids' => [$prod1->id, $prod2->id],
        ], ['Authorization' => 'Bearer ' . $tokenA])
            ->assertStatus(200)
            ->assertJsonPath('data.count', 2)
            ->assertJsonPath('data.addedCount', 0);

        // Remove single item & clear wishlist
        $this->deleteJson("/api/v1/wishlist/items/{$prod1->id}", [], ['Authorization' => 'Bearer ' . $tokenA])
            ->assertStatus(200)->assertJsonPath('data.count', 1);

        $this->deleteJson('/api/v1/wishlist/items', [], ['Authorization' => 'Bearer ' . $tokenA])
            ->assertStatus(200)->assertJsonPath('data.count', 0);
    }

    public function test_newsletter_v1_subscribe_confirm_unsubscribe_and_throttling(): void
    {
        Mail::fake();

        // Invalid email -> 422
        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'not-an-email'])
            ->assertStatus(422);

        // Valid subscription -> 200, stored as pending with hashed tokens
        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'Subscriber@Velora.com'])
            ->assertStatus(200);

        $sub = NewsletterSubscription::where('email', 'subscriber@velora.com')->firstOrFail();
        $this->assertEquals('pending', $sub->status);
        $this->assertNotNull($sub->confirmation_token_hash);
        $this->assertNotNull($sub->unsubscribe_token_hash);

        // Duplicate subscription -> safe 200, single row
        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'subscriber@velora.com'])
            ->assertStatus(200);
        $this->assertEquals(1, NewsletterSubscription::where('email', 'subscriber@velora.com')->count());

        // Expired token rejected -> 422
        $rawExpired = 'expired_tok_' . Str::random(20);
        $sub->update([
            'confirmation_token_hash' => hash('sha256', $rawExpired),
            'confirmation_expires_at' => now()->subHour(),
        ]);
        $this->getJson('/api/v1/newsletter/confirm?token=' . $rawExpired)->assertStatus(422);

        // Valid token confirms -> 200, clears token so reuse fails
        $rawValid = 'valid_tok_' . Str::random(20);
        $sub->update([
            'confirmation_token_hash' => hash('sha256', $rawValid),
            'confirmation_expires_at' => now()->addHours(24),
        ]);
        $this->getJson('/api/v1/newsletter/confirm?token=' . $rawValid)
            ->assertStatus(200)->assertJsonPath('data.status', 'subscribed');

        $this->assertEquals('subscribed', $sub->fresh()->status);
        $this->assertNull($sub->fresh()->confirmation_token_hash);

        // Token reuse prevented -> 422
        $this->getJson('/api/v1/newsletter/confirm?token=' . $rawValid)->assertStatus(422);

        // Unsubscribe & idempotent repeat
        $rawUnsub = 'unsub_tok_' . Str::random(20);
        $sub->update(['unsubscribe_token_hash' => hash('sha256', $rawUnsub)]);

        $this->postJson('/api/v1/newsletter/unsubscribe', ['token' => $rawUnsub])
            ->assertStatus(200)->assertJsonPath('data.status', 'unsubscribed');
        $this->assertEquals('unsubscribed', $sub->fresh()->status);

        $this->postJson('/api/v1/newsletter/unsubscribe', ['token' => $rawUnsub])
            ->assertStatus(200)->assertJsonPath('data.status', 'unsubscribed');

        // Rate limiting (10/min on newsletter)
        for ($i = 0; $i < 8; $i++) {
            $this->postJson('/api/v1/newsletter/subscribe', ['email' => "rate{$i}@velora.com"]);
        }
        // After 10+ total newsletter calls from same IP -> 429
        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'rate_over@velora.com'])
            ->assertStatus(429);
    }
}
