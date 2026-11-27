<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\StoreSetting;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class ReviewService
{
    public const STATUSES = ['pending', 'approved', 'rejected', 'hidden'];

    public function createReview(User $customer, Product $product, array $data, array $uploadedImages = []): Review
    {
        // Verify customer has a completed (Delivered) order containing this product
        $orderQuery = Order::where('user_id', $customer->id)
            ->where('status', 'Delivered')
            ->whereHas('items', function ($q) use ($product) {
                $q->where('product_id', $product->id);
            });

        if (!empty($data['order_number'])) {
            $orderQuery->where('order_number', $data['order_number']);
        }

        $eligibleOrder = $orderQuery->latest('delivered_at')->first();
        if (!$eligibleOrder) {
            throw ValidationException::withMessages([
                'product' => ['Only customers with a delivered order containing this product can submit a review.'],
            ]);
        }

        // Duplicate prevention: one review per product per customer (or per order)
        $dup = Review::where('user_id', $customer->id)
            ->where('product_id', $product->id)
            ->exists();

        if ($dup) {
            throw new ConflictHttpException('You have already submitted a review for this product.');
        }

        $storedImages = [];
        foreach ($uploadedImages as $img) {
            if ($img instanceof UploadedFile) {
                $path = Storage::disk('public')->putFile("reviews/{$product->id}", $img);
                if ($path) {
                    $storedImages[] = Storage::disk('public')->url($path);
                }
            }
        }

        $requireMod = (bool) StoreSetting::getValue('reviews_require_moderation', true);
        $initialStatus = $requireMod ? 'pending' : 'approved';

        return DB::transaction(function () use ($customer, $product, $eligibleOrder, $data, $storedImages, $initialStatus) {
            $review = Review::create([
                'product_id' => $product->id,
                'user_id' => $customer->id,
                'order_id' => $eligibleOrder->id,
                'author_name' => trim((string) ($data['author_name'] ?? $customer->name)),
                'rating' => (int) $data['rating'],
                'title' => isset($data['title']) ? trim((string) $data['title']) : null,
                'content' => trim((string) $data['content']),
                'images' => !empty($storedImages) ? $storedImages : null,
                'is_verified_purchase' => true,
                'status' => $initialStatus,
            ]);

            $this->recalculateProductStats($product);

            OrderLifecycleNotification::dispatchForOrder(
                $eligibleOrder,
                'review.submitted',
                "Review Submitted for {$product->name}",
                $initialStatus === 'pending'
                    ? "Thank you for reviewing {$product->name}. Your review is pending moderation."
                    : "Thank you for reviewing {$product->name}. Your review is now live.",
                ['review_id' => $review->id, 'product_id' => $product->id]
            );

            return $review->fresh(['product', 'user', 'order']);
        });
    }

    public function updateReview(Review $review, User $customer, array $data): Review
    {
        if ((int) $review->user_id !== (int) $customer->id) {
            throw new AccessDeniedHttpException('You do not have permission to edit this review.');
        }

        $requireMod = (bool) StoreSetting::getValue('reviews_require_moderation', true);

        return DB::transaction(function () use ($review, $data, $requireMod) {
            $review->update([
                'rating' => array_key_exists('rating', $data) ? (int) $data['rating'] : $review->rating,
                'title' => array_key_exists('title', $data) ? $data['title'] : $review->title,
                'content' => array_key_exists('content', $data) ? $data['content'] : $review->content,
                'status' => $requireMod ? 'pending' : $review->status,
            ]);

            if ($review->product) {
                $this->recalculateProductStats($review->product);
            }

            return $review->fresh(['product', 'user']);
        });
    }

    public function deleteReview(Review $review, User $actor, bool $isAdmin = false): void
    {
        if (!$isAdmin && (int) $review->user_id !== (int) $actor->id) {
            throw new AccessDeniedHttpException('You do not have permission to delete this review.');
        }

        $product = $review->product;
        $review->delete();

        if ($product) {
            $this->recalculateProductStats($product);
        }
    }

    public function moderateReview(Review $review, string $status, ?string $note, User $admin): Review
    {
        $normalized = strtolower(trim($status));
        if ($normalized === 'published') {
            $normalized = 'approved';
        }

        if (!in_array($normalized, self::STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => ["Invalid moderation status '{$status}'."],
            ]);
        }

        return DB::transaction(function () use ($review, $normalized, $note, $admin) {
            $history = (array) ($review->moderation_history ?? []);
            array_unshift($history, [
                'action' => ucfirst($normalized),
                'moderatorId' => $admin->id,
                'moderatorName' => $admin->name,
                'timestamp' => now()->toIso8601String(),
                'note' => $note,
            ]);

            $review->update([
                'status' => $normalized,
                'moderation_note' => $note,
                'moderated_by' => $admin->id,
                'moderated_at' => now(),
                'moderation_history' => $history,
            ]);

            if ($review->product) {
                $this->recalculateProductStats($review->product);
            }

            if ($review->user && $review->order && in_array($normalized, ['approved', 'rejected'], true)) {
                $event = $normalized === 'approved' ? 'review.approved' : 'review.rejected';
                $title = $normalized === 'approved'
                    ? "Review Published: {$review->product?->name}"
                    : "Review Moderation Update: {$review->product?->name}";
                $msg = $normalized === 'approved'
                    ? "Your product review for {$review->product?->name} has been approved and published."
                    : "Your product review for {$review->product?->name} was not approved" . ($note ? ": {$note}" : '.');

                OrderLifecycleNotification::dispatchForOrder($review->order, $event, $title, $msg, ['review_id' => $review->id]);
            }

            return $review->fresh(['product', 'user', 'moderator']);
        });
    }

    public function recalculateProductStats(Product $product): void
    {
        $approvedQuery = Review::where('product_id', $product->id)->where('status', 'approved');
        $count = (int) $approvedQuery->count();
        $avg = $count > 0 ? round((float) $approvedQuery->avg('rating'), 1) : 0.0;

        $product->update([
            'rating' => $avg,
            'review_count' => $count,
        ]);
    }
}
