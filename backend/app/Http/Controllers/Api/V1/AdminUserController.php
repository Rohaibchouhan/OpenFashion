<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AssignUserPermissionsRequest;
use App\Http\Requests\Api\V1\AssignUserRolesRequest;
use App\Http\Requests\Api\V1\StoreAdminUserRequest;
use App\Http\Requests\Api\V1\UpdateAdminUserRequest;
use App\Http\Requests\Api\V1\UpdateUserStatusRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->with(['roles.permissions'])
            ->where('role', '!=', 'Customer');

        if ($request->boolean('include_deleted')) {
            $query->withTrashed();
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('id', 'like', "%{$search}%");
            });
        }

        $roleFilter = (string) $request->query('role', '');
        if ($roleFilter !== '' && strtoupper($roleFilter) !== 'ALL') {
            $query->where('role', $roleFilter);
        }

        $statusFilter = (string) $request->query('status', '');
        if ($statusFilter !== '' && strtoupper($statusFilter) !== 'ALL') {
            $query->where('status', ucfirst(strtolower($statusFilter)));
        }

        $sort = (string) $request->query('sort', 'newest');
        match ($sort) {
            'oldest' => $query->orderBy('created_at', 'asc'),
            'name-asc', 'name_asc' => $query->orderBy('name', 'asc'),
            'name-desc', 'name_desc' => $query->orderBy('name', 'desc'),
            'role' => $query->orderBy('role', 'asc')->orderBy('name', 'asc'),
            default => $query->orderBy('created_at', 'desc'),
        };

        $perPage = min(100, max(1, (int) $request->query('per_page', 15)));
        $paginator = $query->paginate($perPage);

        $allAdminStatsBase = User::where('role', '!=', 'Customer');
        $stats = [
            'totalUsers' => (clone $allAdminStatsBase)->count(),
            'activeUsers' => (clone $allAdminStatsBase)->where('status', 'Active')->count(),
            'inactiveUsers' => (clone $allAdminStatsBase)->where('status', 'Inactive')->count(),
            'suspendedUsers' => (clone $allAdminStatsBase)->where('status', 'Suspended')->count(),
            'administrators' => (clone $allAdminStatsBase)->whereIn('role', ['Super Admin', 'Admin', 'Store Admin'])->count(),
            'staffMembers' => (clone $allAdminStatsBase)->whereNotIn('role', ['Super Admin', 'Admin', 'Store Admin'])->count(),
        ];

        return ApiResponse::success([
            'users' => UserResource::collection($paginator->items()),
            'stats' => $stats,
        ], 'Users retrieved successfully.', 200, [
            'currentPage' => $paginator->currentPage(),
            'lastPage' => $paginator->lastPage(),
            'perPage' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(StoreAdminUserRequest $request): JsonResponse
    {
        $actor = $request->user();
        $validated = $request->validated();

        if ($validated['role'] === 'Super Admin' && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can create another Super Admin account.', 403);
        }

        $user = DB::transaction(function () use ($validated) {
            $permissions = $validated['permissions'] ?? $validated['assigned_permissions'] ?? null;

            $user = User::create([
                'name' => $validated['name'],
                'email' => strtolower($validated['email']),
                'password' => Hash::make($validated['password']),
                'phone' => $validated['phone'] ?? null,
                'avatar' => $validated['avatar'] ?? null,
                'role' => $validated['role'],
                'status' => $validated['status'] ?? 'Active',
                'assigned_permissions' => $permissions,
            ]);

            if ($role = Role::where('name', $validated['role'])->first()) {
                $user->roles()->sync([$role->id]);
            }

            return $user;
        });

        ActivityLogger::log(
            $request,
            'user.created',
            $user,
            "Created admin user {$user->email} with role {$user->role}",
            ['role' => $user->role, 'status' => $user->status]
        );

        $user->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'User created successfully.', 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = User::withTrashed()
            ->with(['roles.permissions', 'activityLogs', 'profile', 'addresses'])
            ->findOrFail($id);

        return ApiResponse::success([
            'user' => new UserResource($user),
        ], 'User retrieved successfully.');
    }

    public function update(UpdateAdminUserRequest $request, int $id): JsonResponse
    {
        $actor = $request->user();
        $target = User::findOrFail($id);
        $validated = $request->validated();

        $isSelf = $actor->id === $target->id;
        $requestedRole = $validated['role'] ?? null;
        $requestedStatus = $validated['status'] ?? null;
        $requestedPermissions = $validated['permissions'] ?? $validated['assigned_permissions'] ?? null;

        if ($isSelf) {
            if ($requestedRole !== null && $requestedRole !== $target->role) {
                return ApiResponse::error('You cannot modify your own role.', 403);
            }
            if ($requestedStatus !== null && $requestedStatus !== $target->status) {
                return ApiResponse::error('You cannot deactivate or suspend your own account.', 422);
            }
            if ($requestedPermissions !== null) {
                return ApiResponse::error('You cannot modify your own sensitive permissions.', 403);
            }
        }

        if ($target->isSuperAdmin() && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can modify a Super Admin account.', 403);
        }

        if ($requestedRole === 'Super Admin' && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can grant the Super Admin role.', 403);
        }

        if (
            $target->isSuperAdmin() &&
            (($requestedRole !== null && $requestedRole !== 'Super Admin') ||
             ($requestedStatus !== null && $requestedStatus !== 'Active')) &&
            $this->isLastActiveSuperAdmin($target)
        ) {
            return ApiResponse::error('Cannot demote or deactivate the last active Super Admin.', 422);
        }

        DB::transaction(function () use ($target, $validated, $requestedPermissions) {
            $updateData = collect($validated)->only(['name', 'email', 'phone', 'avatar', 'role', 'status'])->all();
            if (isset($updateData['email'])) {
                $updateData['email'] = strtolower($updateData['email']);
            }
            if ($requestedPermissions !== null) {
                $updateData['assigned_permissions'] = $requestedPermissions;
            }

            $target->update($updateData);

            if (isset($validated['role'])) {
                if ($role = Role::where('name', $validated['role'])->first()) {
                    $target->roles()->sync([$role->id]);
                }
            }
        });

        ActivityLogger::log(
            $request,
            'user.updated',
            $target,
            "Updated user {$target->email} (Role: {$target->role}, Status: {$target->status})",
            ['role' => $target->role, 'status' => $target->status]
        );

        $target->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($target),
        ], 'User updated successfully.');
    }

    public function updateStatus(UpdateUserStatusRequest $request, int $id): JsonResponse
    {
        $actor = $request->user();
        $target = User::findOrFail($id);
        $newStatus = $request->validated()['status'];

        if ($actor->id === $target->id && $newStatus !== 'Active') {
            return ApiResponse::error('You cannot deactivate or suspend your own account.', 422);
        }

        if ($target->isSuperAdmin() && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can change the status of a Super Admin.', 403);
        }

        if ($target->isSuperAdmin() && $newStatus !== 'Active' && $this->isLastActiveSuperAdmin($target)) {
            return ApiResponse::error('Cannot deactivate or suspend the last active Super Admin.', 422);
        }

        $target->update(['status' => $newStatus]);

        if ($newStatus !== 'Active') {
            $target->tokens()->delete();
        }

        ActivityLogger::log(
            $request,
            'user.status_updated',
            $target,
            "Account status changed to {$newStatus}",
            ['status' => $newStatus]
        );

        $target->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($target),
            'status' => $newStatus,
        ], "User status updated to {$newStatus}.");
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        $target = User::withTrashed()->findOrFail($id);
        $target->restore();

        ActivityLogger::log(
            $request,
            'user.restored',
            $target,
            "Restored user account {$target->email}"
        );

        $target->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($target),
        ], 'User account restored successfully.');
    }

    public function assignRoles(AssignUserRolesRequest $request, int $id): JsonResponse
    {
        $actor = $request->user();
        $target = User::findOrFail($id);
        $roleIds = $request->validated()['role_ids'];

        if ($actor->id === $target->id) {
            return ApiResponse::error('You cannot modify your own roles.', 403);
        }

        $roles = Role::whereIn('id', $roleIds)->get();
        $assigningSuperAdmin = $roles->contains('slug', 'super-admin');

        if (($target->isSuperAdmin() || $assigningSuperAdmin) && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can assign or remove the Super Admin role.', 403);
        }

        if ($target->isSuperAdmin() && !$assigningSuperAdmin && $this->isLastActiveSuperAdmin($target)) {
            return ApiResponse::error('Cannot remove the Super Admin role from the last active Super Admin.', 422);
        }

        DB::transaction(function () use ($target, $roles) {
            $target->roles()->sync($roles->pluck('id')->all());
            $primaryRole = $roles->first();
            if ($primaryRole) {
                $target->update([
                    'role' => $primaryRole->name,
                    'assigned_permissions' => null,
                ]);
            }
        });

        ActivityLogger::log(
            $request,
            'user.roles_updated',
            $target,
            "Assigned roles: " . $roles->pluck('name')->implode(', '),
            ['role_ids' => $roles->pluck('id')->all()]
        );

        $target->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($target),
        ], 'User roles updated successfully.');
    }

    public function assignPermissions(AssignUserPermissionsRequest $request, int $id): JsonResponse
    {
        $actor = $request->user();
        $target = User::findOrFail($id);

        if ($actor->id === $target->id) {
            return ApiResponse::error('You cannot modify your own sensitive permissions.', 403);
        }

        if ($target->isSuperAdmin()) {
            return ApiResponse::error('Super Admin permissions cannot be restricted.', 422);
        }

        $validated = $request->validated();
        $target->update([
            'assigned_permissions' => $validated['permissions'] ?? null,
        ]);

        ActivityLogger::log(
            $request,
            'user.permissions_updated',
            $target,
            "Updated custom permissions for {$target->email}"
        );

        $target->load(['roles.permissions', 'activityLogs']);

        return ApiResponse::success([
            'user' => new UserResource($target),
        ], 'User permissions updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $actor = $request->user();
        $target = User::findOrFail($id);

        if ($actor->id === $target->id) {
            return ApiResponse::error('You cannot delete your own account.', 422);
        }

        if ($target->isSuperAdmin() && !$actor->isSuperAdmin()) {
            return ApiResponse::error('Only a Super Admin can delete a Super Admin account.', 403);
        }

        if ($target->isSuperAdmin() && $this->isLastActiveSuperAdmin($target)) {
            return ApiResponse::error('Cannot delete the last active Super Admin.', 422);
        }

        $target->tokens()->delete();
        $target->delete();

        ActivityLogger::log(
            $request,
            'user.deleted',
            $target,
            "Soft-deleted user account {$target->email}"
        );

        return ApiResponse::success(null, 'User deleted successfully.');
    }

    private function isLastActiveSuperAdmin(User $user): bool
    {
        $activeSuperAdmins = User::where('status', 'Active')
            ->where(function ($q) {
                $q->where('role', 'Super Admin')
                    ->orWhereHas('roles', fn ($rq) => $rq->where('slug', 'super-admin'));
            })
            ->where('id', '!=', $user->id)
            ->count();

        return $activeSuperAdmins === 0;
    }
}
