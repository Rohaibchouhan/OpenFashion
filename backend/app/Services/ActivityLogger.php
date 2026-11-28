<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class ActivityLogger
{
    private const SENSITIVE_KEYS = [
        'password',
        'password_confirmation',
        'current_password',
        'new_password',
        'token',
        'access_token',
        'refresh_token',
        'remember_token',
        'secret',
        'api_key',
        'card_number',
        'cvv',
        'cvc',
        'authorization',
        'stripe_signature',
    ];

    public static function log(
        ?Request $request,
        string $action,
        ?Model $subject = null,
        ?string $description = null,
        array $properties = [],
        ?User $actor = null
    ): ActivityLog {
        $resolvedActor = $actor ?? $request?->user();
        $sanitized = self::redactSensitive($properties);

        if ($resolvedActor && !isset($sanitized['actor_name'])) {
            $sanitized['actor_name'] = $resolvedActor->name;
        }
        if ($request && !isset($sanitized['request_id']) && ($reqId = $request->header('X-Request-Id'))) {
            $sanitized['request_id'] = (string) $reqId;
        }

        return ActivityLog::create([
            'actor_id' => $resolvedActor?->id,
            'actor_type' => $resolvedActor ? $resolvedActor::class : null,
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject ? (string) $subject->getKey() : null,
            'description' => $description,
            'properties' => $sanitized,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'created_at' => now(),
        ]);
    }

    private static function redactSensitive(array $data): array
    {
        $clean = [];
        foreach ($data as $key => $value) {
            $lower = strtolower((string) $key);
            if (in_array($lower, self::SENSITIVE_KEYS, true)) {
                $clean[$key] = '[REDACTED]';
                continue;
            }
            if (is_array($value)) {
                $clean[$key] = self::redactSensitive($value);
            } else {
                $clean[$key] = $value;
            }
        }
        return $clean;
    }
}
