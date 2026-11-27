export type OrderStatus =
  | 'Pending'
  | 'Awaiting Payment'
  | 'Processing'
  | 'Confirmed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Failed'
  | 'Refunded'
  | 'Partially Refunded'
  | string;

export type PaymentStatus =
  | 'Paid'
  | 'Pending'
  | 'Failed'
  | 'Cancelled'
  | 'Refunded'
  | 'Partially Refunded'
  | 'Refunded - Original Method'
  | string;

export interface PaymentRecord {
  id: number;
  paymentReference: string;
  orderId: string;
  provider: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethodType?: string | null;
  cardLast4?: string | null;
  cardBrand?: string | null;
  checkoutUrl?: string | null;
  failureReason?: string | null;
  expiresAt?: string | null;
  verifiedAt?: string | null;
  createdAt?: string | null;
}

export interface RefundRecord {
  id: number;
  refundReference: string;
  paymentId: number;
  orderId: string;
  provider?: string | null;
  amount: number;
  currency: string;
  status: string;
  reason?: string | null;
  failureReason?: string | null;
  transactionReference?: string | null;
  processedBy?: string | null;
  processedAt?: string | null;
  createdAt?: string | null;
}

export interface OrderInternalNote {
  id: string;
  note: string;
  authorId?: number;
  authorName?: string;
  createdAt: string;
}

export interface OrderItem {
  id?: string | number;
  productId: string;
  name: string;
  title?: string;
  image: string;
  color?: string | null;
  size?: string;
  price: number;
  quantity: number;
  subtotal?: number;
  sku?: string;
}

export interface OrderTimelineEvent {
  timestamp: string;
  event: string;
  id?: string;
  title?: string;
  description?: string;
  date?: string;
  completed?: boolean;
}

export interface ShippingMethod {
  id: string | number;
  code?: string;
  name: string;
  carrier?: string | null;
  price?: number;
  cost?: number;
  isFreeShipping?: boolean;
  freeThreshold?: number | null;
  minOrderAmount?: number | null;
  maxOrderAmount?: number | null;
  description?: string;
  estimatedDays?: string;
  estimatedMinDays?: number | null;
  estimatedMaxDays?: number | null;
  zones?: string[];
  isActive?: boolean;
  sortOrder?: number;
  calculatedFee?: number;
}

export interface ShipmentItemRecord {
  id: number;
  orderItemId: number;
  quantity: number;
  title?: string | null;
  sku?: string | null;
  color?: string | null;
  size?: string | null;
}

export interface ShipmentTrackingEventRecord {
  id: number | string;
  status: string;
  location?: string | null;
  description?: string | null;
  note?: string | null;
  source?: string;
  providerEventId?: string | null;
  occurredAt?: string | null;
  timestamp: string;
}

export interface ShipmentRecord {
  id: number | string;
  shipmentReference: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerAddress?: string;
  destination?: string;
  shippingMethodCode?: string | null;
  provider: string;
  isSandbox?: boolean;
  hasLiveTracking?: boolean;
  carrier: string;
  service: string;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  status: string;
  dispatchOrigin?: string | null;
  weightKg?: number | null;
  packageDimensions?: { length?: number; width?: number; height?: number; unit?: string } | null;
  packageNotes?: string | null;
  notes?: string | null;
  hasLabel?: boolean;
  labelFormat?: string | null;
  labelGeneratedAt?: string | null;
  labelDownloadUrl?: string | null;
  estimatedDelivery?: string | null;
  shippedDate?: string;
  packedAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  createdAt?: string | null;
  items?: ShipmentItemRecord[];
  trackingEvents?: ShipmentTrackingEventRecord[];
  milestones?: ShipmentTrackingEventRecord[];
}

export interface ShippingAddress {
  fullName?: string;
  country: string;
  city: string;
  street: string;
  postalCode: string;
  phone?: string;
  email?: string;
}

export interface OrderCustomerSummary {
  name?: string;
  email?: string;
  phone?: string;
  tier?: string;
  tierLabel?: string;
  initials?: string;
  address?: {
    street?: string;
    city?: string;
    postcode?: string;
    postalCode?: string;
    country?: string;
  };
}

export interface Order {
  id: string;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  customer?: OrderCustomerSummary;
  date: string;
  createdAt?: string;
  items: OrderItem[];
  total: number;
  amount?: number;
  tax?: number;
  subtotal?: number;
  shippingFee?: number;
  discount?: number;
  promoCode?: string | null;
  currency?: string;
  refundedAmount?: number;
  refundableBalance?: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  checkoutStatus?: string;
  paymentMethod: string;
  shippingMethod?: string;
  shippingAddress: ShippingAddress;
  billingAddress?: ShippingAddress | null;
  customerNotes?: string;
  internalNotes?: OrderInternalNote[];
  timeline: OrderTimelineEvent[];
  statusHistory?: Array<{ id: number; status: string; notes?: string; createdAt?: string }>;
  payments?: PaymentRecord[];
  refunds?: RefundRecord[];
  shipments?: ShipmentRecord[];
  carrier?: string | null;
  trackingNumber?: string | null;
  guestAccessToken?: string;
  reservationExpiresAt?: string | null;
}

