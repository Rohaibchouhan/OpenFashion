import api from './client';
import { ApiResponse, ShippingMethod, Order } from '@/types';

export const checkoutApi = {
  getShippingMethods: (): Promise<ApiResponse<ShippingMethod[]>> =>
    api.get('/checkout/shipping-methods'),

  processCheckout: (payload: Record<string, any>): Promise<ApiResponse<{ order: Order }>> =>
    api.post('/checkout/process', payload),

  getOrders: (): Promise<ApiResponse<Order[]>> => api.get('/orders'),

  getOrder: (orderNumber: string): Promise<ApiResponse<Order>> =>
    api.get(`/orders/${orderNumber}`),

  trackOrder: (params: { orderNumber: string; email: string }): Promise<ApiResponse<Order>> =>
    api.post('/orders/track', params),

  submitReturn: (payload: Record<string, any>): Promise<ApiResponse> =>
    api.post('/returns', payload),

  getReturn: (returnId: string): Promise<ApiResponse> =>
    api.get(`/returns/${returnId}`),
};
