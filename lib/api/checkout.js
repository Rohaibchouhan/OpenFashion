import api from './client';

export const checkoutApi = {
  getShippingMethods: () => api.get('/checkout/shipping-methods'),

  processCheckout: (payload) => api.post('/checkout/process', payload),

  getOrders: () => api.get('/orders'),

  getOrder: (orderNumber) => api.get(`/orders/${orderNumber}`),

  trackOrder: (params) => api.post('/orders/track', params),

  submitReturn: (payload) => api.post('/returns', payload),

  getReturn: (returnId) => api.get(`/returns/${returnId}`),
};
