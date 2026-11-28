<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ActivityLogResource;
use App\Models\ActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminActivityLogV1Controller extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $search = trim((string) $request->query('search', ''));
        $actorId = $request->query('actor_id');
        $action = trim((string) $request->query('action', ''));
        $module = trim((string) $request->query('module', ''));
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $query = ActivityLog::with('actor:id,name,email,role')
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('subject_id', 'like', "%{$search}%")
                    ->orWhereHas('actor', fn ($aq) => $aq->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"));
            });
        }

        if ($actorId !== null && $actorId !== '') {
            $query->where('actor_id', (int) $actorId);
        }

        if ($action !== '') {
            $query->where('action', $action);
        }

        if ($module !== '') {
            $query->where('action', 'like', "{$module}.%");
        }

        if ($dateFrom) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }
        if ($dateTo) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $paginated = $query->paginate($perPage);

        return ApiResponse::success([
            'logs' => $paginated->getCollection()
                ->map(fn (ActivityLog $log) => (new ActivityLogResource($log))->toArray($request))
                ->values(),
        ], 'Activity logs retrieved successfully.', 200, [
            'current_page' => $paginated->currentPage(),
            'last_page' => $paginated->lastPage(),
            'per_page' => $paginated->perPage(),
            'total' => $paginated->total(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $log = ActivityLog::with('actor:id,name,email,role')->findOrFail($id);

        return ApiResponse::success([
            'log' => (new ActivityLogResource($log))->toArray($request),
        ], 'Activity log retrieved successfully.');
    }
}
