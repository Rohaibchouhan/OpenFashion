<?php

namespace App\Http\Controllers;

use App\Models\CustomerAddress;
use App\Models\CustomerProfile;
use App\Models\User;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(protected CartService $cartService) {}

    /**
     * Register a new customer account.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8',
            'phone' => 'nullable|string|max:30',
            'session_token' => 'nullable|string',
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => 'Customer',
            'status' => 'Active',
        ]);

        CustomerProfile::create([
            'user_id' => $user->id,
            'membership_tier' => 'Standard',
        ]);

        // Merge guest cart if session_token provided
        if (!empty($validated['session_token'])) {
            $this->cartService->mergeGuestCart($validated['session_token'], $user);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Account created successfully.',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'avatar' => $user->avatar,
            ],
        ], 201);
    }

    /**
     * Login user and issue API bearer token.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
            'session_token' => 'nullable|string',
        ]);

        $user = User::where('email', strtolower($validated['email']))->first();

        if (!$user || !Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ]);
        }

        if ($user->status !== 'Active') {
            return response()->json([
                'success' => false,
                'message' => 'Your account is suspended or inactive. Please contact concierge support.',
            ], 403);
        }

        // Merge guest cart if session_token provided
        if (!empty($validated['session_token'])) {
            $this->cartService->mergeGuestCart($validated['session_token'], $user);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Logged in successfully.',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'avatar' => $user->avatar,
                'assigned_permissions' => $user->assigned_permissions,
                'isAdmin' => $user->isAdmin(),
            ],
        ]);
    }

    /**
     * Logout and revoke tokens.
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Successfully logged out.',
        ]);
    }

    /**
     * Get authenticated user profile with addresses and metrics.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['profile', 'addresses']);

        return response()->json([
            'success' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'avatar' => $user->avatar,
                'status' => $user->status,
                'isAdmin' => $user->isAdmin(),
                'assigned_permissions' => $user->assigned_permissions,
                'membership' => $user->profile?->membership_tier ?? 'VELORA Circle — Member',
                'totalSpent' => (float) ($user->profile?->total_spent ?? 0),
                'ordersCount' => (int) ($user->profile?->orders_count ?? 0),
                'joinDate' => $user->created_at->format('F Y'),
                'addresses' => $user->addresses->map(fn($addr) => [
                    'id' => $addr->id,
                    'isDefault' => (bool) $addr->is_default,
                    'title' => $addr->title,
                    'fullName' => $addr->full_name,
                    'street' => $addr->street,
                    'city' => $addr->city,
                    'state' => $addr->state,
                    'postalCode' => $addr->postal_code,
                    'country' => $addr->country,
                    'phone' => $addr->phone,
                ]),
            ],
        ]);
    }

    /**
     * Update customer profile details.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'phone' => 'nullable|string|max:30',
            'avatar' => 'nullable|string|url',
        ]);

        $user->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Profile updated successfully.',
            'user' => $user,
        ]);
    }

    /**
     * Add new customer address.
     */
    public function addAddress(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'title' => 'required|string|max:100',
            'full_name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:30',
            'street' => 'required|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'nullable|string|max:100',
            'postal_code' => 'required|string|max:20',
            'country' => 'required|string|max:100',
            'is_default' => 'boolean',
        ]);

        if (!empty($validated['is_default'])) {
            $user->addresses()->update(['is_default' => false]);
        }

        $address = $user->addresses()->create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Address saved successfully.',
            'address' => $address,
        ], 201);
    }

    /**
     * Set default address.
     */
    public function setDefaultAddress(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $address = DB::transaction(function () use ($user, $id) {
            $target = $user->addresses()->findOrFail($id);
            $user->addresses()->update(['is_default' => false]);
            $target->update(['is_default' => true]);
            return $target->fresh();
        });

        return response()->json([
            'success' => true,
            'message' => 'Default address updated.',
            'address' => $address,
        ]);
    }

    /**
     * Delete an address.
     */
    public function deleteAddress(Request $request, int $id): JsonResponse
    {
        $request->user()->addresses()->findOrFail($id)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Address deleted successfully.',
        ]);
    }
}
