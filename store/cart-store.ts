'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '@/lib/api/client';
import { cartApi } from '@/lib/api/cart';
import {
  AppliedPromo,
  CartItem,
  CartPriceChange,
  CartUnavailableItem,
} from '@/types';
import { STORE_CONFIG } from '@/lib/config/store-config';

interface ServerCartPayload {
  sessionToken?: string;
  items?: Array<{
    id: number;
    productId: string;
    variantId?: number | null;
    itemKey: string;
    name: string;
    slug?: string;
    sku?: string;
    color?: string | null;
    size?: string | null;
    price: number;
    originalPrice?: number;
    total?: number;
    quantity: number;
    stock?: number;
    availableStock?: number;
    isAvailable?: boolean;
    image?: string;
  }>;
  subtotal?: number;
  discount?: number;
  appliedPromo?: AppliedPromo | null;
  promoWarning?: string | null;
  shipping?: number;
  tax?: number;
  total?: number;
  currency?: string;
  priceChanges?: CartPriceChange[];
  unavailableItems?: CartUnavailableItem[];
}

function mapServerCart(serverCart: ServerCartPayload) {
  if (serverCart.sessionToken) {
    api.setSessionToken(serverCart.sessionToken);
  }

  const mappedItems: CartItem[] = (serverCart.items || []).map((it) => ({
    id: it.productId,
    backendId: it.id,
    productId: it.productId,
    variantId: it.variantId ?? null,
    itemKey: it.itemKey,
    slug: it.slug,
    name: it.name,
    price: it.price,
    originalPrice: it.originalPrice,
    total: it.total,
    image: it.image || '',
    color: it.color ?? undefined,
    size: it.size ?? undefined,
    sku: it.sku,
    quantity: it.quantity,
    stock: it.availableStock ?? it.stock,
    isAvailable: it.isAvailable ?? true,
  }));

  return {
    items: mappedItems,
    appliedPromo: serverCart.appliedPromo || null,
    serverSubtotal: typeof serverCart.subtotal === 'number' ? serverCart.subtotal : null,
    serverDiscount: typeof serverCart.discount === 'number' ? serverCart.discount : null,
    serverShipping: typeof serverCart.shipping === 'number' ? serverCart.shipping : null,
    serverTax: typeof serverCart.tax === 'number' ? serverCart.tax : null,
    serverTotal: typeof serverCart.total === 'number' ? serverCart.total : null,
    currency: serverCart.currency || 'USD',
    priceChanges: serverCart.priceChanges || [],
    unavailableItems: serverCart.unavailableItems || [],
    cartError: serverCart.promoWarning || null,
    hasHydratedServerCart: true,
  };
}

function isNetworkOfflineError(err: any): boolean {
  return err?.status === undefined;
}

export interface CartStore {
  items: CartItem[];
  isCartOpen: boolean;
  appliedPromo: AppliedPromo | null;
  savedForLater: CartItem[];

  serverSubtotal: number | null;
  serverDiscount: number | null;
  serverShipping: number | null;
  serverTax: number | null;
  serverTotal: number | null;
  currency: string;
  priceChanges: CartPriceChange[];
  unavailableItems: CartUnavailableItem[];
  cartError: string | null;
  isSyncing: boolean;
  hasHydratedServerCart: boolean;

  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  clearCartError: () => void;

  hydrateCart: (shippingMethod?: string) => Promise<void>;
  mergeGuestCart: () => Promise<void>;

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

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      isCartOpen: false,
      appliedPromo: null,
      savedForLater: [],

      serverSubtotal: null,
      serverDiscount: null,
      serverShipping: null,
      serverTax: null,
      serverTotal: null,
      currency: 'USD',
      priceChanges: [],
      unavailableItems: [],
      cartError: null,
      isSyncing: false,
      hasHydratedServerCart: false,

      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      toggleCart: () => set((state) => ({ isCartOpen: !state.isCartOpen })),
      clearCartError: () => set({ cartError: null }),

