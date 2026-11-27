'use client';

import { useState, useEffect } from 'react';
import { useCartStore } from '@/store/cart-store';
import {
  AppliedPromo,
  CartItem,
  CartPriceChange,
  CartUnavailableItem,
} from '@/types';

let initialHydrationStarted = false;

export interface UseCartReturn {
  items: CartItem[];
  savedForLater: CartItem[];
  appliedPromo: AppliedPromo | null;
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
  priceChanges: CartPriceChange[];
  unavailableItems: CartUnavailableItem[];
  cartError: string | null;
  isSyncing: boolean;
  isMounted: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  clearCartError: () => void;
  hydrateCart: (shippingMethod?: string) => Promise<void>;
  addItem: (item: any) => Promise<boolean>;
  updateQuantity: (itemKey: string, quantity: number) => Promise<void>;
  removeItem: (itemKey: string) => Promise<void>;
  saveForLater: (itemKey: string) => void;
  moveToCart: (itemKey: string) => void;
  removeSavedItem: (itemKey: string) => void;
  applyPromo: (code: string) => Promise<{ success: boolean; message: string }>;
  removePromo: () => Promise<void>;
  clearCart: (skipServerSync?: boolean) => Promise<void>;
  getSubtotal: () => number;
  getDiscountAmount: () => number;
  getShippingFee: () => number;
  getTaxAmount: () => number;
  getTotal: () => number;
  getItemCount: () => number;
}

export function useCart(): UseCartReturn {
  const store = useCartStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!initialHydrationStarted) {
      initialHydrationStarted = true;
      void store.hydrateCart();
    }
  }, [store]);

  return {
    ...store,
    items: mounted ? store.items : [],
    savedForLater: mounted ? store.savedForLater : [],
    appliedPromo: mounted ? store.appliedPromo : null,
    itemCount: mounted ? store.getItemCount() : 0,
    subtotal: mounted ? store.getSubtotal() : 0,
    discountAmount: mounted ? store.getDiscountAmount() : 0,
    shippingFee: mounted ? store.getShippingFee() : 0,
    taxAmount: mounted ? store.getTaxAmount() : 0,
    total: mounted ? store.getTotal() : 0,
    priceChanges: mounted ? store.priceChanges : [],
    unavailableItems: mounted ? store.unavailableItems : [],
    cartError: mounted ? store.cartError : null,
    isMounted: mounted,
  };
}
