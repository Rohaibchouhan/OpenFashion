<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\StoreSetting;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminSettingsV1Controller extends Controller
{
    public function index(): JsonResponse
    {
        $defaults = [
            'general' => [
                'storeName' => 'VELORA Atelier',
                'legalEntity' => 'VELORA Luxury Fashion Ltd.',
                'contactEmail' => 'concierge@velorafashion.com',
                'supportPhone' => '+1 (800) 555-VELORA',
                'primaryCurrency' => 'USD ($)',
                'timeZone' => 'UTC-5 (Eastern Time)',
            ],
            'tax' => [
                'standardTaxRate' => 8.875,
                'euVatRate' => 20.0,
                'ukVatRate' => 20.0,
                'chargeTaxOnShipping' => true,
            ],
            'logistics' => [
                'freeShippingThreshold' => 250,
                'expressShippingRate' => 25.0,
                'internationalShippingRate' => 45.0,
                'defaultPackaging' => 'Signature VELORA Monogrammed Box & Archival Garment Bag',
            ],
            'notifications' => [
                'emailOnNewOrder' => true,
                'emailOnLowStock' => true,
                'emailOnReturnRequest' => true,
                'dailyDigest' => false,
            ],
        ];

        $settings = [];
        foreach ($defaults as $section => $defaultVal) {
            $stored = StoreSetting::getValue("admin_settings_{$section}");
            $settings[$section] = is_array($stored) ? array_merge($defaultVal, $stored) : $defaultVal;
        }

        return ApiResponse::success([
            'settings' => $settings,
            'policies' => [
                'returnWindowDays' => (int) StoreSetting::getValue('return_window_days', 30),
                'returnShippingPayer' => (string) StoreSetting::getValue('return_shipping_payer', 'merchant'),
                'reviewsRequireModeration' => (bool) StoreSetting::getValue('reviews_require_moderation', true),
            ],
        ], 'Store settings retrieved successfully.');
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'general' => 'sometimes|array',
            'general.storeName' => 'sometimes|string|max:120',
            'general.legalEntity' => 'sometimes|string|max:160',
            'general.contactEmail' => 'sometimes|email|max:160',
            'general.supportPhone' => 'sometimes|string|max:50',
            'general.primaryCurrency' => 'sometimes|string|max:30',
            'general.timeZone' => 'sometimes|string|max:80',
            'tax' => 'sometimes|array',
            'tax.standardTaxRate' => 'sometimes|numeric|min:0|max:100',
            'tax.euVatRate' => 'sometimes|numeric|min:0|max:100',
            'tax.ukVatRate' => 'sometimes|numeric|min:0|max:100',
            'tax.chargeTaxOnShipping' => 'sometimes|boolean',
            'logistics' => 'sometimes|array',
            'logistics.freeShippingThreshold' => 'sometimes|numeric|min:0',
            'logistics.expressShippingRate' => 'sometimes|numeric|min:0',
            'logistics.internationalShippingRate' => 'sometimes|numeric|min:0',
            'logistics.defaultPackaging' => 'sometimes|string|max:255',
            'notifications' => 'sometimes|array',
            'notifications.emailOnNewOrder' => 'sometimes|boolean',
            'notifications.emailOnLowStock' => 'sometimes|boolean',
            'notifications.emailOnReturnRequest' => 'sometimes|boolean',
            'notifications.dailyDigest' => 'sometimes|boolean',
        ]);

        DB::transaction(function () use ($validated) {
            foreach (['general', 'tax', 'logistics', 'notifications'] as $section) {
                if (!isset($validated[$section])) {
                    continue;
                }
                $existing = StoreSetting::getValue("admin_settings_{$section}", []);
                $merged = array_merge(is_array($existing) ? $existing : [], $validated[$section]);

                StoreSetting::updateOrCreate(
                    ['key' => "admin_settings_{$section}"],
                    [
                        'value' => json_encode($merged),
                        'type' => 'json',
                        'group' => $section,
                        'description' => "Store {$section} configuration",
                        'is_public' => false,
                    ]
                );
            }
        });

        ActivityLogger::log(
            $request,
            'settings.updated',
            null,
            'Updated store configuration settings',
            ['sections' => array_keys($validated)]
        );

        return $this->index();
    }
}
