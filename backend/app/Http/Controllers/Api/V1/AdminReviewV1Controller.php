<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ModerateReviewRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ReviewResource;
use App\Models\Review;
use App\Services\ActivityLogger;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminReviewV1Controller extends Controller
{
    public function __construct(
        protected ReviewService $reviewService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Review::with(['product', 'user']);

        if ($status = $request->query('status')) {
            if (strtolower($status) !== 'all') {
                $mapped = match (strtolower($status)) {
                    'published' => 'approved',
                    default => strtolower($status),
                };
                $query->where('status', $mapped);
            }
        }

        if ($rating = $request->query('rating')) {
            if (strtolower($rating) !== 'all') {
                $query->where('rating', (int) $rating);
            }
        }

        if ($productId = $request->query('product_id')) {
            if (strtolower($productId) !== 'all') {
                $query->where('product_id', $productId);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('author_name', 'like', "%{$search}%")
                    ->orWhere('title', 'like', "%{$search}%")
                    ->orWhere('content', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $query->orderByDesc('created_at')->paginate($perPage);

        $reviews = collect($paginator->items())
            ->map(fn (Review $r) => (new ReviewResource($r, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'reviews' => $reviews,
        ], 'Admin reviews retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function moderate(ModerateReviewRequest $request, int $id): JsonResponse
    {
        $review = Review::with(['product', 'user', 'order'])->findOrFail($id);
        $validated = $request->validated();

        $updated = $this->reviewService->moderateReview(
            review: $review,
            status: $validated['status'],
            note: $validated['note'] ?? null,
            admin: $request->user()
        );

        ActivityLogger::log(
            $request,
            'review.moderated',
            $updated,
            "Moderated review #{$updated->id} -> {$updated->status}",
            ['status' => $updated->status, 'note' => $validated['note'] ?? null]
        );

        return ApiResponse::success([
            'review' => (new ReviewResource($updated, adminView: true))->toArray($request),
        ], "Review status updated to {$updated->status}.");
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $review = Review::with('product')->findOrFail($id);
        $this->reviewService->deleteReview($review, $request->user(), isAdmin: true);

        ActivityLogger::log(
            $request,
            'review.deleted',
            null,
            "Admin deleted review #{$id}"
        );

        return ApiResponse::success([], 'Review deleted successfully.');
    }
}
