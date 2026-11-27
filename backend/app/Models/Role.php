<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Role extends Model
{
    use HasFactory;

    public const FRONTEND_MODULES = [
        'overview',
        'products',
        'categories',
        'inventory',
        'orders',
        'returns',
        'shipping',
        'customers',
        'discounts',
        'reviews',
        'analytics',
        'users',
        'settings',
    ];

    protected $fillable = [
        'name',
        'slug',
        'description',
        'badge_color',
        'is_system',
    ];

    protected function casts(): array
    {
        return [
            'is_system' => 'boolean',
        ];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class)->withTimestamps();
    }

    public function toFrontendMatrix(): array
    {
        $slugs = $this->relationLoaded('permissions')
            ? $this->permissions->pluck('slug')->all()
            : $this->permissions()->pluck('slug')->all();

        if ($this->slug === 'super-admin') {
            $full = [];
            foreach (self::FRONTEND_MODULES as $mod) {
                $full[$mod] = ['view' => true, 'create' => true, 'edit' => true, 'delete' => true];
            }
            return $full;
        }

        $matrix = [];
        foreach (self::FRONTEND_MODULES as $mod) {
            $matrix[$mod] = [
                'view' => false,
                'create' => false,
                'edit' => false,
                'delete' => false,
            ];
        }

        foreach ($slugs as $slug) {
            [$module, $action] = array_pad(explode('.', $slug, 2), 2, 'view');
            $targetMod = match ($module) {
                'dashboard' => 'overview',
                'roles', 'permissions' => 'users',
                default => $module,
            };

            if (!isset($matrix[$targetMod])) {
                continue;
            }

            if (in_array($action, ['view', 'history'], true)) {
                $matrix[$targetMod]['view'] = true;
            } elseif ($action === 'create') {
                $matrix[$targetMod]['create'] = true;
            } elseif (in_array($action, ['update', 'adjust', 'receive', 'damage', 'thresholds', 'process', 'approve', 'reject', 'manage'], true)) {
                $matrix[$targetMod]['edit'] = true;
            } elseif (in_array($action, ['delete', 'cancel'], true)) {
                $matrix[$targetMod]['delete'] = true;
            }
        }

        return $matrix;
    }

    /**
     * Convert a frontend module permission matrix into canonical permission IDs.
     */
    public static function permissionIdsFromMatrix(array $matrix): array
    {
        $allPermissions = Permission::all(['id', 'slug', 'module']);
        $selectedIds = [];

        foreach ($allPermissions as $perm) {
            [$module, $action] = array_pad(explode('.', $perm->slug, 2), 2, 'view');
            $sourceMod = match ($module) {
                'dashboard' => 'overview',
                'roles', 'permissions' => 'users',
                default => $module,
            };

            $modMatrix = $matrix[$sourceMod] ?? null;
            if (!is_array($modMatrix)) {
                continue;
            }

            $enabled = match ($action) {
                'view', 'history' => !empty($modMatrix['view']),
                'create' => !empty($modMatrix['create']),
                'update', 'adjust', 'receive', 'damage', 'thresholds', 'process', 'approve', 'reject', 'manage' => !empty($modMatrix['edit']),
                'delete', 'cancel' => !empty($modMatrix['delete']),
                default => false,
            };

            if ($enabled) {
                $selectedIds[] = $perm->id;
            }
        }

        return array_values(array_unique($selectedIds));
    }
}
