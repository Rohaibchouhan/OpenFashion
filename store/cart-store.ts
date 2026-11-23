'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cartApi } from '@/lib/api/cart';
import { CartItem, AppliedPromo } from '@/types';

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
        const { items } = get();
        // Generate a unique key based on item id + color + size
        const itemKey = `${item.id}-${item.color || 'default'}-${item.size || 'default'}`;
        const existingIndex = items.findIndex((i) => i.itemKey === itemKey);

        if (existingIndex > -1) {
          const updated = [...items];
          const newQty = updated[existingIndex].quantity + (item.quantity || 1);
          const maxStock = updated[existingIndex].stock || 20;
          updated[existingIndex].quantity = Math.min(newQty, maxStock);
          set({ items: updated, isCartOpen: true });
        } else {
          set({
            items: [
              ...items,
              {
                ...item,
                itemKey,
                quantity: item.quantity || 1,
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
          items: state.items.map((item) =>
            item.itemKey === itemKey
              ? { ...item, quantity: Math.min(quantity, item.stock || 50) }
              : item
          ),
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
        try {
          const res = await cartApi.applyPromo(cleanCode);
          if (res.success) {
            set({
              appliedPromo: {
                code: cleanCode,
                discountType: res.cart?.appliedPromo?.discountType || 'percentage',
                value: res.cart?.appliedPromo?.value || 15,
              },
            });
            return { success: true, message: res.message || `Promo code ${cleanCode} applied successfully!` };
          }
          return { success: false, message: res.message || 'Invalid promotional code.' };
        } catch (err: any) {
          return { success: false, message: err.message || 'Invalid promotional code.' };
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
        return 0;
      },

      getShippingFee: () => {
        const { appliedPromo } = get();
        const subtotal = get().getSubtotal();
        if (subtotal === 0) return 0;
        if (appliedPromo && appliedPromo.discountType === 'shipping') return 0;
        if (subtotal >= 250) return 0; // Free shipping over $250
        return 15; // Standard flat shipping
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
