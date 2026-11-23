import { User } from '@/types';

export interface PermissionModule {
  id: string;
  label: string;
}

export interface UserRoleDefinition {
  name: string;
  description: string;
  badgeColor: string;
}

export const PERMISSION_MODULES: PermissionModule[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'customers', label: 'Customers' },
  { id: 'returns', label: 'Returns & Refunds' },
  { id: 'shipping', label: 'Shipping & Delivery' },
  { id: 'discounts', label: 'Discounts & Promotions' },
  { id: 'sales', label: 'Sales & Revenue' },
  { id: 'analytics', label: 'Analytics & Reports' },
  { id: 'users', label: 'User Management' },
  { id: 'settings', label: 'Settings' },
];

export const USER_ROLES: UserRoleDefinition[] = [
  {
    name: 'Super Admin',
    description: 'Full dashboard access, all management sections, and all available actions.',
    badgeColor: 'bg-primary text-white',
  },
  {
    name: 'Store Admin',
    description: 'Manage products, orders, inventory, customers, discounts, and view analytics.',
    badgeColor: 'bg-gold-light text-gold border border-gold-border',
  },
  {
    name: 'Manager',
    description: 'Manage orders, products, inventory, customers, and view reports.',
    badgeColor: 'bg-purple-50 text-purple-700 border border-purple-200',
  },
  {
    name: 'Order Manager',
    description: 'View and manage orders, update fulfillment statuses, and oversee shipping.',
    badgeColor: 'bg-blue-50 text-blue-700 border border-blue-200',
  },
  {
    name: 'Product Manager',
    description: 'Manage catalog products, categories, pricing, images, and inventory stock.',
    badgeColor: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  {
    name: 'Customer Support',
    description: 'View customer accounts, inspect orders, handle inquiries, and review returns.',
    badgeColor: 'bg-surface-highest text-secondary',
  },
];

export function getDefaultPermissionsForRole(roleName: string): Record<string, { view: boolean; create: boolean; edit: boolean; delete: boolean }> {
  const perm: Record<string, { view: boolean; create: boolean; edit: boolean; delete: boolean }> = {};
  PERMISSION_MODULES.forEach((mod) => {
    perm[mod.id] = { view: false, create: false, edit: false, delete: false };
  });

  if (roleName === 'Super Admin') {
    PERMISSION_MODULES.forEach((mod) => {
      perm[mod.id] = { view: true, create: true, edit: true, delete: true };
    });
    return perm;
  }

  if (roleName === 'Store Admin') {
    PERMISSION_MODULES.forEach((mod) => {
      if (['users', 'settings'].includes(mod.id)) {
        perm[mod.id] = { view: true, create: false, edit: false, delete: false };
      } else {
        perm[mod.id] = { view: true, create: true, edit: true, delete: true };
      }
    });
    return perm;
  }

  if (roleName === 'Manager') {
    ['overview', 'orders', 'products', 'categories', 'inventory', 'customers', 'returns', 'shipping', 'sales', 'analytics'].forEach((m) => {
      perm[m] = { view: true, create: true, edit: true, delete: false };
    });
    ['discounts'].forEach((m) => {
      perm[m] = { view: true, create: false, edit: false, delete: false };
    });
    return perm;
  }

  if (roleName === 'Order Manager') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.orders = { view: true, create: true, edit: true, delete: false };
    perm.shipping = { view: true, create: true, edit: true, delete: false };
    perm.returns = { view: true, create: false, edit: true, delete: false };
    perm.customers = { view: true, create: false, edit: false, delete: false };
    perm.inventory = { view: true, create: false, edit: false, delete: false };
    return perm;
  }

  if (roleName === 'Product Manager') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.products = { view: true, create: true, edit: true, delete: true };
    perm.categories = { view: true, create: true, edit: true, delete: false };
    perm.inventory = { view: true, create: true, edit: true, delete: false };
    return perm;
  }

  if (roleName === 'Customer Support') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.customers = { view: true, create: false, edit: true, delete: false };
    perm.orders = { view: true, create: false, edit: false, delete: false };
    perm.returns = { view: true, create: false, edit: true, delete: false };
    return perm;
  }

  return perm;
}

/**
 * INITIAL_ADMIN_USERS is initialized to empty.
 * All live users are fetched dynamically from the MySQL REST API (/api/admin/users).
 */
export const INITIAL_ADMIN_USERS: User[] = [];
