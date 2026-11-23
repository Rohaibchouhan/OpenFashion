<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WishlistController extends Controller
{
    /**
     * Get user wishlist.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $wishlist = Wishlist::firstOrCreate(['user_id' => $user->id]);

        $items = WishlistItem::with(['product.images', 'product.variants'])
            ->where('wishlist_id', $wishlist->id)
            ->get()
            ->map(function ($wItem) {
                $p = $wItem->product;
                if (!$p) return null;
                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'slug' => $p->slug,
                    'price' => (float) $p->price,
                    'originalPrice' => $p->original_price ? (float) $p->original_price : null,
                    'category' => $p->category_id,
                    'image' => $p->images->first()?->image_url,
                    'inStock' => $p->total_stock > 0,
                    'addedAt' => $wItem->created_at->format('M d, Y'),
                ];
            })
            ->filter()
            ->values();

        return response()->json([
            'success' => true,
            'data' => $items,
        ]);
    }

    /**
     * Toggle product in wishlist.
     */
    public function toggle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'productId' => 'required|string|exists:products,id',
        ]);

        $user = $request->user();
        $wishlist = Wishlist::firstOrCreate(['user_id' => $user->id]);

        $existing = WishlistItem::where('wishlist_id', $wishlist->id)
            ->where('product_id', $validated['productId'])
            ->first();

        if ($existing) {
            $existing->delete();
            return response()->json([
                'success' => true,
                'action' => 'removed',
                'message' => 'Product removed from your wishlist.',
                'isInWishlist' => false,
            ]);
        }

        WishlistItem::create([
            'wishlist_id' => $wishlist->id,
            'product_id' => $validated['productId'],
        ]);

        return response()->json([
            'success' => true,
            'action' => 'added',
            'message' => 'Product saved to your wishlist.',
            'isInWishlist' => true,
        ]);
    }

    /**
     * Remove product from wishlist.
     */
    public function remove(Request $request, string $productId): JsonResponse
    {
        $user = $request->user();
        $wishlist = Wishlist::where('user_id', $user->id)->first();

        if ($wishlist) {
            WishlistItem::where('wishlist_id', $wishlist->id)
                ->where('product_id', $productId)
                ->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Product removed from wishlist.',
        ]);
    }
}
