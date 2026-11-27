<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    public function __construct($resource, protected ?string $shippingMethod = null)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $totals = $this->calculateTotals($this->shippingMethod);

        return array_merge($totals, [
            'sessionToken' => $this->session_token,
        ]);
    }
}