      hydrateCart: async (shippingMethod = 'standard') => {
        set({ isSyncing: true });
        try {
          const res = await cartApi.getCart(shippingMethod);
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set({
              ...mapServerCart(serverCart),
              isSyncing: false,
            });
            return;
          }
        } catch {
          // Offline or backend unavailable -> keep local fallback silently
        }
        set({ isSyncing: false });
      },

      mergeGuestCart: async () => {
        try {
          const res = await cartApi.mergeCart(api.getSessionToken());
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set(mapServerCart(serverCart));
          }
        } catch {
          // Ignore when unauthenticated or offline
        }
      },

      addItem: async (item) => {
        if (item.stock !== undefined && item.stock <= 0) {
          set({ cartError: 'This selection is currently out of stock.' });
          return false;
        }

        set({ isSyncing: true, cartError: null });
        const productId = String(item.productId || item.id);
        const variantId = item.variantId && typeof item.variantId === 'number' ? item.variantId : null;

        try {
          const res = await cartApi.addItem(
            productId,
            item.color ?? null,
            item.size ?? null,
            item.quantity || 1,
            variantId
          );
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set({
              ...mapServerCart(serverCart),
              isCartOpen: true,
              isSyncing: false,
            });
            return true;
          }
        } catch (err: any) {
          if (!isNetworkOfflineError(err)) {
            set({
              isSyncing: false,
              cartError: err?.message || 'Unable to add this item to your bag.',
            });
            return false;
          }
        }

        // Offline local dev fallback
        const { items } = get();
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
          set({
            items: updated,
            isCartOpen: true,
            isSyncing: false,
            serverSubtotal: null,
            serverDiscount: null,
            serverShipping: null,
            serverTax: null,
            serverTotal: null,
          });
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
            isSyncing: false,
            serverSubtotal: null,
            serverDiscount: null,
            serverShipping: null,
            serverTax: null,
            serverTotal: null,
          });
        }
        return true;
      },

      updateQuantity: async (itemKey, quantity) => {
        if (quantity <= 0) {
          await get().removeItem(itemKey);
          return;
        }

        const target = get().items.find((i) => i.itemKey === itemKey || i.id === itemKey);
        const identifier = target?.backendId ?? target?.itemKey ?? itemKey;

        set({ isSyncing: true, cartError: null });
        try {
          const res = await cartApi.updateQuantity(identifier, quantity);
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set({
              ...mapServerCart(serverCart),
              isSyncing: false,
            });
            return;
          }
        } catch (err: any) {
          if (!isNetworkOfflineError(err)) {
            set({
              isSyncing: false,
              cartError: err?.message || 'Unable to update item quantity.',
            });
            return;
          }
        }

        // Offline fallback
        set((state) => ({
          isSyncing: false,
          serverSubtotal: null,
          serverDiscount: null,
          serverShipping: null,
          serverTax: null,
          serverTotal: null,
          items: state.items.map((item) => {
            if (item.itemKey !== itemKey && item.id !== itemKey) return item;
            const maxStock = item.stock !== undefined ? item.stock : 50;
            if (maxStock <= 0) return item;
            return { ...item, quantity: Math.min(quantity, maxStock) };
          }),
        }));
      },

      removeItem: async (itemKey) => {
        const target = get().items.find((i) => i.itemKey === itemKey || i.id === itemKey);
        const identifier = target?.backendId ?? target?.itemKey ?? itemKey;

        set({ isSyncing: true, cartError: null });
        try {
          const res = await cartApi.removeItem(identifier);
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set({
              ...mapServerCart(serverCart),
              isSyncing: false,
            });
            return;
          }
        } catch (err: any) {
          if (!isNetworkOfflineError(err)) {
            set({ isSyncing: false, cartError: err?.message || 'Unable to remove item.' });
            return;
          }
        }

        set((state) => ({
          isSyncing: false,
          serverSubtotal: null,
          serverDiscount: null,
          serverShipping: null,
          serverTax: null,
          serverTotal: null,
          items: state.items.filter((item) => item.itemKey !== itemKey && item.id !== itemKey),
        }));
      },

      saveForLater: (itemKey) => {
        const { items, savedForLater } = get();
        const itemToSave = items.find((i) => i.itemKey === itemKey || i.id === itemKey);
        if (itemToSave) {
          set({ savedForLater: [...savedForLater, itemToSave] });
          void get().removeItem(itemKey);
        }
      },

      moveToCart: (itemKey) => {
        const { savedForLater } = get();
        const itemToMove = savedForLater.find((i) => i.itemKey === itemKey || i.id === itemKey);
        if (itemToMove) {
          set({
            savedForLater: savedForLater.filter((i) => i.itemKey !== itemKey && i.id !== itemKey),
          });
          void get().addItem(itemToMove);
        }
      },

      removeSavedItem: (itemKey) => {
        set((state) => ({
          savedForLater: state.savedForLater.filter((i) => i.itemKey !== itemKey && i.id !== itemKey),
        }));
      },

      applyPromo: async (code) => {
        const cleanCode = code.trim().toUpperCase();
        if (!cleanCode) {
          return { success: false, message: 'Please enter a promotional code.' };
        }
        try {
          const res = await cartApi.applyPromo(cleanCode);
          const serverCart = (res.data?.cart || res.cart) as ServerCartPayload | undefined;
          const promo = serverCart?.appliedPromo;
          if (res.success && serverCart) {
            set(mapServerCart(serverCart));
            return {
              success: true,
              message: res.message || `Promo code ${promo?.code || cleanCode} applied successfully!`,
            };
          }
          return { success: false, message: res.message || 'Invalid promotional code.' };
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Invalid promotional code.';
          return { success: false, message: message || 'Invalid promotional code.' };
        }
      },

      removePromo: async () => {
        try {
          const res = await cartApi.removePromo();
          const serverCart = res?.data?.cart as ServerCartPayload | undefined;
          if (serverCart) {
            set(mapServerCart(serverCart));
            return;
          }
        } catch {
          // Fall back to local clear
        }
        set({
          appliedPromo: null,
          serverDiscount: null,
          serverTotal: null,
        });
      },

      clearCart: async (skipServerSync = false) => {
        if (!skipServerSync) {
          try {
            await cartApi.clearCart();
          } catch {
            // Preserve local clear on network failure
          }
        }
        set({
          items: [],
          appliedPromo: null,
          serverSubtotal: 0,
          serverDiscount: 0,
          serverShipping: 0,
          serverTax: 0,
          serverTotal: 0,
          priceChanges: [],
          unavailableItems: [],
          cartError: null,
        });
      },

      getSubtotal: () => {
        const { serverSubtotal, hasHydratedServerCart, items } = get();
        if (hasHydratedServerCart && serverSubtotal !== null) {
          return serverSubtotal;
        }
        return +items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2);
      },

      getDiscountAmount: () => {
        const { serverDiscount, hasHydratedServerCart, appliedPromo } = get();
        if (hasHydratedServerCart && serverDiscount !== null) {
          return serverDiscount;
        }
        if (!appliedPromo) return 0;
        const subtotal = get().getSubtotal();
        if (appliedPromo.discountType === 'percentage') {
          return +((subtotal * appliedPromo.value) / 100).toFixed(2);
        }
        if (appliedPromo.discountType === 'fixed') {
          return Math.min(subtotal, appliedPromo.value);
        }
        return 0;
      },

      getShippingFee: () => {
        const { serverShipping, hasHydratedServerCart, appliedPromo } = get();
        if (hasHydratedServerCart && serverShipping !== null) {
          return serverShipping;
        }
        const subtotal = get().getSubtotal();
        if (subtotal === 0) return 0;
        if (appliedPromo && appliedPromo.discountType === 'shipping') return 0;
        if (subtotal >= STORE_CONFIG.freeShippingThreshold) return 0;
        return STORE_CONFIG.standardShippingFee;
      },

      getTaxAmount: () => {
        const { serverTax, hasHydratedServerCart } = get();
        if (hasHydratedServerCart && serverTax !== null) {
          return serverTax;
        }
        return 0;
      },

      getTotal: () => {
        const { serverTotal, hasHydratedServerCart } = get();
        if (hasHydratedServerCart && serverTotal !== null) {
          return serverTotal;
        }
        const subtotal = get().getSubtotal();
        if (subtotal === 0) return 0;
        const discount = get().getDiscountAmount();
        const shipping = get().getShippingFee();
        const tax = get().getTaxAmount();
        return Math.max(0, +(subtotal - discount + shipping + tax).toFixed(2));
      },

      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: 'velora_cart',
      partialize: (state) => ({
        items: state.items,
        appliedPromo: state.appliedPromo,
        savedForLater: state.savedForLater,
      }),
    }
  )
);
