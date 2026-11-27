<?php

namespace Tests;

use App\Models\CustomerProfile;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Hash;

abstract class TestCase extends BaseTestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        $this->ensureTestingFixtures();
    }

    protected function ensureTestingFixtures(): void
    {
        if (Product::count() === 0) {
            $this->seed(DatabaseSeeder::class);
        }

        $customer = User::firstOrCreate(
            ['email' => 'elena.vance@example.com'],
            [
                'name' => 'Elena Vance',
                'phone' => '+1 (555) 234-5678',
                'password' => Hash::make('password123'),
                'role' => 'Customer',
                'status' => 'Active',
            ]
        );

        CustomerProfile::firstOrCreate(
            ['user_id' => $customer->id],
            [
                'membership_tier' => 'Platinum Member',
                'gender_preference' => 'Women',
                'total_spent' => 4820.00,
                'orders_count' => 6,
            ]
        );

        $promoPath = database_path('data/promotions.json');
        if (file_exists($promoPath) && Promotion::count() === 0) {
            $promotionsData = json_decode(file_get_contents($promoPath), true) ?? [];
            foreach ($promotionsData as $p) {
                Promotion::firstOrCreate(
                    ['code' => strtoupper($p['code'])],
                    [
                        'title' => $p['description'] ?? $p['code'],
                        'description' => $p['description'] ?? null,
                        'discount_type' => $p['discountType'],
                        'value' => (float) $p['value'],
                        'min_order' => (float) ($p['minOrder'] ?? 0),
                        'is_active' => true,
                    ]
                );
            }
        }

        if (Order::count() === 0) {
            $variant = ProductVariant::first();
            $order = Order::create([
                'id' => 'VEL-TEST-0001',
                'order_number' => 'VEL-TEST-0001',
                'user_id' => $customer->id,
                'customer_name' => $customer->name,
                'customer_email' => $customer->email,
                'subtotal' => 580.00,
                'discount_amount' => 0.00,
                'tax_amount' => 46.40,
                'shipping_fee' => 0.00,
                'total_amount' => 626.40,
                'currency' => 'USD',
                'status' => 'Processing',
                'payment_status' => 'Paid',
                'payment_method' => 'card',
                'shipping_method' => 'standard',
                'shipping_address' => [
                    'street' => '742 Evergreen Terrace',
                    'city' => 'New York',
                    'postalCode' => '10001',
                    'country' => 'United States',
                ],
            ]);

            if ($variant) {
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'title' => 'Test Garment',
                    'sku' => $variant->sku,
                    'price' => $variant->price,
                    'quantity' => 1,
                    'total' => $variant->price,
                ]);
            }
        }
    }
}
