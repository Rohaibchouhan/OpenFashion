<?php

namespace Tests\Feature;

use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\ProductVariant;
use Tests\TestCase;

class CheckoutAndInventoryTest extends TestCase
{
    public function test_checkout_atomically_deducts_variant_stock(): void
    {
        // Find variant VEL-CT-CAM-S and ensure adequate stock for test
        $variant = ProductVariant::where('sku', 'VEL-CT-CAM-S')->firstOrFail();
        $variant->update(['stock' => 10]);
        $stockBefore = 10;

        $response = $this->postJson('/api/checkout/process', [
            'fullName' => 'Julian Croft',
            'email' => 'j.croft@example.co.uk',
            'phone' => '+44 20 7946 0888',
            'street' => '22 Old Bond Street',
            'city' => 'London',
            'postalCode' => 'W1S 4PY',
            'country' => 'United Kingdom',
            'shippingMethod' => 'standard',
            'paymentMethod' => 'card',
            'items' => [
                [
                    'productId' => 'prod-01',
                    'variantId' => $variant->id,
                    'sku' => $variant->sku,
                    'quantity' => 2,
                ]
            ]
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true);

        // Check stock was decremented by 2
        $variant->refresh();
        $this->assertEquals($stockBefore - 2, $variant->stock);

        // Check inventory movement was logged
        $this->assertDatabaseHas('inventory_movements', [
            'variant_id' => $variant->id,
            'type' => 'deduction',
            'quantity' => -2,
        ]);
    }

    public function test_prevent_overselling_when_stock_insufficient(): void
    {
        $variant = ProductVariant::where('sku', 'VEL-CT-CAM-S')->firstOrFail();
        $excessQuantity = $variant->stock + 100;

        $response = $this->postJson('/api/checkout/process', [
            'fullName' => 'Excess Buyer',
            'email' => 'buyer@example.com',
            'street' => '10 Downing Street',
            'city' => 'London',
            'postalCode' => 'SW1A 2AA',
            'country' => 'United Kingdom',
            'shippingMethod' => 'standard',
            'paymentMethod' => 'card',
            'items' => [
                [
                    'productId' => 'prod-01',
                    'variantId' => $variant->id,
                    'sku' => $variant->sku,
                    'quantity' => $excessQuantity,
                ]
            ]
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_order_cancellation_restocks_inventory(): void
    {
        $admin = \App\Models\User::where('role', 'Super Admin')->firstOrFail();
        $order = Order::with('items')->where('status', 'Processing')->first();

        if (!$order) {
            $order = Order::firstOrFail();
            $order->update(['status' => 'Processing']);
        }

        $item = $order->items->first();
        if (!$item->variant_id) {
            $variant = ProductVariant::first();
            $item->update(['variant_id' => $variant->id]);
        }

        $variant = ProductVariant::findOrFail($item->variant_id);
        $stockBefore = $variant->stock;

        $token = $admin->createToken('admin_test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/admin/orders/{$order->id}/cancel", [
                'reason' => 'Client requested cancellation prior to atelier dispatch',
            ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        $variant->refresh();
        $this->assertEquals($stockBefore + $item->quantity, $variant->stock);
    }
}
