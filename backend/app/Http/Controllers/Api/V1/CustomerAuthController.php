<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\ChangePasswordRequest;
use App\Http\Requests\Api\V1\CustomerRegisterRequest;
use App\Http\Requests\Api\V1\ForgotPasswordRequest;
use App\Http\Requests\Api\V1\LoginRequest;
use App\Http\Requests\Api\V1\ResetPasswordRequest;
use App\Http\Requests\Api\V1\UpdateProfileRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\UserResource;
use App\Models\CustomerProfile;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\CartService;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class CustomerAuthController extends Controller
{
    public function __construct(protected CartService $cartService) {}

    public function register(CustomerRegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => 'Customer',
            'status' => 'Active',
        ]);

        if ($customerRole = Role::where('slug', 'customer')->first()) {
            $user->roles()->syncWithoutDetaching([$customerRole->id]);
        }

        CustomerProfile::create([
            'user_id' => $user->id,
            'membership_tier' => 'Standard',
        ]);

        if (!empty($validated['session_token'])) {
            $this->cartService->mergeGuestCart($validated['session_token'], $user);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
        }

        ActivityLogger::log($request, 'customer.registered', $user, "Customer {$user->email} registered", [], $user);

        $user->load(['profile', 'addresses', 'roles']);

        $payload = [
            'user' => new UserResource($user),
        ];

        if (!$request->hasSession()) {
            $payload['token'] = $user->createToken('customer_token')->plainTextToken;
        }

        return ApiResponse::success($payload, 'Account created successfully.', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = User::where('email', strtolower($validated['email']))->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ]);
        }

        if (!$user->isActive()) {
            return ApiResponse::error(
                'Your account is inactive or suspended. Please contact concierge support.',
                403
            );
        }

        if (!empty($validated['session_token'])) {
            $this->cartService->mergeGuestCart($validated['session_token'], $user);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        if ($request->hasSession()) {
            Auth::guard('web')->login($user, (bool) ($validated['remember'] ?? false));
            $request->session()->regenerate();
        }

        ActivityLogger::log($request, 'customer.login', $user, "User {$user->email} signed in", [], $user);

        $user->load(['profile', 'addresses', 'roles']);

        $payload = [
            'user' => new UserResource($user),
        ];

        if (!$request->hasSession()) {
            $payload['token'] = $user->createToken('customer_token')->plainTextToken;
        }

        return ApiResponse::success($payload, 'Logged in successfully.');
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
            ActivityLogger::log($request, 'customer.logout', $user, "User {$user->email} signed out", [], $user);
        }

        return ApiResponse::success(null, 'Successfully logged out.');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user->isActive()) {
            return ApiResponse::error('Your account is currently inactive or suspended.', 403);
        }

        $user->load(['profile', 'addresses', 'roles']);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'Profile retrieved successfully.');
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $user->update($validated);
        $user->load(['profile', 'addresses', 'roles']);

        ActivityLogger::log($request, 'customer.profile_updated', $user, 'Updated profile details', [], $user);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'Profile updated successfully.');
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'remember_token' => Str::random(60),
        ])->save();

        // Revoke any API tokens other than current
        $currentToken = $user->currentAccessToken();
        $user->tokens()
            ->when($currentToken instanceof PersonalAccessToken, fn ($q) => $q->where('id', '!=', $currentToken->id))
            ->delete();

        ActivityLogger::log($request, 'customer.password_changed', $user, 'Password changed by user', [], $user);

        return ApiResponse::success(null, 'Password updated successfully.');
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $email = strtolower($request->validated()['email']);

        Password::sendResetLink(['email' => $email]);

        return ApiResponse::success(
            null,
            'If an account exists for that email address, password reset instructions have been sent.'
        );
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $status = Password::reset(
            [
                'email' => strtolower($validated['email']),
                'password' => $validated['password'],
                'password_confirmation' => $request->input('password_confirmation', $validated['password']),
                'token' => $validated['token'],
            ],
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();
                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return ApiResponse::error(__($status), 422, [
                'email' => [__($status)],
            ]);
        }

        return ApiResponse::success(null, 'Password has been reset successfully.');
    }

    public function sendVerificationNotification(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return ApiResponse::success(null, 'Email address is already verified.');
        }

        $user->sendEmailVerificationNotification();

        return ApiResponse::success(null, 'Verification link sent.');
    }

    public function verifyEmail(Request $request, int $id, string $hash): JsonResponse
    {
        $user = User::findOrFail($id);

        if (!hash_equals(sha1($user->getEmailForVerification()), (string) $hash)) {
            return ApiResponse::error('Invalid verification link.', 403);
        }

        if (!$user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
            event(new Verified($user));
            ActivityLogger::log($request, 'customer.email_verified', $user, 'Email address verified', [], $user);
        }

        return ApiResponse::success([
            'emailVerified' => true,
        ], 'Email address verified successfully.');
    }
}
