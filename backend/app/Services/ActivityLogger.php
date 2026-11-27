<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class ActivityLogger
{
    public static function log(
        ?Request $request,
        string $action,
        ?Model $subject = null,
        ?string $description = null,
        array $properties = [],
        ?User $actor = null
    ): ActivityLog {
        $resolvedActor = $actor ?? $request?->user();

        return ActivityLog::create([
            'actor_id' => $resolvedActor?->id,
            'actor_type' => $resolvedActor ? $resolvedActor::class : null,
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject ? (string) $subject->getKey() : null,
            'description' => $description,
            'properties' => $properties,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'created_at' => now(),
        ]);
    }
}
