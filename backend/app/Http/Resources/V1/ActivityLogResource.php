<?php

namespace App\Http\Resources\V1;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActivityLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var ActivityLog $log */
        $log = $this->resource;
        $properties = is_array($log->properties) ? $log->properties : [];
        $actionParts = explode('.', (string) $log->action, 2);
        $module = $actionParts[0] ?: 'system';

        return [
            'id' => $log->id,
            'actorId' => $log->actor_id,
            'actorName' => $log->actor?->name ?? ($properties['actor_name'] ?? 'System'),
            'actorEmail' => $log->actor?->email,
            'actorRole' => $log->actor?->role,
            'action' => $log->action,
            'module' => $module,
            'subjectType' => $log->subject_type ? class_basename($log->subject_type) : null,
            'subjectId' => $log->subject_id,
            'description' => $log->description,
            'properties' => $properties,
            'ipAddress' => $log->ip_address,
            'requestId' => $properties['request_id'] ?? null,
            'createdAt' => $log->created_at?->toIso8601String(),
            'formattedDate' => $log->created_at?->format('M d, Y H:i:s'),
        ];
    }
}
