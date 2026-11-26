export interface CartItem {
  id: string;
  itemKey?: string;
  slug?: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  color?: string | null;
  size?: string;
  sku?: string;
  quantity: number;
  stock?: number;
}

export interface AppliedPromo {
  code: string;
  discountType: 'percentage' | 'fixed' | 'shipping' | string;
  value: number;
  description?: string;
}

export interface CartSummary {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  itemCount: number;
}

