<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreReviewRequest;
use App\Http\Requests\Api\V1\UpdateReviewRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ReviewResource;
use App\Models\Product;
use App\Models\Review;
use App\Services\ActivityLogger;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewV1Controller extends Controller
{
    public function __construct(
        protected ReviewService $reviewService
    ) {}

    public function index(Request $request, string $slug): JsonResponse
    {
        $product = Product::where('slug', $slug)->orWhere('id', $slug)->firstOrFail();

        $reviews = Review::where('product_id', $product->id)
            ->where('status', 'approved')
            ->orderByDesc('created_at')
            ->get();

        return ApiResponse::success([
            'stats' => [
                'averageRating' => $reviews->count() > 0 ? round((float) $reviews->avg('rating'), 1) : 0.0,
                'totalReviews' => $reviews->count(),
            ],
            'reviews' => $reviews->map(fn (Review $r) => (new ReviewResource($r, adminView: false))->toArray($request))->values(),
        ], 'Product reviews retrieved successfully.');
    }

    public function mine(Request $request): JsonResponse
    {
        $reviews = Review::with('product')
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Review $r) => (new ReviewResource($r, adminView: false))->toArray($request))
            ->values();

        return ApiResponse::success([
            'reviews' => $reviews,
        ], 'Customer reviews retrieved successfully.');
    }

    public function store(StoreReviewRequest $request, string $slug): JsonResponse
    {
        $product = Product::where('slug', $slug)->orWhere('id', $slug)->firstOrFail();
        $images = $request->file('images', []);
        if (!is_array($images)) {
            $images = $images ? [$images] : [];
        }

        $review = $this->reviewService->createReview($request->user(), $product, $request->validated(), $images);

        ActivityLogger::log(
            $request,
            'review.submitted',
            $review,
            "Customer submitted review for {$product->name}",
            ['rating' => $review->rating],
            $request->user()
        );

        return ApiResponse::success([
            'review' => (new ReviewResource($review, adminView: false))->toArray($request),
        ], 'Review submitted successfully.', 201);
    }

    public function update(UpdateReviewRequest $request, int $id): JsonResponse
    {
        $review = Review::with('product')->findOrFail($id);
        $updated = $this->reviewService->updateReview($review, $request->user(), $request->validated());

        return ApiResponse::success([
            'review' => (new ReviewResource($updated, adminView: false))->toArray($request),
        ], 'Review updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $review = Review::with('product')->findOrFail($id);
        $this->reviewService->deleteReview($review, $request->user(), isAdmin: false);

        return ApiResponse::success([], 'Review deleted successfully.');
    }
}
