<?php

namespace App\Services;

use App\Models\Product;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WishlistService
{
    public function getOrCreateWishlist(User $user): Wishlist
    {
        return Wishlist::firstOrCreate(['user_id' => $user->id]);
    }

    public function getActiveProducts(User $user): Collection
    {
        $wishlist = Wishlist::where('user_id', $user->id)->first();
        if (!$wishlist) {
            return collect();
        }

        $items = $wishlist->items()
            ->with([
                'product' => fn ($q) => $q->where('status', 'active')
                    ->with(['category', 'subcategory', 'images', 'variants' => fn ($vq) => $vq->where('is_active', true)->with('inventory')]),
            ])
            ->orderByDesc('created_at')
            ->get();

        return $items->pluck('product')->filter()->values();
    }

    public function addItem(User $user, string $productId): array
    {
        $product = Product::where('id', $productId)->where('status', 'active')->first();
        if (!$product) {
            throw ValidationException::withMessages([
                'product_id' => ['Product not found or is no longer available.'],
            ]);
        }

        return DB::transaction(function () use ($user, $product) {
            $wishlist = Wishlist::where('user_id', $user->id)->lockForUpdate()->first();
            if (!$wishlist) {
                $wishlist = Wishlist::create(['user_id' => $user->id]);
            }

            $item = WishlistItem::firstOrCreate([
                'wishlist_id' => $wishlist->id,
                'product_id' => $product->id,
            ]);

            return [
                'added' => $item->wasRecentlyCreated,
                'products' => $this->getActiveProducts($user),
            ];
        });
    }

    public function removeItem(User $user, string $productId): Collection
    {
        $wishlist = Wishlist::where('user_id', $user->id)->first();
        if ($wishlist) {
            $wishlist->items()->where('product_id', $productId)->delete();
        }

        return $this->getActiveProducts($user);
    }

    public function clear(User $user): void
    {
        $wishlist = Wishlist::where('user_id', $user->id)->first();
        if ($wishlist) {
            $wishlist->items()->delete();
        }
    }

    public function syncItems(User $user, array $productIds): array
    {
        $cleanIds = array_values(array_unique(array_filter(array_map('strval', $productIds))));
        $validIds = empty($cleanIds)
            ? []
            : Product::whereIn('id', $cleanIds)->where('status', 'active')->pluck('id')->all();

        $skippedCount = count($cleanIds) - count($validIds);
        $addedCount = 0;

        DB::transaction(function () use ($user, $validIds, &$addedCount) {
            $wishlist = Wishlist::where('user_id', $user->id)->lockForUpdate()->first();
            if (!$wishlist) {
                $wishlist = Wishlist::create(['user_id' => $user->id]);
            }

            $existingIds = $wishlist->items()->pluck('product_id')->all();
            $toInsert = array_diff($validIds, $existingIds);

            foreach ($toInsert as $pid) {
                WishlistItem::firstOrCreate([
                    'wishlist_id' => $wishlist->id,
                    'product_id' => $pid,
                ]);
                $addedCount++;
            }
        });

        return [
            'products' => $this->getActiveProducts($user),
            'addedCount' => $addedCount,
            'skippedCount' => max(0, $skippedCount),
        ];
    }

    public function statusMap(User $user, array $productIds = []): array
    {
        $wishlist = Wishlist::where('user_id', $user->id)->first();
        if (!$wishlist) {
            return [];
        }

        $savedIds = $wishlist->items()
            ->whereHas('product', fn ($q) => $q->where('status', 'active'))
            ->pluck('product_id')
            ->all();

        if (empty($productIds)) {
            return array_fill_keys($savedIds, true);
        }

        $savedLookup = array_flip($savedIds);
        $map = [];
        foreach ($productIds as $pid) {
            $key = (string) $pid;
            $map[$key] = isset($savedLookup[$key]);
        }

        return $map;
    }
}
