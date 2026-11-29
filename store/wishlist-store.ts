'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { wishlistApi } from '@/lib/api/wishlist';
import { Product } from '@/types';

export interface WishlistStore {
  items: Product[];
  isAuthenticated: boolean;
  hasHydrated: boolean;
  isLoading: boolean;
  isMutating: boolean;
  pendingIds: Record<string, boolean>;
  error: string | null;

  hydrateWishlist: () => Promise<void>;
  syncOnLogin: () => Promise<void>;
  resetOnLogout: () => void;
  toggleWishlist: (product: Product) => Promise<boolean>;
  addToWishlist: (product: Product) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => Promise<void>;
}

const AUTH_HINT_KEY = 'velora_customer_logged_in';

function hasCustomerAuthHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(AUTH_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setCustomerAuthHint(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      localStorage.setItem(AUTH_HINT_KEY, '1');
    } else {
      localStorage.removeItem(AUTH_HINT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => ({
      items: [],
      isAuthenticated: false,
      hasHydrated: false,
      isLoading: false,
      isMutating: false,
      pendingIds: {},
      error: null,

      hydrateWishlist: async () => {
        if (get().isLoading) return;
        if (!get().isAuthenticated && !hasCustomerAuthHint()) {
          set({ isAuthenticated: false, hasHydrated: true, isLoading: false, error: null });
          return;
        }
        set({ isLoading: true, error: null });
        try {
          const res = await wishlistApi.getWishlist();
          setCustomerAuthHint(true);
          set({
            items: res?.data?.items || [],
            isAuthenticated: true,
            hasHydrated: true,
            isLoading: false,
          });
        } catch (err: any) {
          if (err?.status === 401) {
            setCustomerAuthHint(false);
            set({ isAuthenticated: false, hasHydrated: true, isLoading: false });
          } else {
            set({
              hasHydrated: true,
              isLoading: false,
              error: err?.message || 'Unable to load wishlist.',
            });
          }
        }
      },

      syncOnLogin: async () => {
        const guestIds = get().items.map((item) => item.id);
        set({ isLoading: true, error: null });
        try {
          const res = await wishlistApi.syncWishlist(guestIds);
          setCustomerAuthHint(true);
          set({
            items: res?.data?.items || [],
            isAuthenticated: true,
            hasHydrated: true,
            isLoading: false,
          });
        } catch (err: any) {
          set({
            isLoading: false,
            error: err?.message || 'Unable to synchronize wishlist.',
          });
        }
      },

      resetOnLogout: () => {
        setCustomerAuthHint(false);
        set({
          items: [],
          isAuthenticated: false,
          hasHydrated: false,
          error: null,
        });
      },

      toggleWishlist: async (product: Product) => {
        const { items, isAuthenticated, pendingIds } = get();
        if (pendingIds[product.id]) {
          return items.some((i) => i.id === product.id);
        }

        const exists = items.some((item) => item.id === product.id);

        if (!isAuthenticated) {
          if (exists) {
            set({ items: items.filter((item) => item.id !== product.id) });
            return false;
          }
          set({ items: [...items, product] });
          return true;
        }

        set({
          isMutating: true,
          error: null,
          pendingIds: { ...pendingIds, [product.id]: true },
        });

        try {
          const res = exists
            ? await wishlistApi.removeItem(product.id)
            : await wishlistApi.addItem(product.id);

          const nextItems = res?.data?.items || [];
          set((state) => {
            const nextPending = { ...state.pendingIds };
            delete nextPending[product.id];
            return {
              items: nextItems,
              isMutating: false,
              pendingIds: nextPending,
            };
          });
          return !exists;
        } catch (err: any) {
          set((state) => {
            const nextPending = { ...state.pendingIds };
            delete nextPending[product.id];
            return {
              isMutating: false,
              pendingIds: nextPending,
              error: err?.message || 'Unable to update wishlist.',
            };
          });
          return exists;
        }
      },

      addToWishlist: async (product: Product) => {
        const { items, isAuthenticated } = get();
        if (items.some((item) => item.id === product.id)) return;

        if (!isAuthenticated) {
          set({ items: [...items, product] });
          return;
        }

        set({ isMutating: true, error: null });
        try {
          const res = await wishlistApi.addItem(product.id);
          set({ items: res?.data?.items || [], isMutating: false });
        } catch (err: any) {
          set({ isMutating: false, error: err?.message || 'Unable to add item to wishlist.' });
        }
      },

      removeFromWishlist: async (productId: string) => {
        const { items, isAuthenticated } = get();
        if (!isAuthenticated) {
          set({ items: items.filter((item) => item.id !== productId) });
          return;
        }

        set({ isMutating: true, error: null });
        try {
          const res = await wishlistApi.removeItem(productId);
          set({ items: res?.data?.items || [], isMutating: false });
        } catch (err: any) {
          set({ isMutating: false, error: err?.message || 'Unable to remove item from wishlist.' });
        }
      },

      isInWishlist: (productId: string) => {
        return get().items.some((item) => item.id === productId);
      },

      clearWishlist: async () => {
        if (!get().isAuthenticated) {
          set({ items: [] });
          return;
        }

        set({ isMutating: true, error: null });
        try {
          await wishlistApi.clearWishlist();
          set({ items: [], isMutating: false });
        } catch (err: any) {
          set({ isMutating: false, error: err?.message || 'Unable to clear wishlist.' });
        }
      },
    }),
    {
      name: 'velora_wishlist',
      partialize: (state) => ({
        items: state.isAuthenticated ? [] : state.items,
      }),
    }
  )
);
