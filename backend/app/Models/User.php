<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public const ADMIN_ROLES = [
        'Super Admin',
        'Admin',
        'Store Admin',
        'Manager',
        'Store Manager',
        'Product Manager',
        'Order Manager',
        'Inventory Manager',
        'Customer Support',
        'Marketing Manager',
        'Staff',
    ];

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'role',
        'status',
        'avatar',
        'assigned_permissions',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'assigned_permissions' => 'array',
        ];
    }

    public function profile(): HasOne
    {
        return $this->hasOne(CustomerProfile::class);
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class);
    }

    public function wishlist(): HasOne
    {
        return $this->hasOne(Wishlist::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class)->withTimestamps();
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class, 'actor_id')->orderByDesc('created_at');
    }

    public function isSuperAdmin(): bool
    {
        if ($this->role === 'Super Admin') {
            return true;
        }

        return $this->roles()->where('slug', 'super-admin')->exists();
    }

    public function isAdmin(): bool
    {
        if (in_array($this->role, self::ADMIN_ROLES, true)) {
            return true;
        }

        return $this->roles()->where('slug', '!=', 'customer')->exists();
    }

    public function isActive(): bool
    {
        return $this->status === 'Active';
    }

    /**
     * Check a permission either by slug ('users.view') or legacy (module, action).
     */
    public function hasPermission(string $permissionOrModule, ?string $action = null): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        // Legacy 2-arg call: hasPermission('orders', 'view')
        if ($action !== null) {
            $slug = $this->mapModuleActionToSlug($permissionOrModule, $action);
            return $this->hasPermission($slug);
        }

        // 1. If user has explicit custom module permissions override, evaluate it
        if (!empty($this->assigned_permissions) && is_array($this->assigned_permissions)) {
            [$module, $act] = array_pad(explode('.', $permissionOrModule, 2), 2, 'view');
            $matrixModule = $module === 'dashboard' ? 'overview' : $module;
            $matrixAction = $this->mapActionToMatrixKey($act);

            if (isset($this->assigned_permissions[$matrixModule][$matrixAction])) {
                return (bool) $this->assigned_permissions[$matrixModule][$matrixAction];
            }

            // Explicitly overridden matrix without that module enabled -> deny
            return false;
        }

        // 2. Otherwise check assigned RBAC roles via permission_role pivot
        $hasPivotPermission = $this->roles()
            ->whereHas('permissions', fn ($q) => $q->where('slug', $permissionOrModule))
            ->exists();

        if ($hasPivotPermission) {
            return true;
        }

        // 3. Fallback: match by user.role string against roles table if pivot not yet attached
        if (!empty($this->role) && $this->role !== 'Customer') {
            return Role::where('name', $this->role)
                ->whereHas('permissions', fn ($q) => $q->where('slug', $permissionOrModule))
                ->exists();
        }

        return false;
    }

    public function resolvePermissionSlugs(): array
    {
        if ($this->isSuperAdmin()) {
            return Permission::orderBy('slug')->pluck('slug')->all();
        }

        if (!empty($this->assigned_permissions) && is_array($this->assigned_permissions)) {
            $allSlugs = Permission::pluck('slug')->all();
            return array_values(array_filter($allSlugs, fn (string $slug) => $this->hasPermission($slug)));
        }

        $slugs = $this->roles()
            ->with('permissions:id,slug')
            ->get()
            ->flatMap(fn (Role $r) => $r->permissions->pluck('slug'))
            ->unique()
            ->values()
            ->all();

        if (empty($slugs) && !empty($this->role) && $this->role !== 'Customer') {
            $role = Role::where('name', $this->role)->with('permissions:id,slug')->first();
            if ($role) {
                return $role->permissions->pluck('slug')->unique()->values()->all();
            }
        }

        return $slugs;
    }

    public function resolveModulePermissions(): array
    {
        if (!empty($this->assigned_permissions) && is_array($this->assigned_permissions)) {
            return $this->assigned_permissions;
        }

        $role = $this->roles()->with('permissions')->first()
            ?? Role::where('name', $this->role)->with('permissions')->first();

        return $role ? $role->toFrontendMatrix() : [];
    }

    private function mapModuleActionToSlug(string $module, string $action): string
    {
        $normalizedAction = match ($action) {
            'edit' => 'update',
            default => $action,
        };

        return "{$module}.{$normalizedAction}";
    }

    private function mapActionToMatrixKey(string $action): string
    {
        return match ($action) {
            'update', 'adjust', 'process', 'approve', 'reject', 'manage' => 'edit',
            'cancel' => 'delete',
            default => $action,
        };
    }
}
