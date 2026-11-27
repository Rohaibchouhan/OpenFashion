<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $dbConnected = false;

        try {
            DB::connection()->getPdo();
            $dbConnected = true;
        } catch (Throwable) {
            $dbConnected = false;
        }

        if (!$dbConnected) {
            return ApiResponse::error('Service unavailable: database connection failed.', 503);
        }

        return ApiResponse::success([
            'status' => 'ok',
            'service' => config('app.name', 'VELORA'),
            'version' => 'v1',
            'database' => 'connected',
            'timestamp' => now()->toIso8601String(),
        ], 'VELORA API v1 is operational.');
    }
}
