import { User, RolePermissionMap, UserRoleDefinition } from '@/types';

export interface PermissionModule {
  id: string;
  label: string;
  description: string;
}

export const PERMISSION_MODULES: PermissionModule[] = [
  { id: 'overview', label: 'Overview', description: 'View store dashboard and KPI summaries' },
  { id: 'products', label: 'Products', description: 'View, create, edit, and delete catalog items' },
  { id: 'categories', label: 'Categories', description: 'Manage fashion departments and collections' },
  { id: 'inventory', label: 'Inventory', description: 'View stock levels and adjust warehouse quantities' },
  { id: 'orders', label: 'Orders', description: 'View, create, edit, and update order statuses' },
  { id: 'returns', label: 'Returns', description: 'Inspect, approve, and reject return requests' },
  { id: 'shipping', label: 'Shipping', description: 'View and manage courier shipments and tracking' },
  { id: 'customers', label: 'Customers', description: 'View and edit customer profiles and notes' },
  { id: 'discounts', label: 'Discounts', description: 'Create, edit, and toggle promotional codes' },
  { id: 'reviews', label: 'Reviews', description: 'Moderate, approve, reject, and delete reviews' },
  { id: 'analytics', label: 'Analytics', description: 'View sales funnels and revenue reports' },
  { id: 'users', label: 'Users & Roles', description: 'Manage dashboard accounts, roles, and permissions' },
  { id: 'settings', label: 'Settings', description: 'View and update store configuration' },
];

export function getDefaultPermissionsForRole(roleName: string): RolePermissionMap {
  const perm: RolePermissionMap = {};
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

  if (roleName === 'Store Manager' || roleName === 'Manager') {
    ['overview', 'orders', 'products', 'categories', 'inventory', 'customers', 'returns', 'shipping', 'reviews', 'analytics'].forEach((m) => {
      perm[m] = { view: true, create: true, edit: true, delete: false };
    });
    perm.discounts = { view: true, create: false, edit: false, delete: false };
    return perm;
  }

  if (roleName === 'Product Manager') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.products = { view: true, create: true, edit: true, delete: true };
    perm.categories = { view: true, create: true, edit: true, delete: false };
    perm.inventory = { view: true, create: true, edit: true, delete: false };
    perm.reviews = { view: true, create: false, edit: true, delete: false };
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

  if (roleName === 'Inventory Manager') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.inventory = { view: true, create: true, edit: true, delete: false };
    perm.products = { view: true, create: false, edit: true, delete: false };
    perm.orders = { view: true, create: false, edit: false, delete: false };
    return perm;
  }

  if (roleName === 'Customer Support') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.customers = { view: true, create: false, edit: true, delete: false };
    perm.orders = { view: true, create: false, edit: false, delete: false };
    perm.returns = { view: true, create: false, edit: true, delete: false };
    perm.reviews = { view: true, create: false, edit: true, delete: false };
    return perm;
  }

  if (roleName === 'Marketing Manager') {
    perm.overview = { view: true, create: false, edit: false, delete: false };
    perm.discounts = { view: true, create: true, edit: true, delete: true };
    perm.analytics = { view: true, create: false, edit: false, delete: false };
    perm.reviews = { view: true, create: false, edit: true, delete: false };
    perm.products = { view: true, create: false, edit: false, delete: false };
    return perm;
  }

  return perm;
}

export const USER_ROLES: UserRoleDefinition[] = [
  {
    id: 'role-super-admin',
    name: 'Super Admin',
    description: 'Full dashboard access across all store modules, users, roles, and settings.',
    badgeColor: 'bg-primary text-white',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Super Admin'),
  },
  {
    id: 'role-store-admin',
    name: 'Store Admin',
    description: 'Manage products, orders, inventory, customers, discounts, and view analytics.',
    badgeColor: 'bg-gold-light text-gold border border-gold-border',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Store Admin'),
  },
  {
    id: 'role-store-manager',
    name: 'Store Manager',
    description: 'Oversee daily store operations, orders, catalog, returns, and reports.',
    badgeColor: 'bg-purple-50 text-purple-700 border border-purple-200',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Store Manager'),
  },
  {
    id: 'role-product-manager',
    name: 'Product Manager',
    description: 'Manage catalog products, categories, pricing, images, and stock levels.',
    badgeColor: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Product Manager'),
  },
  {
    id: 'role-order-manager',
    name: 'Order Manager',
    description: 'Manage customer orders, fulfillment statuses, shipping, and returns.',
    badgeColor: 'bg-blue-50 text-blue-700 border border-blue-200',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Order Manager'),
  },
  {
    id: 'role-inventory-manager',
    name: 'Inventory Manager',
    description: 'Monitor warehouse stock, reorder points, and stock adjustments.',
    badgeColor: 'bg-amber-50 text-amber-800 border border-amber-200',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Inventory Manager'),
  },
  {
    id: 'role-customer-support',
    name: 'Customer Support',
    description: 'Assist customers, inspect orders, moderate reviews, and process returns.',
    badgeColor: 'bg-surface-highest text-secondary',
    isSystem: true,
    permissions: getDefaultPermissionsForRole('Customer Support'),
  },
  {
    id: 'role-marketing-manager',
    name: 'Marketing Manager',
    description: 'Manage discount codes, promotional campaigns, reviews, and analytics.',
    badgeColor: 'bg-pink-50 text-pink-700 border border-pink-200',
    isSystem: false,
    permissions: getDefaultPermissionsForRole('Marketing Manager'),
  },
];

