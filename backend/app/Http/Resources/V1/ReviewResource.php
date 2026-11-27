<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReviewResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $product = $this->relationLoaded('product') ? $this->product : null;
        $user = $this->relationLoaded('user') ? $this->user : null;

        $displayStatus = match ($this->status) {
            'approved' => 'Published',
            'rejected' => 'Rejected',
            'hidden' => 'Hidden',
            default => 'Pending',
        };

        $data = [
            'id' => $this->id,
            'productId' => $this->product_id,
            'productName' => $product?->name ?? '',
            'productSlug' => $product?->slug,
            'productSku' => $product?->sku,
            'authorName' => $this->author_name,
            'customerName' => $this->author_name,
            'rating' => (int) $this->rating,
            'title' => $this->title,
            'content' => $this->content,
            'images' => $this->images ?? [],
            'isVerifiedPurchase' => (bool) $this->is_verified_purchase,
            'status' => $displayStatus,
            'rawStatus' => $this->status,
            'helpfulCount' => (int) $this->helpful_count,
            'date' => $this->created_at?->format('Y-m-d') ?? '',
            'createdAt' => $this->created_at?->toIso8601String(),
        ];

        if ($this->adminView) {
            $data['customerEmail'] = $user?->email;
            $data['orderId'] = $this->order_id;
            $data['moderationNote'] = $this->moderation_note;
            $data['moderatedAt'] = $this->moderated_at?->toIso8601String();
            $data['moderationHistory'] = $this->moderation_history ?? [];
        }

        return $data;
    }
}
