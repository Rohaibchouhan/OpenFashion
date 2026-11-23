<?php

namespace App\Http\Controllers;

use App\Models\ContactEnquiry;
use App\Models\NewsletterSubscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EnquiryController extends Controller
{
    /**
     * Subscribe to VELORA newsletter.
     */
    public function newsletter(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email|max:255',
        ]);

        $sub = NewsletterSubscription::firstOrCreate(
            ['email' => strtolower($validated['email'])],
            ['status' => 'active']
        );

        return response()->json([
            'success' => true,
            'message' => 'Thank you for subscribing to VELORA communications.',
        ]);
    }

    /**
     * Submit contact enquiry.
     */
    public function contact(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'subject' => 'nullable|string|max:255',
            'message' => 'required|string|min:10|max:3000',
        ]);

        $enquiry = ContactEnquiry::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'subject' => $validated['subject'] ?? 'Customer Inquiry',
            'message' => $validated['message'],
            'status' => 'unread',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Thank you. Our atelier client services team will respond promptly.',
            'enquiryId' => $enquiry->id,
        ], 201);
    }
}
