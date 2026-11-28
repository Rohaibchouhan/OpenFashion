'use client';

import { useState, useEffect } from 'react';
import { useWishlistStore } from '@/store/wishlist-store';
import { Product } from '@/types';

export interface UseWishlistReturn {
  items: Product[];
  itemCount: number;
  isMounted: boolean;
  isLoading: boolean;
  isMutating: boolean;
  isAuthenticated: boolean;
  error: string | null;
  isInWishlist: (id: string) => boolean;
  toggleWishlist: (product: Product) => Promise<boolean>;
  addToWishlist: (product: Product) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  clearWishlist: () => Promise<void>;
}

export function useWishlist(): UseWishlistReturn {
  const store = useWishlistStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!store.hasHydrated && !store.isLoading) {
      store.hydrateWishlist();
    }
  }, [store.hasHydrated, store.isLoading, store.hydrateWishlist]);

  return {
    ...store,
    items: mounted ? store.items : [],
    itemCount: mounted ? store.items.length : 0,
    isMounted: mounted,
    isInWishlist: (id: string) => (mounted ? store.isInWishlist(id) : false),
  };
}
