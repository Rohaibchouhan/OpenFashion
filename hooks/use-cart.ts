'use client';

import { useState, useEffect } from 'react';
import { useCartStore } from '@/store/cart-store';
import { CartItem, AppliedPromo } from '@/types';

export interface UseCartReturn {
  items: CartItem[];
  savedForLater: CartItem[];
  appliedPromo: AppliedPromo | null;
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  isMounted: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (item: any) => void;
  updateQuantity: (itemKey: string, quantity: number) => void;
  removeItem: (itemKey: string) => void;
  saveForLater: (itemKey: string) => void;
  moveToCart: (itemKey: string) => void;
  removeSavedItem: (itemKey: string) => void;
  applyPromo: (code: string) => Promise<{ success: boolean; message: string }>;
  removePromo: () => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getDiscountAmount: () => number;
  getShippingFee: () => number;
  getTotal: () => number;
  getItemCount: () => number;
}

export function useCart(): UseCartReturn {
  const store = useCartStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return {
    ...store,
    items: mounted ? store.items : [],
    savedForLater: mounted ? store.savedForLater : [],
    appliedPromo: mounted ? store.appliedPromo : null,
    itemCount: mounted ? store.getItemCount() : 0,
    subtotal: mounted ? store.getSubtotal() : 0,
    discountAmount: mounted ? store.getDiscountAmount() : 0,
    shippingFee: mounted ? store.getShippingFee() : 0,
    total: mounted ? store.getTotal() : 0,
    isMounted: mounted,
  };
}
