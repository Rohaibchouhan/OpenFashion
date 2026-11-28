<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    /**
     * Get reviews for a product.
     */
    public function index(string $productId): JsonResponse
    {
        $product = Product::findOrFail($productId);

        $reviews = Review::where('product_id', $product->id)
            ->where('status', 'approved')
            ->orderBy('created_at', 'desc')
            ->get();

        $avgRating = $reviews->avg('rating') ?: 5.0;

        return response()->json([
            'success' => true,
            'stats' => [
                'averageRating' => round($avgRating, 1),
                'totalReviews' => $reviews->count(),
            ],
            'reviews' => $reviews->map(fn($r) => [
                'id' => $r->id,
                'authorName' => $r->author_name,
                'rating' => $r->rating,
                'title' => $r->title,
                'content' => $r->content,
                'isVerifiedPurchase' => (bool) $r->is_verified_purchase,
                'helpfulCount' => $r->helpful_count,
                'createdAt' => $r->created_at->format('M d, Y'),
            ]),
        ]);
    }

    /**
     * Submit a product review.
     */
    public function store(Request $request, string $productId): JsonResponse
    {
        $product = Product::findOrFail($productId);

        $validated = $request->validate([
            'authorName' => 'required|string|max:100',
            'rating' => 'required|integer|min:1|max:5',
            'title' => 'nullable|string|max:200',
            'content' => 'required|string|min:10|max:2000',
        ]);

        $user = $request->user();

        // Check if verified purchase
        $isVerified = false;
        if ($user) {
            $isVerified = Order::where('user_id', $user->id)
                ->whereHas('items', function ($q) use ($product) {
                    $q->where('product_id', $product->id);
                })
                ->exists();
        }

        $requireModeration = (bool) \App\Models\StoreSetting::getValue('reviews_require_moderation', true);

        $review = Review::create([
            'product_id' => $product->id,
            'user_id' => $user?->id,
            'author_name' => $validated['authorName'],
            'rating' => $validated['rating'],
            'title' => $validated['title'] ?? null,
            'content' => $validated['content'],
            'is_verified_purchase' => $isVerified,
            'status' => $requireModeration ? 'pending' : 'approved',
        ]);

        // Recalculate product review rating and count
        $avg = Review::where('product_id', $product->id)->where('status', 'approved')->avg('rating') ?: 5.0;
        $cnt = Review::where('product_id', $product->id)->where('status', 'approved')->count();
        $product->update([
            'rating' => round($avg, 1),
            'review_count' => $cnt,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Thank you. Your review has been submitted.',
            'review' => $review,
        ], 201);
    }
}
