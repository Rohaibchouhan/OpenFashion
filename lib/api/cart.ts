import api from './client';
import { ApiResponse } from '@/types';

export const cartApi = {
  getCart: (shippingMethod = 'standard'): Promise<ApiResponse> =>
    api.get('/cart', { shipping_method: shippingMethod }),

  addItem: (productId: string, color?: string | null, size?: string | null, quantity = 1): Promise<ApiResponse> =>
    api.post('/cart/items', {
      productId,
      color,
      size,
      quantity,
    }),

  updateQuantity: (itemKey: string, quantity: number): Promise<ApiResponse> =>
    api.put(`/cart/items/${encodeURIComponent(itemKey)}`, { quantity }),

  removeItem: (itemKey: string): Promise<ApiResponse> =>
    api.del(`/cart/items/${encodeURIComponent(itemKey)}`),

  clearCart: (): Promise<ApiResponse> => api.del('/cart/clear'),

  applyPromo: (code: string): Promise<ApiResponse> => api.post('/cart/promo', { code }),

  removePromo: (): Promise<ApiResponse> => api.del('/cart/promo'),
};
