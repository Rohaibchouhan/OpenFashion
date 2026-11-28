<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Services\NewsletterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NewsletterV1Controller extends Controller
{
    public function __construct(protected NewsletterService $newsletterService) {}

    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email:rfc|max:255',
        ]);

        $result = $this->newsletterService->subscribe($validated['email']);

        $message = $result['emailDelivery'] === 'dispatched'
            ? 'Thank you. Please check your email to confirm your VELORA Circle subscription.'
            : ($result['emailDelivery'] === 'failed'
                ? 'Your subscription request was saved, but confirmation email delivery could not be completed.'
                : 'Your subscription request has been recorded.');

        return ApiResponse::success([
            'emailDelivery' => $result['emailDelivery'],
        ], $message, 200);
    }

    public function confirm(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => 'required|string|max:128',
        ]);

        $this->newsletterService->confirm($validated['token']);

        return ApiResponse::success([
            'status' => 'subscribed',
        ], 'Your VELORA Circle subscription has been confirmed.');
    }

    public function unsubscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => 'required|string|max:128',
        ]);

        $this->newsletterService->unsubscribe($validated['token']);

        return ApiResponse::success([
            'status' => 'unsubscribed',
        ], 'You have been unsubscribed from the VELORA Circle.');
    }
}
