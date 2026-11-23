export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded'
  | string;

export type PaymentStatus =
  | 'Paid'
  | 'Pending'
  | 'Failed'
  | 'Refunded'
  | 'Refunded - Original Method'
  | string;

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
  id: string;
  name: string;
  price: number;
  description?: string;
  estimatedDays?: string;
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

export interface Order {
  id: string;
  orderNumber?: string;
  customerName: string;
  customerEmail: string;
  customer?: {
    name: string;
    email: string;
    phone?: string;
    tier?: string;
    tierLabel?: string;
    initials?: string;
    address?: ShippingAddress | { street?: string; city?: string; postcode?: string; country?: string };
  };
  date: string;
  createdAt?: string;
  items: OrderItem[];
  amount?: number;
  total: number;
  subtotal?: number;
  tax?: number;
  shippingFee?: number;
  discount?: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  shippingMethod?: string;
  shippingAddress: ShippingAddress;
  timeline: OrderTimelineEvent[];
  customerNotes?: string;
  trackingNumber?: string | null;
}
