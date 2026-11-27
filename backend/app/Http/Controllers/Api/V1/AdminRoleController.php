<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreRoleRequest;
use App\Http\Requests\Api\V1\UpdateRoleRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\RoleResource;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AdminRoleController extends Controller
{
    public function index(): JsonResponse
    {
        $roles = Role::with(['permissions'])
            ->withCount('users')
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->get();

        return ApiResponse::success([
            'roles' => RoleResource::collection($roles),
        ], 'Roles retrieved successfully.');
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $role = DB::transaction(function () use ($validated) {
            $slug = Str::slug($validated['name']);
            $baseSlug = $slug;
            $counter = 1;
            while (Role::where('slug', $slug)->exists()) {
                $slug = "{$baseSlug}-" . (++$counter);
            }

            $role = Role::create([
                'name' => $validated['name'],
                'slug' => $slug,
                'description' => $validated['description'] ?? null,
                'badge_color' => $validated['badge_color'] ?? $validated['badgeColor'] ?? 'bg-surface-highest text-secondary',
                'is_system' => false,
            ]);

            $permissionIds = $validated['permission_ids'] ?? null;
            if ($permissionIds === null && !empty($validated['permissions'])) {
                $permissionIds = Role::permissionIdsFromMatrix($validated['permissions']);
            }

            if (is_array($permissionIds)) {
                $role->permissions()->sync($permissionIds);
            }

            return $role;
        });

        ActivityLogger::log(
            $request,
            'role.created',
            $role,
            "Created role {$role->name}"
        );

        $role->load('permissions')->loadCount('users');

        return ApiResponse::success([
            'role' => new RoleResource($role),
        ], 'Role created successfully.', 201);
    }

    public function show(int $id): JsonResponse
    {
        $role = Role::with('permissions')->withCount('users')->findOrFail($id);

        return ApiResponse::success([
            'role' => new RoleResource($role),
        ], 'Role retrieved successfully.');
    }

    public function update(UpdateRoleRequest $request, int $id): JsonResponse
    {
        $role = Role::findOrFail($id);
        $validated = $request->validated();

        if ($role->slug === 'super-admin') {
            return ApiResponse::error('Super Admin role permissions cannot be restricted.', 422);
        }

        $previousName = $role->name;

        DB::transaction(function () use ($role, $validated, $previousName) {
            $updates = [
                'description' => $validated['description'] ?? $role->description,
                'badge_color' => $validated['badge_color'] ?? $validated['badgeColor'] ?? $role->badge_color,
            ];

            if (!$role->is_system && !empty($validated['name'])) {
                $updates['name'] = $validated['name'];
            }

            $role->update($updates);

            if ($previousName !== $role->name) {
                User::where('role', $previousName)->update(['role' => $role->name]);
            }

            $permissionIds = $validated['permission_ids'] ?? null;
            if ($permissionIds === null && isset($validated['permissions']) && is_array($validated['permissions'])) {
                $permissionIds = Role::permissionIdsFromMatrix($validated['permissions']);
            }

            if (is_array($permissionIds)) {
                $role->permissions()->sync($permissionIds);
            }
        });

        ActivityLogger::log(
            $request,
            'role.updated',
            $role,
            "Updated role {$role->name}"
        );

        $role->load('permissions')->loadCount('users');

        return ApiResponse::success([
            'role' => new RoleResource($role),
        ], 'Role updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $role = Role::withCount('users')->findOrFail($id);

        if ($role->is_system) {
            return ApiResponse::error("\"{$role->name}\" is an essential system role and cannot be deleted.", 422);
        }

        $assignedByName = User::where('role', $role->name)->count();
        if ($role->users_count > 0 || $assignedByName > 0) {
            return ApiResponse::error(
                "Cannot delete \"{$role->name}\" while users are assigned to it. Reassign those users first.",
                422
            );
        }

        $roleName = $role->name;
        $role->delete();

        ActivityLogger::log(
            $request,
            'role.deleted',
            null,
            "Deleted role {$roleName}"
        );

        return ApiResponse::success(null, 'Role deleted successfully.');
    }

    public function permissions(): JsonResponse
    {
        $permissions = Permission::orderBy('module')->orderBy('slug')->get();

        return ApiResponse::success([
            'permissions' => $permissions->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'module' => $p->module,
                'description' => $p->description,
            ])->values(),
            'grouped' => $permissions->groupBy('module')->map(fn ($items) => $items->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'description' => $p->description,
            ])->values()),
        ], 'Permissions retrieved successfully.');
    }
}
