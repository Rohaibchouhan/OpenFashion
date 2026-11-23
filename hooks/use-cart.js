'use client';

import { useState, useEffect } from 'react';
import { useCartStore } from '@/store/cart-store';

export function useCart() {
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
