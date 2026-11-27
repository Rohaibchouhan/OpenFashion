<?php

namespace App\Services;

use App\Models\ContactEnquiry;
use App\Models\Order;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class SupportService
{
    public const STATUSES = [
        'Open',
        'In Progress',
        'Waiting for Customer',
        'Resolved',
        'Closed',
    ];

    public function createTicket(array $data, ?User $user = null): ContactEnquiry
    {
        $orderNumber = !empty($data['order_number']) ? strtoupper(trim((string) $data['order_number'])) : null;
        if ($orderNumber !== null && $user !== null) {
            $ownsOrder = Order::where('order_number', $orderNumber)->where('user_id', $user->id)->exists();
            if (!$ownsOrder) {
                throw ValidationException::withMessages([
                    'order_number' => ['Order number does not match an order in your account.'],
                ]);
            }
        }

        do {
            $ref = 'SUP-' . strtoupper(Str::random(6));
        } while (ContactEnquiry::where('ticket_reference', $ref)->exists());

        return ContactEnquiry::create([
            'ticket_reference' => $ref,
            'user_id' => $user?->id,
            'name' => trim((string) ($data['name'] ?? $user?->name ?? 'Customer')),
            'email' => strtolower(trim((string) ($data['email'] ?? $user?->email))),
            'order_number' => $orderNumber,
            'subject' => trim((string) ($data['subject'] ?? 'Customer Inquiry')),
            'message' => trim((string) $data['message']),
            'responses' => [],
            'status' => 'Open',
        ]);
    }

    public function addReply(ContactEnquiry $ticket, string $message, User $actor, bool $isStaff, ?string $nextStatus = null): ContactEnquiry
    {
        if (!$isStaff && (int) $ticket->user_id !== (int) $actor->id) {
            throw new AccessDeniedHttpException('You do not have permission to reply to this support request.');
        }

        $responses = (array) ($ticket->responses ?? []);
        $responses[] = [
            'id' => uniqid('msg_'),
            'senderType' => $isStaff ? 'staff' : 'customer',
            'senderName' => $actor->name,
            'message' => trim($message),
            'createdAt' => now()->toIso8601String(),
        ];

        $targetStatus = $nextStatus;
        if ($targetStatus !== null && !in_array($targetStatus, self::STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => ["Invalid support request status '{$targetStatus}'."],
            ]);
        }

        if ($targetStatus === null) {
            $targetStatus = $isStaff ? 'Waiting for Customer' : 'Open';
        }

        $ticket->update([
            'responses' => $responses,
            'status' => $targetStatus,
            'assigned_to' => $isStaff ? ($ticket->assigned_to ?: $actor->id) : $ticket->assigned_to,
            'resolved_at' => in_array($targetStatus, ['Resolved', 'Closed'], true) ? ($ticket->resolved_at ?: now()) : null,
        ]);

        if ($isStaff && $ticket->user) {
            $ticket->user->notify(new OrderLifecycleNotification(
                'support.reply',
                $ticket->ticket_reference ?: ("SUP-" . $ticket->id),
                "Support Reply: {$ticket->subject}",
                "Our atelier concierge replied to support request " . ($ticket->ticket_reference ?: "#{$ticket->id}") . ".",
                ['ticket_id' => $ticket->id]
            ));
        }

        return $ticket->fresh(['user', 'assignee']);
    }
}
