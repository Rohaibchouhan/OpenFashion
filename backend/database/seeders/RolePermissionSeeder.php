<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            [
                'slug' => 'super-admin',
                'name' => 'Super Admin',
                'description' => 'Full dashboard access across all store modules, users, roles, and settings.',
                'badge_color' => 'bg-primary text-white',
                'is_system' => true,
            ],
            [
                'slug' => 'admin',
                'name' => 'Admin',
                'description' => 'Senior administrator with explicit store, catalog, order, and customer permissions.',
                'badge_color' => 'bg-gold-light text-gold border border-gold-border',
                'is_system' => true,
            ],
            [
                'slug' => 'store-admin',
                'name' => 'Store Admin',
                'description' => 'Manage products, orders, inventory, customers, discounts, and view analytics.',
                'badge_color' => 'bg-gold-light text-gold border border-gold-border',
                'is_system' => true,
            ],
            [
                'slug' => 'manager',
                'name' => 'Manager',
                'description' => 'Oversee daily store operations, orders, catalog, returns, and reports.',
                'badge_color' => 'bg-purple-50 text-purple-700 border border-purple-200',
                'is_system' => true,
            ],
            [
                'slug' => 'store-manager',
                'name' => 'Store Manager',
                'description' => 'Oversee daily store operations, orders, catalog, returns, and reports.',
                'badge_color' => 'bg-purple-50 text-purple-700 border border-purple-200',
                'is_system' => true,
            ],
            [
                'slug' => 'product-manager',
                'name' => 'Product Manager',
                'description' => 'Manage catalog products, categories, pricing, images, and stock levels.',
                'badge_color' => 'bg-emerald-50 text-emerald-800 border border-emerald-200',
                'is_system' => true,
            ],
            [
                'slug' => 'order-manager',
                'name' => 'Order Manager',
                'description' => 'Manage customer orders, fulfillment statuses, shipping, and returns.',
                'badge_color' => 'bg-blue-50 text-blue-700 border border-blue-200',
                'is_system' => true,
            ],
            [
                'slug' => 'inventory-manager',
                'name' => 'Inventory Manager',
                'description' => 'Monitor warehouse stock, reorder points, and stock adjustments.',
                'badge_color' => 'bg-amber-50 text-amber-800 border border-amber-200',
                'is_system' => true,
            ],
            [
                'slug' => 'customer-support',
                'name' => 'Customer Support',
                'description' => 'Assist customers, inspect orders, moderate reviews, and process returns.',
                'badge_color' => 'bg-surface-highest text-secondary',
                'is_system' => true,
            ],
            [
                'slug' => 'marketing-manager',
                'name' => 'Marketing Manager',
                'description' => 'Manage discount codes, promotional campaigns, reviews, and analytics.',
                'badge_color' => 'bg-pink-50 text-pink-700 border border-pink-200',
                'is_system' => false,
            ],
            [
                'slug' => 'staff',
                'name' => 'Staff',
                'description' => 'Operational staff with view-level access to assigned modules.',
                'badge_color' => 'bg-surface-highest text-secondary',
                'is_system' => true,
            ],
            [
                'slug' => 'customer',
                'name' => 'Customer',
                'description' => 'Registered storefront shopper.',
                'badge_color' => 'bg-surface-highest text-secondary',
                'is_system' => true,
            ],
        ];

        $roleModels = [];
        foreach ($roles as $role) {
            $roleModels[$role['slug']] = Role::updateOrCreate(
                ['slug' => $role['slug']],
                [
                    'name' => $role['name'],
                    'description' => $role['description'],
                    'badge_color' => $role['badge_color'],
                    'is_system' => $role['is_system'],
                ]
            );
        }

        $modules = [
            'dashboard' => ['view'],
            'analytics' => ['view'],
            'products' => ['view', 'create', 'update', 'delete'],
            'categories' => ['view', 'create', 'update', 'delete'],
            'inventory' => ['view', 'adjust', 'receive', 'damage', 'history', 'thresholds'],
            'orders' => ['view', 'update', 'cancel'],
            'customers' => ['view', 'create', 'update', 'delete'],
            'discounts' => ['view', 'create', 'update', 'delete'],
            'reviews' => ['view', 'approve', 'reject', 'moderate', 'delete'],
            'returns' => ['view', 'manage', 'approve', 'inspect', 'process'],
            'exchanges' => ['view', 'manage'],
            'support' => ['view', 'manage', 'reply'],
            'shipping' => ['view', 'create', 'update', 'dispatch', 'cancel', 'methods', 'labels', 'tracking'],
            'users' => ['view', 'create', 'update', 'delete'],
            'roles' => ['view', 'manage'],
            'permissions' => ['manage'],
            'settings' => ['view', 'update'],
            'activity_logs' => ['view'],
        ];

        $permissionIdsBySlug = [];
        foreach ($modules as $module => $actions) {
            foreach ($actions as $action) {
                $slug = "{$module}.{$action}";
                $permission = Permission::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'name' => ucfirst($action) . ' ' . ucfirst($module),
                        'module' => $module,
                        'description' => "Allows {$action} access on {$module}",
                    ]
                );
                $permissionIdsBySlug[$slug] = $permission->id;
            }
        }

        $ids = fn (array $slugs): array => array_values(array_intersect_key($permissionIdsBySlug, array_flip($slugs)));
        $allPermissionIds = array_values($permissionIdsBySlug);

        $roleModels['super-admin']->permissions()->sync($allPermissionIds);

        $adminSlugs = array_diff(array_keys($permissionIdsBySlug), ['roles.manage', 'permissions.manage']);
        $roleModels['admin']->permissions()->sync($ids($adminSlugs));
        $roleModels['store-admin']->permissions()->sync($ids($adminSlugs));

        $managerSlugs = [
            'dashboard.view', 'analytics.view',
            'products.view', 'products.create', 'products.update',
            'categories.view', 'categories.create', 'categories.update',
            'inventory.view', 'inventory.adjust', 'inventory.receive', 'inventory.damage', 'inventory.history', 'inventory.thresholds',
            'orders.view', 'orders.update',
            'customers.view', 'customers.create', 'customers.update',
            'discounts.view',
            'reviews.view', 'reviews.approve', 'reviews.reject', 'reviews.moderate',
            'returns.view', 'returns.manage', 'returns.approve', 'returns.inspect', 'returns.process',
            'exchanges.view', 'exchanges.manage',
            'support.view', 'support.manage', 'support.reply',
            'shipping.view', 'shipping.create', 'shipping.update', 'shipping.dispatch', 'shipping.cancel', 'shipping.methods', 'shipping.labels', 'shipping.tracking',
        ];
        $roleModels['manager']->permissions()->sync($ids($managerSlugs));
        $roleModels['store-manager']->permissions()->sync($ids($managerSlugs));

        $roleModels['product-manager']->permissions()->sync($ids([
            'dashboard.view',
            'products.view', 'products.create', 'products.update', 'products.delete',
            'categories.view', 'categories.create', 'categories.update',
            'inventory.view', 'inventory.adjust', 'inventory.history', 'inventory.thresholds',
            'reviews.view', 'reviews.approve', 'reviews.reject', 'reviews.moderate',
        ]));

        $roleModels['order-manager']->permissions()->sync($ids([
            'dashboard.view',
            'orders.view', 'orders.update', 'orders.cancel',
            'shipping.view', 'shipping.create', 'shipping.update', 'shipping.dispatch', 'shipping.cancel', 'shipping.labels', 'shipping.tracking',
            'returns.view', 'returns.manage', 'returns.approve', 'returns.inspect', 'returns.process',
            'exchanges.view', 'exchanges.manage',
            'customers.view',
            'inventory.view',
        ]));

        $roleModels['inventory-manager']->permissions()->sync($ids([
            'dashboard.view',
            'inventory.view', 'inventory.adjust', 'inventory.receive', 'inventory.damage', 'inventory.history', 'inventory.thresholds',
            'products.view', 'products.update',
            'orders.view',
        ]));

        $roleModels['customer-support']->permissions()->sync($ids([
            'dashboard.view',
            'customers.view', 'customers.update',
            'orders.view',
            'returns.view', 'returns.manage', 'returns.process',
            'exchanges.view', 'exchanges.manage',
            'reviews.view', 'reviews.approve', 'reviews.reject', 'reviews.moderate',
            'support.view', 'support.manage', 'support.reply',
        ]));

        $roleModels['marketing-manager']->permissions()->sync($ids([
            'dashboard.view', 'analytics.view',
            'discounts.view', 'discounts.create', 'discounts.update', 'discounts.delete',
            'reviews.view', 'reviews.approve', 'reviews.reject',
            'products.view',
        ]));

        $roleModels['staff']->permissions()->sync($ids([
            'dashboard.view',
            'products.view',
            'orders.view',
            'customers.view',
            'inventory.view',
        ]));

        $roleModels['customer']->permissions()->sync([]);
    }
}
