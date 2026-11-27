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
  id?: string | number;
  inventoryId?: number;
  variantId?: number;
  sku?: string;
  size: string;
  color?: string;
  colorHex?: string;
  stock: number;
  onHandStock?: number;
  reserved?: number;
  damaged?: number;
  incoming?: number;
  available: number;
  lowStockThreshold?: number;
  criticalStockThreshold?: number;
  reorderPoint?: number;
  warehouseLocation?: string;
  stockStatus?: 'in_stock' | 'low_stock' | 'critical_stock' | 'out_of_stock' | string;
  status?: string;
  unitPrice?: number;
}

export interface AdminInventoryItem {
  id: string;
  productId?: string;
  sku: string;
  title?: string;
  productName?: string;
  category: string;
  categoryId?: string;
  gender?: string;
  unitPrice: number;
  totalStock: number;
  reservedStock?: number;
  damagedStock?: number;
  incomingStock?: number;
  availableStock: number;
  lowStockThreshold?: number;
  criticalStockThreshold?: number;
  reorderPoint: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'critical_stock' | 'out_of_stock' | string;
  status: 'In Stock' | 'Low Stock Alert' | 'Critical Stock' | 'Out of Stock' | string;
  totalValuation: number;
  image?: string;
  variants: InventoryVariant[];
}

export interface BackendInventoryRecord {
  id: number;
  variantId: number;
  productId: string;
  productName: string;
  productSlug?: string;
  sku: string;
  productSku?: string;
  categoryId?: string;
  category: string;
  gender?: string;
  color?: string | null;
  colorHex?: string | null;
  size?: string | null;
  isVariantless?: boolean;
  isActive?: boolean;
  unitPrice: number;
  onHandStock: number;
  stock: number;
  reservedStock: number;
  damagedStock: number;
  incomingStock: number;
  availableStock: number;
  lowStockThreshold: number;
  criticalStockThreshold: number;
  reorderPoint: number;
  warehouseLocation?: string | null;
  stockStatus: 'in_stock' | 'low_stock' | 'critical_stock' | 'out_of_stock' | string;
  status: string;
  alertState?: string;
  valuation: number;
  availableValuation?: number;
  image?: string | null;
  lastCountedAt?: string | null;
  lastAlertedAt?: string | null;
  resolvedAt?: string | null;
  updatedAt?: string | null;
}

export interface InventoryMovementRecord {
  id: number;
  inventoryId: number;
  variantId: number;
  productId?: string;
  sku?: string;
  productName?: string;
  color?: string | null;
  size?: string | null;
  type: string;
  typeLabel: string;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  availableBefore: number;
  availableAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  reason?: string | null;
  notes?: string | null;
  performedBy: string;
  userId?: number | null;
  createdAt?: string | null;
  formattedDate?: string | null;
}

export interface InventoryAlertRecord {
  id: string;
  inventoryId: number;
  data: {
    inventory_id: number;
    variant_id: number;
    product_id: string;
    product_name: string;
    sku: string;
    color?: string | null;
    size?: string | null;
    severity: string;
    status_label: string;
    available_stock: number;
    on_hand_stock: number;
    low_stock_threshold: number;
    critical_stock_threshold: number;
    message: string;
  };
  createdAt?: string | null;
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
  orderNumber?: string;
  customerName: string;
  customerEmail?: string;
  requestDate?: string;
  date?: string;
  productName?: string;
  sku?: string;
  quantity?: number;
  requestedAction?: string;
  refundAmount?: string | number;
  refundAmountRaw?: number;
  refundedAmount?: number;
  isRestocked?: boolean;
  restockedAt?: string | null;
  supportingImages?: string[];
  returnShippingPaidBy?: string | null;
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
  description?: string;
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
  createdAt?: string;
  scope?: string;
  applicableCategories?: string[];
}

export type AdminShipmentStatus =
  | 'Pending'
  | 'Processing'
  | 'Label Created'
  | 'Packed'
  | 'Dispatched'
  | 'Shipped'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Delivery Attempt Failed'
  | 'Failed Delivery'
  | 'Exception'
  | 'Returned to Sender'
  | 'Returned'
  | 'Cancelled'
  | string;

export interface ShipmentMilestone {
  id: string | number;
  status: string;
  location?: string | null;
  timestamp: string;
  description?: string | null;
  note?: string | null;
  source?: string;
  occurredAt?: string | null;
}

export interface AdminShipment {
  id: string | number;
  shipmentReference?: string;
  orderId: string;
  orderNumber?: string;
  customerName: string;
  customerAddress?: string;
  carrier: string;
  service: string;
  provider?: string;
  isSandbox?: boolean;
  hasLiveTracking?: boolean;
  shippingMethodCode?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  dispatchOrigin?: string | null;
  destination?: string;
  weightKg?: number | null;
  packageNotes?: string | null;
  notes?: string | null;
  hasLabel?: boolean;
  labelFormat?: string | null;
  labelDownloadUrl?: string | null;
  shippedDate: string;
  estimatedDelivery?: string | null;
  status: AdminShipmentStatus;
  items?: Array<{
    id: number;
    orderItemId: number;
    quantity: number;
    title?: string | null;
    sku?: string | null;
    color?: string | null;
    size?: string | null;
  }>;
  milestones: ShipmentMilestone[];
  trackingEvents?: ShipmentMilestone[];
}

export interface AdminSettings {
  general: {
    storeName: string;
    legalEntity: string;
    contactEmail: string;
    supportPhone: string;
    primaryCurrency: string;
    timeZone: string;
  };
  tax: {
    standardTaxRate: number;
    euVatRate: number;
    ukVatRate: number;
    chargeTaxOnShipping: boolean;
  };
  logistics: {
    freeShippingThreshold: number;
    expressShippingRate: number;
    internationalShippingRate: number;
    defaultPackaging: string;
  };
  notifications: {
    emailOnNewOrder: boolean;
    emailOnLowStock: boolean;
    emailOnReturnRequest: boolean;
    dailyDigest: boolean;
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
  availableValuation?: number;
  totalUnits?: number | string;
  totalOnHandUnits?: number;
  availableUnits?: number | string;
  reservedUnits?: number | string;
  damagedUnits?: number;
  incomingUnits?: number;
  lowStockCount?: number;
  criticalStockCount?: number;
  outOfStockCount?: number;
  activeAlertsCount?: number;
}

export type AdminReviewStatus = 'Pending' | 'Published' | 'Rejected' | 'Hidden' | string;

export interface AdminReviewModerationEntry {
  action: string;
  moderatorId?: number;
  moderatorName?: string;
  timestamp: string;
  note?: string;
}

export interface AdminReview {
  id: string | number;
  customerName: string;
  customerEmail?: string;
  productId: string;
  productName: string;
  productSlug?: string;
  productSku?: string;
  productCategory?: string;
  productImage?: string;
  images?: string[];
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  content: string;
  date: string;
  isVerifiedPurchase: boolean;
  status: AdminReviewStatus;
  rawStatus?: string;
  moderationNote?: string | null;
  moderationHistory?: AdminReviewModerationEntry[];
}
