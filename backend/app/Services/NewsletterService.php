<?php

namespace App\Services;

use App\Models\NewsletterSubscription;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class NewsletterService
{
    public const CONFIRMATION_TTL_HOURS = 24;

    public function subscribe(string $email): array
    {
        $normalized = strtolower(trim($email));
        $rawConfirmToken = Str::random(64);
        $rawUnsubscribeToken = Str::random(64);

        $subscription = DB::transaction(function () use ($normalized, $rawConfirmToken, $rawUnsubscribeToken) {
            $existing = NewsletterSubscription::where('email', $normalized)->lockForUpdate()->first();

            if ($existing && $existing->status === 'subscribed') {
                return $existing;
            }

            if ($existing) {
                $existing->update([
                    'status' => 'pending',
                    'confirmation_token_hash' => hash('sha256', $rawConfirmToken),
                    'confirmation_expires_at' => now()->addHours(self::CONFIRMATION_TTL_HOURS),
                    'unsubscribe_token_hash' => $existing->unsubscribe_token_hash ?: hash('sha256', $rawUnsubscribeToken),
                    'unsubscribed_at' => null,
                ]);
                return $existing->fresh();
            }

            return NewsletterSubscription::create([
                'email' => $normalized,
                'status' => 'pending',
                'confirmation_token_hash' => hash('sha256', $rawConfirmToken),
                'confirmation_expires_at' => now()->addHours(self::CONFIRMATION_TTL_HOURS),
                'unsubscribe_token_hash' => hash('sha256', $rawUnsubscribeToken),
            ]);
        });

        $emailDelivery = 'not_configured';
        if ($subscription->status === 'pending') {
            $mailer = config('mail.default', 'log');
            $isLiveTransport = !in_array($mailer, ['log', 'array'], true);
            if ($isLiveTransport || app()->runningUnitTests()) {
                try {
                    $confirmUrl = rtrim((string) config('app.url', 'http://localhost:8000'), '/')
                        . '/api/v1/newsletter/confirm?token=' . urlencode($rawConfirmToken);

                    Mail::raw(
                        "Confirm your VELORA Circle newsletter subscription: {$confirmUrl}",
                        fn ($msg) => $msg->to($normalized)->subject('Confirm your VELORA Circle subscription')
                    );
                    $emailDelivery = $isLiveTransport ? 'dispatched' : 'test_dispatched';
                } catch (\Throwable $e) {
                    Log::warning('Newsletter confirmation email delivery failed', [
                        'email_hash' => hash('sha256', $normalized),
                        'error' => $e->getMessage(),
                    ]);
                    $emailDelivery = 'failed';
                }
            }
        }

        // Generic non-enumerable response for public callers
        return [
            'status' => 'pending_or_subscribed',
            'emailDelivery' => $emailDelivery,
        ];
    }

    public function confirm(string $token): NewsletterSubscription
    {
        $hash = hash('sha256', trim($token));

        return DB::transaction(function () use ($hash) {
            $sub = NewsletterSubscription::where('confirmation_token_hash', $hash)
                ->lockForUpdate()
                ->first();

            if (!$sub) {
                throw ValidationException::withMessages([
                    'token' => ['Confirmation token is invalid or has already been used.'],
                ]);
            }

            if ($sub->confirmation_expires_at && $sub->confirmation_expires_at->isPast()) {
                throw ValidationException::withMessages([
                    'token' => ['Confirmation token has expired. Please subscribe again.'],
                ]);
            }

            $sub->update([
                'status' => 'subscribed',
                'confirmed_at' => now(),
                'confirmation_token_hash' => null,
                'confirmation_expires_at' => null,
                'unsubscribed_at' => null,
            ]);

            return $sub->fresh();
        });
    }

    public function unsubscribe(string $token): bool
    {
        $hash = hash('sha256', trim($token));

        return DB::transaction(function () use ($hash) {
            $sub = NewsletterSubscription::where('unsubscribe_token_hash', $hash)
                ->lockForUpdate()
                ->first();

            if (!$sub) {
                throw ValidationException::withMessages([
                    'token' => ['Invalid unsubscribe token.'],
                ]);
            }

            if ($sub->status !== 'unsubscribed') {
                $sub->update([
                    'status' => 'unsubscribed',
                    'unsubscribed_at' => now(),
                    'confirmation_token_hash' => null,
                    'confirmation_expires_at' => null,
                ]);
            }

            return true;
        });
    }
}
