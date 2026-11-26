'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cartApi } from '@/lib/api/cart';
import { CartItem, AppliedPromo } from '@/types';
import { STORE_CONFIG } from '@/lib/config/store-config';

export interface CartStore {
  items: CartItem[];
  isCartOpen: boolean;
  appliedPromo: AppliedPromo | null;
  savedForLater: CartItem[];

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

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isCartOpen: false,
      appliedPromo: null,
      savedForLater: [],

      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      toggleCart: () => set((state) => ({ isCartOpen: !state.isCartOpen })),

      addItem: (item) => {
        if (item.stock !== undefined && item.stock <= 0) {
          return;
        }
        const { items } = get();
        // Generate a unique key based on item id + color + size
        const itemKey = `${item.id}-${item.color || 'default'}-${item.size || 'default'}`;
        const existingIndex = items.findIndex((i) => i.itemKey === itemKey);

        if (existingIndex > -1) {
          const updated = [...items];
          const maxStock = item.stock ?? updated[existingIndex].stock ?? 50;
          const newQty = updated[existingIndex].quantity + (item.quantity || 1);
          updated[existingIndex] = {
            ...updated[existingIndex],
            stock: maxStock,
            quantity: Math.min(newQty, maxStock),
          };
          set({ items: updated, isCartOpen: true });
        } else {
          const maxStock = item.stock ?? 50;
          const initialQty = Math.min(item.quantity || 1, maxStock);
          set({
            items: [
              ...items,
              {
                ...item,
                itemKey,
                quantity: initialQty,
              },
            ],
            isCartOpen: true,
          });
        }
      },

      updateQuantity: (itemKey, quantity) => {
        if (quantity <= 0) {
          get().removeItem(itemKey);
          return;
        }
        set((state) => ({
          items: state.items.map((item) => {
            if (item.itemKey !== itemKey) return item;
            const maxStock = item.stock !== undefined ? item.stock : 50;
            if (maxStock <= 0) return item;
            return { ...item, quantity: Math.min(quantity, maxStock) };
          }),
        }));
      },

      removeItem: (itemKey) => {
        set((state) => ({
          items: state.items.filter((item) => item.itemKey !== itemKey),
        }));
      },

      saveForLater: (itemKey) => {
        const { items, savedForLater } = get();
        const itemToSave = items.find((i) => i.itemKey === itemKey);
        if (itemToSave) {
          set({
            items: items.filter((i) => i.itemKey !== itemKey),
            savedForLater: [...savedForLater, itemToSave],
          });
        }
      },

      moveToCart: (itemKey) => {
        const { savedForLater, items } = get();
        const itemToMove = savedForLater.find((i) => i.itemKey === itemKey);
        if (itemToMove) {
          set({
            savedForLater: savedForLater.filter((i) => i.itemKey !== itemKey),
            items: [...items, itemToMove],
          });
        }
      },

      removeSavedItem: (itemKey) => {
        set((state) => ({
          savedForLater: state.savedForLater.filter((i) => i.itemKey !== itemKey),
        }));
      },

      applyPromo: async (code) => {
        const cleanCode = code.trim().toUpperCase();
        if (!cleanCode) {
          return { success: false, message: 'Please enter a promotional code.' };
        }
        try {
          const res = await cartApi.applyPromo(cleanCode);
          const promo = res.cart?.appliedPromo || (res.data as { appliedPromo?: AppliedPromo } | undefined)?.appliedPromo;
          if (res.success && promo && typeof promo.value === 'number') {
            set({
              appliedPromo: {
                code: promo.code || cleanCode,
                discountType: promo.discountType || 'percentage',
                value: promo.value,
                description: (promo as AppliedPromo).description,
              },
            });
            return { success: true, message: res.message || `Promo code ${cleanCode} applied successfully!` };
          }
          return { success: false, message: res.message || 'Invalid promotional code.' };
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Invalid promotional code.';
          return { success: false, message: message || 'Invalid promotional code.' };
        }
      },

      removePromo: () => {
        set({ appliedPromo: null });
      },

      clearCart: () => {
        set({ items: [], appliedPromo: null });
      },

      // Calculation Helpers
      getSubtotal: () => {
        return get().items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      },

      getDiscountAmount: () => {
        const { appliedPromo } = get();
        if (!appliedPromo) return 0;
        const subtotal = get().getSubtotal();
        if (appliedPromo.discountType === 'percentage') {
          return Math.round((subtotal * appliedPromo.value) / 100);
        }
        if (appliedPromo.discountType === 'fixed') {
          return Math.min(subtotal, appliedPromo.value);
        }
        return 0;
      },

      getShippingFee: () => {
        const { appliedPromo } = get();
        const subtotal = get().getSubtotal();
        if (subtotal === 0) return 0;
        if (appliedPromo && appliedPromo.discountType === 'shipping') return 0;
        if (subtotal >= STORE_CONFIG.freeShippingThreshold) return 0; // Complimentary shipping over shared threshold
        return STORE_CONFIG.standardShippingFee; // Standard flat shipping
      },

      getTotal: () => {
        const subtotal = get().getSubtotal();
        if (subtotal === 0) return 0;
        const discount = get().getDiscountAmount();
        const shipping = get().getShippingFee();
        return Math.max(0, subtotal - discount + shipping);
      },

      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: 'velora_cart',
    }
  )
);
