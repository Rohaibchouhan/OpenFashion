<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ReplySupportRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\SupportRequestResource;
use App\Models\ContactEnquiry;
use App\Services\ActivityLogger;
use App\Services\SupportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminSupportV1Controller extends Controller
{
    public function __construct(
        protected SupportService $supportService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = ContactEnquiry::query();

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', $status);
            }
        }

        $tickets = $query->orderByDesc('created_at')->get()
            ->map(fn (ContactEnquiry $t) => (new SupportRequestResource($t))->toArray($request))
            ->values();

        return ApiResponse::success([
            'supportRequests' => $tickets,
        ], 'Admin support requests retrieved successfully.');
    }

    public function reply(ReplySupportRequest $request, string $id): JsonResponse
    {
        $ticket = ContactEnquiry::where('id', $id)->orWhere('ticket_reference', $id)->firstOrFail();
        $validated = $request->validated();

        $updated = $this->supportService->addReply(
            ticket: $ticket,
            message: $validated['message'],
            actor: $request->user(),
            isStaff: true,
            nextStatus: $validated['status'] ?? null
        );

        ActivityLogger::log(
            $request,
            'support.replied',
            $updated,
            "Replied to support ticket {$updated->ticket_reference}"
        );

        return ApiResponse::success([
            'supportRequest' => (new SupportRequestResource($updated))->toArray($request),
        ], 'Support response sent successfully.');
    }
}
