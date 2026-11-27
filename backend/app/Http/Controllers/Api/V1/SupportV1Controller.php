<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ReplySupportRequest;
use App\Http\Requests\Api\V1\StoreSupportRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\SupportRequestResource;
use App\Models\ContactEnquiry;
use App\Services\SupportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SupportV1Controller extends Controller
{
    public function __construct(
        protected SupportService $supportService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $tickets = ContactEnquiry::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ContactEnquiry $t) => (new SupportRequestResource($t))->toArray($request))
            ->values();

        return ApiResponse::success([
            'supportRequests' => $tickets,
        ], 'Support requests retrieved successfully.');
    }

    public function store(StoreSupportRequest $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $ticket = $this->supportService->createTicket($request->validated(), $user);

        return ApiResponse::success([
            'supportRequest' => (new SupportRequestResource($ticket))->toArray($request),
        ], 'Support request submitted successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $ticket = ContactEnquiry::where('id', $id)->orWhere('ticket_reference', $id)->firstOrFail();

        if ((int) $ticket->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to view this support request.', 403);
        }

        return ApiResponse::success([
            'supportRequest' => (new SupportRequestResource($ticket))->toArray($request),
        ], 'Support request retrieved successfully.');
    }

    public function reply(ReplySupportRequest $request, string $id): JsonResponse
    {
        $ticket = ContactEnquiry::where('id', $id)->orWhere('ticket_reference', $id)->firstOrFail();
        $validated = $request->validated();

        $updated = $this->supportService->addReply(
            ticket: $ticket,
            message: $validated['message'],
            actor: $request->user(),
            isStaff: false
        );

        return ApiResponse::success([
            'supportRequest' => (new SupportRequestResource($updated))->toArray($request),
        ], 'Reply posted successfully.');
    }
}
