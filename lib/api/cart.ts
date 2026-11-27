import api from './client';
import { ApiResponse } from '@/types';

export const cartApi = {
  getCart: (shippingMethod = 'standard'): Promise<ApiResponse<{ cart: any }>> =>
    api.v1Get('/cart', { shipping_method: shippingMethod }),

  addItem: (
    productId: string,
    color?: string | null,
    size?: string | null,
    quantity = 1,
    variantId?: number | string | null
  ): Promise<ApiResponse<{ cart: any }>> =>
    api.v1Post('/cart/items', {
      product_id: productId,
      ...(variantId ? { variant_id: Number(variantId) } : {}),
      color: color ?? null,
      size: size ?? null,
      quantity,
    }),

  updateQuantity: (itemIdOrKey: string | number, quantity: number): Promise<ApiResponse<{ cart: any }>> =>
    api.v1Put(`/cart/items/${encodeURIComponent(String(itemIdOrKey))}`, { quantity }),

  removeItem: (itemIdOrKey: string | number): Promise<ApiResponse<{ cart: any }>> =>
    api.v1Del(`/cart/items/${encodeURIComponent(String(itemIdOrKey))}`),

  clearCart: (): Promise<ApiResponse<{ cart: any }>> => api.v1Del('/cart'),

  mergeCart: (sessionToken?: string): Promise<ApiResponse<{ cart: any; mergeReport?: any }>> =>
    api.v1Post('/cart/merge', sessionToken ? { session_token: sessionToken } : {}),

  applyPromo: (code: string): Promise<ApiResponse<{ cart: any }>> =>
    api.v1Post('/cart/coupon', { code }),

  removePromo: (): Promise<ApiResponse<{ cart: any }>> => api.v1Del('/cart/coupon'),
};
