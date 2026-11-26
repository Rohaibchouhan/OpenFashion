export type UserRole =
  | 'Super Admin'
  | 'Store Admin'
  | 'Store Manager'
  | 'Product Manager'
  | 'Order Manager'
  | 'Inventory Manager'
  | 'Customer Support'
  | 'Marketing Manager'
  | string;

export type UserStatus = 'Active' | 'Inactive' | string;

export interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type RolePermissionMap = Record<string, ModulePermission>;

export interface UserRoleDefinition {
  id: string;
  name: string;
  description: string;
  badgeColor: string;
  isSystem?: boolean;
  permissions: RolePermissionMap;
}

export interface UserActivity {
  id: string;
  event: string;
  timestamp: string;
  category?: string;
}

export interface UserAddress {
  id: string | number;
  title?: string;
  isDefault?: boolean;
  country: string;
  city: string;
  street: string;
  postalCode: string;
  phone?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status?: UserStatus;
  initials?: string;
  dateAdded?: string;
  lastActive?: string;
  avatar?: string | null;
  activityHistory?: UserActivity[];
  permissions?: RolePermissionMap;
  addresses?: UserAddress[];
}

export interface CustomerAddress {
  street: string;
  city: string;
  postcode?: string;
  postalCode?: string;
  country: string;
}

export interface CustomerPreferences {
  preferredGender?: string;
  preferredSizes?: string;
  emailSubscribed?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  status: 'Active' | 'VIP' | 'Inactive' | string;
  notes?: string;
  addresses?: UserAddress[];
  tier?: 'VIP' | 'Regular' | string;
  tierLabel?: string;
  initials?: string;
  lifetimeSpend?: string | number;
  lifetimeSpendRaw?: number;
  ordersCount?: number;
  registeredDate?: string;
  shippingAddress?: CustomerAddress;
  billingAddress?: CustomerAddress;
  preferences?: CustomerPreferences;
}

