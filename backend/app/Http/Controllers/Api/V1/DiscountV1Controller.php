<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\Promotion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DiscountV1Controller extends Controller
{
    public function validateCode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'subtotal' => 'nullable|numeric|min:0',
        ]);

        $code = strtoupper(trim($validated['code']));
        $promo = Promotion::where('code', $code)->first();

        if (!$promo) {
            return ApiResponse::error('Promotional code not found.', 404);
        }

        $subtotalCents = (int) round(((float) ($validated['subtotal'] ?? 0)) * 100);
        $user = $request->user('sanctum');
        $result = $promo->validateEligibility($subtotalCents, $user);

        if (!$result['valid']) {
            return ApiResponse::error($result['reason'] ?? 'Promotional code is not eligible.', 422);
        }

        $eligibleDollars = $result['eligible_subtotal_cents'] / 100;
        $discountAmount = match ($promo->discount_type) {
            'percentage' => round($eligibleDollars * ((float) $promo->value / 100), 2),
            'fixed' => min($eligibleDollars, round((float) $promo->value, 2)),
            default => 0.0,
        };

        return ApiResponse::success([
            'valid' => true,
            'code' => $promo->code,
            'discountType' => $promo->discount_type,
            'value' => (float) $promo->value,
            'discountAmount' => $discountAmount,
            'minOrder' => (float) ($promo->min_order ?? 0),
        ], 'Promotional code is valid.');
    }
}
