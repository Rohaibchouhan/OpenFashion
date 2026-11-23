export type UserRole =
  | 'Super Admin'
  | 'Store Admin'
  | 'Manager'
  | 'Order Manager'
  | 'Product Manager'
  | 'Customer Support'
  | 'customer'
  | string;

export type UserStatus = 'Active' | 'Inactive' | 'Invited' | string;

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
  permissions?: Record<string, { view: boolean; create: boolean; edit: boolean; delete: boolean }>;
  addresses?: UserAddress[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  tier?: string;
  tierLabel?: string;
  initials?: string;
  registeredDate?: string;
  lifetimeSpend?: string;
  lifetimeSpendRaw?: number;
  ordersCount?: number;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  status: 'Active' | 'VIP' | 'Inactive' | string;
  notes?: string;
  addresses?: UserAddress[];
  shippingAddress?: { street?: string; city?: string; postcode?: string; country?: string };
  billingAddress?: { street?: string; city?: string; postcode?: string; country?: string };
  preferences?: { preferredGender?: string; preferredSizes?: string; emailSubscribed?: boolean };
}
