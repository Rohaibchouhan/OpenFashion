'use client';

import { useState, useEffect } from 'react';
import { useWishlistStore } from '@/store/wishlist-store';
import { Product } from '@/types';

export interface UseWishlistReturn {
  items: Product[];
  itemCount: number;
  isMounted: boolean;
  isInWishlist: (id: string) => boolean;
  toggleWishlist: (product: Product) => boolean;
  addToWishlist: (product: Product) => void;
  removeFromWishlist: (productId: string) => void;
  clearWishlist: () => void;
}

export function useWishlist(): UseWishlistReturn {
  const store = useWishlistStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return {
    ...store,
    items: mounted ? store.items : [],
    itemCount: mounted ? store.items.length : 0,
    isMounted: mounted,
    isInWishlist: (id: string) => (mounted ? store.isInWishlist(id) : false),
  };
}
