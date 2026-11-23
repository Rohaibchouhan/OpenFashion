import { Order } from './order';
import { Product } from './product';
import { Customer, User } from './user';

export type AdminKPIPeriod = '30d' | 'quarter' | 'ytd';

export interface AdminKPIMetrics {
  totalRevenue: number;
  ordersCount: number;
  newClients: number;
  averageOrderValue: number;
  returnRate: string;
}

export interface InventoryVariant {
  size: string;
  stock: number;
  available: number;
}

export interface AdminInventoryItem {
  id: string;
  sku: string;
  title: string;
  category: string;
  unitPrice: number;
  totalStock: number;
  availableStock: number;
  reorderPoint: number;
  status: 'In Stock' | 'Low Stock Alert' | 'Out of Stock' | string;
  totalValuation: number;
  variants: InventoryVariant[];
}

export interface ReturnTimelineEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  completed: boolean;
}

export interface ReturnItem {
  id: string;
  name: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  reason: string;
  image?: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  requestDate: string;
  items: ReturnItem[];
  reason: string;
  status:
    | 'Pending Review'
    | 'Inspection Passed'
    | 'Inspection Failed'
    | 'Approved & Refunded'
    | 'Store Credit Issued'
    | 'Exchange Authorized'
    | 'Rejected'
    | string;
  timeline: ReturnTimelineEvent[];
  inspection: {
    status: string;
    notes?: string;
    inspector?: string;
  };
  financial: {
    refundAmount: number;
    method: string;
    processingStatus: string;
  };
}

export interface Promotion {
  id: string;
  code: string;
  title?: string;
  type?: 'percentage' | 'fixed' | 'shipping' | string;
  discountType?: 'percentage' | 'fixed' | 'shipping' | string;
  value: number | string;
  minSpend?: number;
  minOrder?: string | number;
  usageLimit?: number;
  usageCount?: number;
  timesUsed?: number;
  status: 'Active' | 'Inactive' | 'Expired' | string;
  startDate?: string;
  endDate?: string;
  validUntil?: string;
  scope?: string;
  applicableCategories?: string[];
}

export interface AdminSettings {
  general: {
    storeName: string;
    legalEntity: string;
    contactEmail: string;
    supportPhone: string;
    primaryCurrency: string;
    timeZone: string;
    [key: string]: any;
  };
  tax: {
    standardTaxRate: number;
    euVatRate: number;
    ukVatRate: number;
    chargeTaxOnShipping: boolean;
    [key: string]: any;
  };
  logistics: {
    freeShippingThreshold: number;
    expressShippingRate: number;
    internationalShippingRate: number;
    defaultPackaging: string;
    [key: string]: any;
  };
  notifications: {
    emailOnNewOrder: boolean;
    emailOnLowStock: boolean;
    emailOnReturnRequest: boolean;
    dailyDigest: boolean;
    [key: string]: any;
  };
}

export interface AdminNotification {
  id: string;
  title?: string;
  message: string;
  timestamp: string;
  unread: boolean;
  type?: 'order' | 'inventory' | 'customer' | 'system' | string;
  link?: string;
}

export interface InventoryValuation {
  totalValue: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
}
