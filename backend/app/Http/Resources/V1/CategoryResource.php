<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'parentId' => $this->parent_id,
            'parentCategory' => $this->parent_id,
            'slug' => $this->slug,
            'name' => $this->name,
            'shortName' => $this->short_name ?: $this->name,
            'description' => $this->description ?? '',
            'image' => $this->image,
            'badge' => $this->badge,
            'status' => $this->is_active ? 'Active' : 'Inactive',
            'isActive' => (bool) $this->is_active,
            'featured' => (bool) $this->is_featured,
            'sortOrder' => (int) ($this->sort_order ?? 0),
            'itemCount' => (int) ($this->products_count ?? 0),
            'productCount' => (int) ($this->products_count ?? 0),
            'subcategories' => $this->whenLoaded('subcategories', fn () => $this->subcategories->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'slug' => $s->slug,
                'description' => $s->description,
            ])->values()->all(), []),
            'children' => $this->whenLoaded('children', fn () => CategoryResource::collection($this->children)),
        ];
    }
}
