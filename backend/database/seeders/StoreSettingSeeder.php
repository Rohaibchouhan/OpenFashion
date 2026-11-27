<?php

namespace Database\Seeders;

use App\Models\Promotion;
use App\Models\ShippingMethod;
use App\Models\StoreSetting;
use Illuminate\Database\Seeder;

class StoreSettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'store_name', 'value' => 'VELORA', 'type' => 'string', 'group' => 'general', 'description' => 'Storefront brand name', 'is_public' => true],
            ['key' => 'support_email', 'value' => 'concierge@velorafashion.com', 'type' => 'string', 'group' => 'general', 'description' => 'Customer concierge email', 'is_public' => true],
            ['key' => 'support_phone', 'value' => '+1 (555) 019-2834', 'type' => 'string', 'group' => 'general', 'description' => 'Customer concierge phone', 'is_public' => true],
            ['key' => 'default_currency', 'value' => 'USD', 'type' => 'string', 'group' => 'commerce', 'description' => 'Default storefront currency ISO code', 'is_public' => true],
            ['key' => 'free_shipping_threshold', 'value' => '100.00', 'type' => 'decimal', 'group' => 'shipping', 'description' => 'Order subtotal qualifying for free standard shipping', 'is_public' => true],
            ['key' => 'standard_shipping_fee', 'value' => '15.00', 'type' => 'decimal', 'group' => 'shipping', 'description' => 'Standard shipping fee', 'is_public' => true],
            ['key' => 'express_shipping_fee', 'value' => '25.00', 'type' => 'decimal', 'group' => 'shipping', 'description' => 'Express shipping fee', 'is_public' => true],
            ['key' => 'tax_rate', 'value' => '0.08', 'type' => 'decimal', 'group' => 'tax', 'description' => 'Default sales tax rate', 'is_public' => false],
            ['key' => 'low_stock_threshold', 'value' => '5', 'type' => 'integer', 'group' => 'inventory', 'description' => 'Default low-stock alert threshold', 'is_public' => false],
        ];

        foreach ($settings as $setting) {
            StoreSetting::updateOrCreate(
                ['key' => $setting['key']],
                $setting
            );
        }

        ShippingMethod::updateOrCreate(
            ['code' => 'standard'],
            [
                'name' => 'Complimentary Standard Luxury Courier',
                'description' => 'Delivery within 3-5 business days. Free on orders $100+',
                'cost' => 15.00,
                'free_threshold' => 100.00,
                'estimated_days' => '3-5 business days',
                'is_active' => true,
            ]
        );

        ShippingMethod::updateOrCreate(
            ['code' => 'express'],
            [
                'name' => 'White-Glove Express Overnight Freight',
                'description' => 'Guaranteed next business day delivery with signature confirmation.',
                'cost' => 25.00,
                'free_threshold' => null,
                'estimated_days' => '1 business day',
                'is_active' => true,
            ]
        );

        $promoPath = database_path('data/promotions.json');
        if (file_exists($promoPath)) {
            $promotionsData = json_decode(file_get_contents($promoPath), true) ?? [];
            foreach ($promotionsData as $p) {
                Promotion::firstOrCreate(
                    ['code' => strtoupper($p['code'])],
                    [
                        'title' => $p['description'] ?? $p['code'],
                        'description' => $p['description'] ?? null,
                        'discount_type' => $p['discountType'] ?? 'percentage',
                        'value' => (float) ($p['value'] ?? 0),
                        'min_order' => (float) ($p['minOrder'] ?? 0),
                        'is_active' => true,
                    ]
                );
            }
        }
    }
}