/**
 * Frontend-only mock dashboard users for UI demonstration.
 */
export const MOCK_ADMIN_USERS: User[] = [
  {
    id: 'USR-001',
    name: 'Elena Vance',
    email: 'elena.vance@velorafashion.com',
    phone: '+1 (212) 555-0101',
    role: 'Super Admin',
    status: 'Active',
    initials: 'EV',
    dateAdded: '2025-01-12',
    lastActive: 'Today, 09:42 AM',
    permissions: getDefaultPermissionsForRole('Super Admin'),
    activityHistory: [
      { id: 'act-1', event: 'Signed in to Admin Console (Demo)', timestamp: 'Today, 09:42 AM', category: 'Session' },
      { id: 'act-2', event: 'Updated store shipping threshold settings', timestamp: '2 days ago', category: 'Settings' },
    ],
  },
  {
    id: 'USR-002',
    name: 'Marcus Sterling',
    email: 'marcus.sterling@velorafashion.com',
    phone: '+1 (212) 555-0144',
    role: 'Store Admin',
    status: 'Active',
    initials: 'MS',
    dateAdded: '2025-02-04',
    lastActive: 'Yesterday, 06:15 PM',
    permissions: getDefaultPermissionsForRole('Store Admin'),
    activityHistory: [
      { id: 'act-3', event: 'Published 4 seasonal menswear items', timestamp: 'Yesterday, 06:15 PM', category: 'Catalog' },
    ],
  },
  {
    id: 'USR-003',
    name: 'Claire Beaumont',
    email: 'claire.beaumont@velorafashion.com',
    phone: '+1 (212) 555-0178',
    role: 'Product Manager',
    status: 'Active',
    initials: 'CB',
    dateAdded: '2025-03-18',
    lastActive: 'Today, 08:20 AM',
    permissions: getDefaultPermissionsForRole('Product Manager'),
    activityHistory: [
      { id: 'act-4', event: 'Updated Women’s Outerwear category imagery', timestamp: 'Today, 08:20 AM', category: 'Catalog' },
    ],
  },
  {
    id: 'USR-004',
    name: 'Daniel Brooks',
    email: 'daniel.brooks@velorafashion.com',
    phone: '+1 (212) 555-0192',
    role: 'Order Manager',
    status: 'Active',
    initials: 'DB',
    dateAdded: '2025-04-09',
    lastActive: 'Today, 10:05 AM',
    permissions: getDefaultPermissionsForRole('Order Manager'),
    activityHistory: [
      { id: 'act-5', event: 'Marked 3 orders as Shipped', timestamp: 'Today, 10:05 AM', category: 'Orders' },
    ],
  },
  {
    id: 'USR-005',
    name: 'Hannah Park',
    email: 'hannah.park@velorafashion.com',
    phone: '+1 (212) 555-0215',
    role: 'Inventory Manager',
    status: 'Active',
    initials: 'HP',
    dateAdded: '2025-05-22',
    lastActive: '3 days ago',
    permissions: getDefaultPermissionsForRole('Inventory Manager'),
    activityHistory: [
      { id: 'act-6', event: 'Adjusted stock for Italian Leather Loafers', timestamp: '3 days ago', category: 'Inventory' },
    ],
  },
  {
    id: 'USR-006',
    name: 'Lucas Fernandez',
    email: 'lucas.fernandez@velorafashion.com',
    phone: '+1 (212) 555-0263',
    role: 'Customer Support',
    status: 'Active',
    initials: 'LF',
    dateAdded: '2025-06-14',
    lastActive: 'Today, 11:10 AM',
    permissions: getDefaultPermissionsForRole('Customer Support'),
    activityHistory: [
      { id: 'act-7', event: 'Reviewed 2 customer return requests', timestamp: 'Today, 11:10 AM', category: 'Returns' },
    ],
  },
  {
    id: 'USR-007',
    name: 'Nadia Al-Mansoor',
    email: 'nadia.almansoor@velorafashion.com',
    role: 'Marketing Manager',
    status: 'Inactive',
    initials: 'NA',
    dateAdded: '2025-07-01',
    lastActive: 'Nov 10, 2026',
    permissions: getDefaultPermissionsForRole('Marketing Manager'),
    activityHistory: [
      { id: 'act-8', event: 'Account deactivated by Super Admin', timestamp: 'Nov 10, 2026', category: 'Security' },
    ],
  },
];

export const INITIAL_ADMIN_USERS: User[] = MOCK_ADMIN_USERS;
