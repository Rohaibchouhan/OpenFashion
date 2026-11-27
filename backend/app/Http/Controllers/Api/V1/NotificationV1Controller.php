<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\NotificationResource;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationV1Controller extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $notifications = Notification::where('notifiable_type', User::class)
            ->where('notifiable_id', (string) $user->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $unreadCount = Notification::where('notifiable_type', User::class)
            ->where('notifiable_id', (string) $user->id)
            ->whereNull('read_at')
            ->count();

        return ApiResponse::success([
            'notifications' => NotificationResource::collection($notifications),
            'unreadCount' => $unreadCount,
        ], 'Notifications retrieved successfully.');
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $notification = Notification::findOrFail($id);

        if ($notification->notifiable_type !== User::class || (string) $notification->notifiable_id !== (string) $request->user()->id) {
            return ApiResponse::error('You do not have permission to update this notification.', 403);
        }

        if ($notification->read_at === null) {
            $notification->update(['read_at' => now()]);
        }

        return ApiResponse::success([
            'notification' => (new NotificationResource($notification->fresh()))->toArray($request),
        ], 'Notification marked as read.');
    }

    public function markAllRead(Request $request): JsonResponse
    {
        Notification::where('notifiable_type', User::class)
            ->where('notifiable_id', (string) $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return ApiResponse::success([], 'All notifications marked as read.');
    }
}
