import api from './client';
import { ApiResponse, ShippingMethod, Order, PaymentRecord } from '@/types';

export const checkoutApi = {
  getShippingMethods: (): Promise<ApiResponse<{ shippingMethods: ShippingMethod[] }>> =>
    api.v1Get('/checkout/shipping-methods'),

  validateCheckout: (payload: {
    shipping_method?: string;
    promo_code?: string;
  } = {}): Promise<ApiResponse<{ valid: boolean; summary: any; priceChanges?: any[]; unavailableItems?: any[]; promoWarning?: string | null }>> =>
    api.v1Post('/checkout/validate', payload),

  getSummary: (payload: {
    shipping_method?: string;
    promo_code?: string;
  } = {}): Promise<ApiResponse<{ valid: boolean; summary: any; priceChanges?: any[]; unavailableItems?: any[]; promoWarning?: string | null }>> =>
    api.v1Post('/checkout/summary', payload),

  processCheckout: (payload: Record<string, any>): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Post('/checkout', payload),

  cancelCheckout: (
    orderNumber: string,
    payload: { email?: string; reason?: string } = {}
  ): Promise<ApiResponse> =>
    api.v1Post(`/checkout/${encodeURIComponent(orderNumber)}/cancel`, payload),

  // Phase 6 Payments & Customer Orders (v1 endpoints)
  createPayment: (payload: {
    order_number: string;
    provider?: 'stripe' | 'sandbox';
    idempotency_key?: string;
    guest_token?: string;
    email?: string;
  }): Promise<ApiResponse<{ payment: PaymentRecord; checkoutUrl?: string | null; clientToken?: string | null }>> =>
    api.v1Post('/payments/create', payload),

  getPaymentStatus: (
    paymentReference: string,
    params: { reconcile?: number | boolean; guest_token?: string; email?: string } = {}
  ): Promise<ApiResponse<{
    payment: PaymentRecord;
    order: { orderNumber: string; status: string; paymentStatus: string; total: number; currency: string };
  }>> => api.v1Get(`/payments/${encodeURIComponent(paymentReference)}`, params),

  getOrders: (params: Record<string, any> = {}): Promise<ApiResponse<{ orders: Order[] }>> =>
    api.v1Get('/orders', params),

  getOrder: (
    orderNumber: string,
    params: { guest_token?: string; email?: string } = {}
  ): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Get(`/orders/${encodeURIComponent(orderNumber)}`, params),

  cancelOrder: (
    orderNumber: string,
    payload: { reason?: string; guest_token?: string; email?: string } = {}
  ): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Post(`/orders/${encodeURIComponent(orderNumber)}/cancel`, payload),

  retryPayment: (
    orderNumber: string,
    payload: { provider?: 'stripe' | 'sandbox'; guest_token?: string; email?: string; idempotency_key?: string } = {}
  ): Promise<ApiResponse<{ payment: PaymentRecord; checkoutUrl?: string | null; clientToken?: string | null }>> =>
    api.v1Post(`/orders/${encodeURIComponent(orderNumber)}/payment/retry`, payload),

  trackOrder: (params: { orderNumber: string; email: string }): Promise<ApiResponse<Order>> =>
    api.post('/orders/track', params),

  submitReturn: (payload: Record<string, any>): Promise<ApiResponse> =>
    api.post('/returns', payload),

  getReturn: (returnId: string): Promise<ApiResponse> =>
    api.get(`/returns/${returnId}`),
};
