import api from './client';

export const cartApi = {
  getCart: (shippingMethod = 'standard') => api.get('/cart', { shipping_method: shippingMethod }),

  addItem: (productId, color, size, quantity = 1) =>
    api.post('/cart/items', {
      productId,
      color,
      size,
      quantity,
    }),

  updateQuantity: (itemKey, quantity) =>
    api.put(`/cart/items/${encodeURIComponent(itemKey)}`, { quantity }),

  removeItem: (itemKey) =>
    api.del(`/cart/items/${encodeURIComponent(itemKey)}`),

  clearCart: () => api.del('/cart/clear'),

  applyPromo: (code) => api.post('/cart/promo', { code }),

  removePromo: () => api.del('/cart/promo'),
};
