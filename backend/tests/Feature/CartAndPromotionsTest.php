<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use Illuminate\Support\Str;
use Tests\TestCase;

class CartAndPromotionsTest extends TestCase
{
    public function test_can_add_item_to_cart_and_calculate_totals_server_side(): void
    {
        $sessionToken = Str::random(40);

        // Add prod-01 with color Camel and size 48 / M
        $response = $this->withHeader('X-Session-Token', $sessionToken)
            ->postJson('/api/cart/items', [
                'productId' => 'prod-01',
                'color' => 'Camel',
                'size' => '48 / M',
                'quantity' => 2,
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('cart.totalItems', 2);

        // Subtotal should be 580 * 2 = 1160
        $this->assertEquals(1160.00, $response->json('cart.subtotal'));
    }

    public function test_can_apply_and_validate_promo_code(): void
    {
        $sessionToken = Str::random(40);

        // Add item
        $this->withHeader('X-Session-Token', $sessionToken)
            ->postJson('/api/cart/items', [
                'productId' => 'prod-01',
                'color' => 'Camel',
                'size' => '48 / M',
                'quantity' => 1,
            ]);

        // Apply promo code VELORA15 (15% off)
        $promoResponse = $this->withHeader('X-Session-Token', $sessionToken)
            ->postJson('/api/cart/promo', [
                'code' => 'VELORA15',
            ]);

        $promoResponse->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('cart.appliedPromo.code', 'VELORA15');

        // Subtotal: 580, 15% discount = 87
        $this->assertEquals(87.00, $promoResponse->json('cart.discount'));
    }

    public function test_invalid_promo_is_rejected(): void
    {
        $sessionToken = Str::random(40);

        $response = $this->withHeader('X-Session-Token', $sessionToken)
            ->postJson('/api/cart/promo', [
                'code' => 'INVALID_CODE_XYZ',
            ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }
}
