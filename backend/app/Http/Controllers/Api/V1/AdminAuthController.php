<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\UserResource;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AdminAuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = User::where('email', strtolower($validated['email']))->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided administrator credentials do not match our records.'],
            ]);
        }

        if (!$user->isAdmin()) {
            return ApiResponse::error('Unauthorized: administrative privileges required.', 403);
        }

        if (!$user->isActive()) {
            return ApiResponse::error('Your administrator account is inactive or suspended.', 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        if ($request->hasSession()) {
            Auth::guard('web')->login($user, (bool) ($validated['remember'] ?? false));
            $request->session()->regenerate();
        }

        ActivityLogger::log($request, 'admin.login', $user, "Administrator {$user->email} signed in", [], $user);

        $user->load(['roles.permissions']);

        $payload = [
            'user' => new UserResource($user),
        ];

        if (!$request->hasSession()) {
            $payload['token'] = $user->createToken('admin_token')->plainTextToken;
        }

        return ApiResponse::success($payload, 'Administrator signed in successfully.');
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        if ($user) {
            ActivityLogger::log($request, 'admin.logout', $user, "Administrator {$user->email} signed out", [], $user);
        }

        return ApiResponse::success(null, 'Administrator signed out successfully.');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['roles.permissions']);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'Administrator profile retrieved successfully.');
    }
}
