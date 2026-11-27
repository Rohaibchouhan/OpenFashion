export interface CartItem {
  id: string;
  backendId?: number;
  productId?: string;
  variantId?: number | null;
  itemKey?: string;
  slug?: string;
  name: string;
  price: number;
  originalPrice?: number;
  total?: number;
  image: string;
  color?: string | null;
  size?: string;
  sku?: string;
  quantity: number;
  stock?: number;
  isAvailable?: boolean;
}

export interface AppliedPromo {
  code: string;
  title?: string;
  discountType: 'percentage' | 'fixed' | 'shipping' | string;
  value: number;
  discountAmount?: number;
  description?: string;
}

export interface CartPriceChange {
  id?: number;
  itemKey?: string;
  name: string;
  previousPrice: number;
  currentPrice: number;
}

export interface CartUnavailableItem {
  id?: number;
  itemKey?: string;
  productId?: string;
  name?: string;
  reason: string;
}

export interface CartSummary {
  subtotal: number;
  discount: number;
  shipping: number;
  tax?: number;
  taxRate?: number;
  total: number;
  currency?: string;
  shippingMethod?: string;
  shippingLabel?: string;
  itemCount: number;
  priceChanges?: CartPriceChange[];
  unavailableItems?: CartUnavailableItem[];
}

