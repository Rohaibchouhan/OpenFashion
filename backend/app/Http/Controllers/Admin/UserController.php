<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserController extends Controller
{
    /**
     * List admin and staff users.
     */
    public function index(): JsonResponse
    {
        $users = User::where('role', '!=', 'Customer')
            ->orderBy('created_at', 'desc')
            ->get();

        $stats = [
            'totalUsers' => $users->count(),
            'activeUsers' => $users->where('status', 'Active')->count(),
            'inactiveUsers' => $users->where('status', 'Inactive')->count(),
            'pendingInvitations' => 0,
            'administrators' => $users->whereIn('role', ['Super Admin', 'Store Admin'])->count(),
            'staffMembers' => $users->whereNotIn('role', ['Super Admin', 'Store Admin'])->count(),
        ];

        $data = $users->map(fn($u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'status' => $u->status,
            'avatar' => $u->avatar,
            'assignedPermissions' => $u->assigned_permissions ?? [],
            'lastActive' => 'Active now',
            'dateAdded' => $u->created_at->format('M d, Y'),
        ]);

        return response()->json([
            'success' => true,
            'stats' => $stats,
            'users' => $data,
        ]);
    }

    /**
     * Create new staff user.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users',
            'password' => 'required|string|min:8',
            'role' => 'required|string|in:Super Admin,Store Admin,Manager,Order Manager,Product Manager,Customer Support',
            'phone' => 'nullable|string|max:30',
            'status' => 'required|string|in:Active,Inactive',
            'assigned_permissions' => 'nullable|array',
        ]);

        $actor = $request->user();
        if ($validated['role'] === 'Super Admin' && !$actor->isSuperAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Only a Super Admin can create another Super Admin.',
            ], 403);
        }

        $user = DB::transaction(function () use ($validated) {
            $created = User::create([
                'name' => $validated['name'],
                'email' => strtolower($validated['email']),
                'password' => Hash::make($validated['password']),
                'role' => $validated['role'],
                'phone' => $validated['phone'] ?? null,
                'status' => $validated['status'],
                'assigned_permissions' => $validated['assigned_permissions'] ?? null,
            ]);

            if ($role = Role::where('name', $validated['role'])->first()) {
                $created->roles()->sync([$role->id]);
            }

            return $created;
        });

        return response()->json([
            'success' => true,
            'message' => 'Staff user created successfully.',
            'user' => $user->only(['id', 'name', 'email', 'phone', 'role', 'status', 'avatar']),
        ], 201);
    }

    /**
     * Update staff user.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $actor = $request->user();

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'role' => 'sometimes|required|string|in:Super Admin,Store Admin,Manager,Order Manager,Product Manager,Customer Support',
            'phone' => 'nullable|string|max:30',
            'status' => 'sometimes|required|string|in:Active,Inactive',
            'assigned_permissions' => 'nullable|array',
        ]);

        if ((int) $user->id === (int) $actor->id) {
            if ((isset($validated['role']) && $validated['role'] !== $user->role) ||
                (isset($validated['status']) && $validated['status'] !== $user->status) ||
                array_key_exists('assigned_permissions', $validated)) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot modify your own role, status, or permissions.',
                ], 422);
            }
        }

        $targetIsSuper = $user->isSuperAdmin();
        $newRole = $validated['role'] ?? $user->role;
        $newStatus = $validated['status'] ?? $user->status;

        if (($targetIsSuper || $newRole === 'Super Admin') && !$actor->isSuperAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Only a Super Admin can modify or grant Super Admin privileges.',
            ], 403);
        }

        if ($targetIsSuper && ($newRole !== 'Super Admin' || $newStatus !== 'Active')) {
            $activeSuperCount = User::where('role', 'Super Admin')->where('status', 'Active')->count();
            if ($activeSuperCount <= 1) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot demote or deactivate the last active Super Admin.',
                ], 422);
            }
        }

        DB::transaction(function () use ($user, $validated, $newRole, $newStatus) {
            $user->update($validated);
            if (isset($validated['role']) && ($role = Role::where('name', $newRole)->first())) {
                $user->roles()->sync([$role->id]);
            }
            if ($newStatus !== 'Active') {
                $user->tokens()->delete();
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Staff user updated successfully.',
            'user' => $user->fresh()->only(['id', 'name', 'email', 'phone', 'role', 'status', 'avatar']),
        ]);
    }

    /**
     * Toggle active/inactive status.
     */
    public function toggleStatus(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $actor = $request->user();

        if ((int) $user->id === (int) $actor->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot deactivate your own account.',
            ], 422);
        }

        if ($user->isSuperAdmin() && !$actor->isSuperAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Only a Super Admin can change the status of a Super Admin.',
            ], 403);
        }

        $newStatus = $user->status === 'Active' ? 'Inactive' : 'Active';

        if ($user->isSuperAdmin() && $newStatus !== 'Active') {
            $activeSuperCount = User::where('role', 'Super Admin')->where('status', 'Active')->count();
            if ($activeSuperCount <= 1) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot deactivate the last active Super Admin.',
                ], 422);
            }
        }

        $user->update(['status' => $newStatus]);
        if ($newStatus !== 'Active') {
            $user->tokens()->delete();
        }

        return response()->json([
            'success' => true,
            'message' => "User status updated to {$newStatus}.",
            'status' => $newStatus,
        ]);
    }

    /**
     * Delete staff user.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $actor = $request->user();

        if ((int) $user->id === (int) $actor->id) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot delete your own account.',
            ], 422);
        }

        if ($user->isSuperAdmin()) {
            if (!$actor->isSuperAdmin()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Only a Super Admin can delete a Super Admin account.',
                ], 403);
            }
            $activeSuperCount = User::where('role', 'Super Admin')->where('status', 'Active')->count();
            if ($activeSuperCount <= 1) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete the last active Super Admin.',
                ], 422);
            }
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'success' => true,
            'message' => 'Staff user deleted successfully.',
        ]);
    }

    /**
     * List all customer accounts.
     */
    public function customers(): JsonResponse
    {
        $registered = User::where('role', 'Customer')
            ->with(['profile', 'addresses', 'orders'])
            ->get();

        $orderCustomers = Order::select('customer_name', 'customer_email', 'shipping_address', 'created_at', 'total_amount')
            ->orderBy('created_at', 'desc')
            ->get()
            ->groupBy('customer_email');

        $customersList = [];
        $seenEmails = [];

        foreach ($registered as $u) {
            $seenEmails[] = strtolower($u->email);
            $ordersCount = $u->orders->count();
            $lifetimeSpend = $u->orders->sum('total_amount');
            $lastOrder = $u->orders->sortByDesc('created_at')->first();

            $customersList[] = [
                'id' => 'CUST-' . str_pad($u->id, 3, '0', STR_PAD_LEFT),
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone ?? '—',
                'tier' => $u->profile->tier ?? 'Regular',
                'tierLabel' => ($u->profile->tier ?? 'Regular') . ' Client',
                'initials' => strtoupper(substr($u->name, 0, 1) . (strpos($u->name, ' ') ? substr(explode(' ', $u->name)[1], 0, 1) : '')),
                'lifetimeSpend' => '$' . number_format($lifetimeSpend, 2),
                'lifetimeSpendRaw' => (float) $lifetimeSpend,
                'ordersCount' => $ordersCount,
                'lastOrderDate' => $lastOrder ? $lastOrder->created_at->format('Y-m-d') : '—',
                'registeredDate' => $u->created_at->format('Y-m-d'),
                'shippingAddress' => $u->addresses->first() ? [
                    'street' => $u->addresses->first()->address_line1,
                    'city' => $u->addresses->first()->city,
                    'state' => $u->addresses->first()->state,
                    'postcode' => $u->addresses->first()->postal_code,
                    'country' => $u->addresses->first()->country,
                ] : null,
                'recentOrders' => $u->orders->pluck('order_number')->take(3)->values()->all(),
            ];
        }

        foreach ($orderCustomers as $email => $orders) {
            if (in_array(strtolower($email), $seenEmails)) continue;
            $seenEmails[] = strtolower($email);
            $firstOrder = $orders->first();
            $lifetimeSpend = $orders->sum('total_amount');

            $customersList[] = [
                'id' => 'CUST-G' . substr(md5($email), 0, 4),
                'name' => $firstOrder->customer_name,
                'email' => $email,
                'phone' => '—',
                'tier' => $lifetimeSpend > 2000 ? 'VIP' : 'Regular',
                'tierLabel' => ($lifetimeSpend > 2000 ? 'VIP' : 'Regular') . ' Client',
                'initials' => strtoupper(substr($firstOrder->customer_name, 0, 1) . (strpos($firstOrder->customer_name, ' ') ? substr(explode(' ', $firstOrder->customer_name)[1], 0, 1) : '')),
                'lifetimeSpend' => '$' . number_format($lifetimeSpend, 2),
                'lifetimeSpendRaw' => (float) $lifetimeSpend,
                'ordersCount' => $orders->count(),
                'lastOrderDate' => $firstOrder->created_at ? $firstOrder->created_at->format('Y-m-d') : '2026-11-16',
                'registeredDate' => '2026-11-16',
                'shippingAddress' => $firstOrder->shipping_address ?? null,
                'recentOrders' => $orders->pluck('order_number')->filter()->take(3)->values()->all(),
            ];
        }

        return response()->json([
            'success' => true,
            'customers' => $customersList,
        ]);
    }
}
