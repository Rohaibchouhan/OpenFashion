import { Order } from './order';
import { Product } from './product';
import { Customer, User } from './user';

export type AdminKPIPeriod = '30d' | 'quarter' | 'ytd';

export interface AdminKPIMetrics {
  totalRevenue: number | string;
  revenueGrowth?: string;
  ordersCount?: number;
  totalOrders?: number | string;
  ordersGrowth?: string;
  newClients?: number;
  totalCustomers?: number | string;
  vipCustomers?: number | string;
  averageOrderValue?: number;
  aov?: number | string;
  profitMargin?: string;
  pendingOrders?: number | string;
  returnsTotal?: string | number;
  conversionRate?: string;
  netRevenue?: string | number;
  returnRate?: string;
  chartData?: Array<{ date: string; revenue: number; profit: number; orders: number }>;
}

export interface InventoryVariant {
  size: string;
  color?: string;
  stock: number;
  available: number;
}

export interface AdminInventoryItem {
  id: string;
  sku: string;
  title?: string;
  productName?: string;
  category: string;
  gender?: string;
  unitPrice: number;
  totalStock: number;
  reservedStock?: number;
  availableStock: number;
  reorderPoint: number;
  status: 'In Stock' | 'Low Stock Alert' | 'Out of Stock' | string;
  totalValuation: number;
  image?: string;
  variants: InventoryVariant[];
}

export interface ReturnTimelineEvent {
  id?: string;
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
  customerEmail?: string;
  requestDate?: string;
  date?: string;
  productName?: string;
  refundAmount?: string | number;
  items?: ReturnItem[];
  reason?: string;
  status:
    | 'Pending Review'
    | 'Item Received'
    | 'Pending Inspection'
    | 'Inspection Passed'
    | 'Inspection Failed'
    | 'Approved & Refunded'
    | 'Store Credit Issued'
    | 'Exchange Authorized'
    | 'Completed'
    | 'Rejected'
    | string;
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    id?: string;
    type?: string;
    shippingAddress?: { street?: string; city?: string; postalCode?: string; country?: string };
  };
  product?: {
    name?: string;
    sku?: string;
    category?: string;
    size?: string;
    color?: string;
    quantity?: number;
    originalPrice?: number;
    finalPrice?: number;
    image?: string;
  };
  returnInfo?: {
    reason?: string;
    requestedAction?: string;
    returnMethod?: string;
    customerExplanation?: string;
    customerNotes?: string;
    shippingInfo?: { carrier?: string; trackingNumber?: string; status?: string };
  };
  timeline?: ReturnTimelineEvent[];
  inspection?: {
    status?: string;
    notes?: string;
    inspector?: string;
    inspectorName?: string;
    inspectionDate?: string;
    productCondition?: string;
    tagsAndPackaging?: string;
    signsOfWear?: string;
  };
  financial?: {
    refundAmount?: number | string;
    method?: string;
    refundMethod?: string;
    processingStatus?: string;
    transactionReference?: string;
    originalOrderAmount?: number;
    returnedProductAmount?: number;
    applicableDeductions?: number;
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
  totalValue?: number;
  totalValuation?: string | number;
  totalUnits?: number | string;
  availableUnits?: number | string;
  reservedUnits?: number | string;
  lowStockCount?: number;
  outOfStockCount?: number;
}
