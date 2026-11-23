'use client';

import { useState, useEffect } from 'react';
import { useWishlistStore } from '@/store/wishlist-store';

export function useWishlist() {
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
    isInWishlist: (id) => (mounted ? store.isInWishlist(id) : false),
  };
}
