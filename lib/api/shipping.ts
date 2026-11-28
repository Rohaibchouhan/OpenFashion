import api from './client';
import { ApiResponse, AdminShipment, Order, ShippingMethod, ShipmentRecord, ShipmentTrackingEventRecord } from '@/types';

const API_V1_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');

export const shippingApi = {
  // Storefront / Customer / Verified Guest
  getShippingMethods: (params: { subtotal?: number; country?: string } = {}): Promise<ApiResponse<{ shippingMethods: ShippingMethod[] }>> =>
    api.v1Get('/shipping/methods', params),

  getRates: (data: {
    country: string;
    country_code?: string;
    city?: string;
    postal_code?: string;
    subtotal?: number;
    items?: Array<{ quantity?: number; weight_kg?: number }>;
    provider?: 'dhl' | 'manual' | 'sandbox';
  }): Promise<ApiResponse<any>> =>
    api.v1Post('/shipping/rates', data),

  getOrderShipments: (
    orderNumber: string,
    params: { guest_token?: string; email?: string } = {}
  ): Promise<ApiResponse<{ orderNumber: string; orderStatus: string; shipments: ShipmentRecord[] }>> =>
    api.v1Get(`/orders/${encodeURIComponent(orderNumber)}/shipments`, params),

  trackShipment: (
    trackingReference: string,
    params: { guest_token?: string; email?: string } = {}
  ): Promise<ApiResponse<{ shipment: ShipmentRecord }>> =>
    api.v1Get(`/shipments/${encodeURIComponent(trackingReference)}`, params),

  // Admin Shipping Methods
  getAdminShippingMethods: (): Promise<ApiResponse<{ shippingMethods: ShippingMethod[] }>> =>
    api.v1Get('/admin/shipping-methods'),

  createShippingMethod: (data: Record<string, any>): Promise<ApiResponse<{ shippingMethod: ShippingMethod }>> =>
    api.v1Post('/admin/shipping-methods', data),

  updateShippingMethod: (id: number | string, data: Record<string, any>): Promise<ApiResponse<{ shippingMethod: ShippingMethod }>> =>
    api.v1Put(`/admin/shipping-methods/${id}`, data),

  deleteShippingMethod: (id: number | string): Promise<ApiResponse> =>
    api.v1Del(`/admin/shipping-methods/${id}`),

  // Admin Shipments & Fulfillment
  getShipments: (params: Record<string, any> = {}): Promise<ApiResponse<{ shipments: AdminShipment[] }>> =>
    api.v1Get('/admin/shipments', params),

  getEligibleOrders: (): Promise<ApiResponse<{ orders: Array<Order & { remainingQuantities?: Record<string, number> }> }>> =>
    api.v1Get('/admin/shipments/eligible-orders'),

  getShipment: (id: string | number): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Get(`/admin/shipments/${encodeURIComponent(String(id))}`),

  createShipment: (data: {
    order_id: string;
    shipping_method_code?: string;
    provider?: string;
    carrier?: string;
    service?: string;
    tracking_number?: string;
    dispatch_origin?: string;
    weight_kg?: number;
    package_notes?: string;
    notes?: string;
    estimated_delivery?: string;
    initial_status?: string;
    book_with_provider?: boolean;
    idempotency_key?: string;
    items?: Array<{ order_item_id: number; quantity: number }>;
  }): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Post('/admin/shipments', data),

  updateShipment: (
    id: string | number,
    data: {
      carrier?: string;
      service?: string;
      tracking_number?: string;
      tracking_url?: string;
      dispatch_origin?: string;
      weight_kg?: number;
      package_notes?: string;
      notes?: string;
      estimated_delivery?: string;
      status?: string;
      location?: string;
      note?: string;
    }
  ): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Patch(`/admin/shipments/${encodeURIComponent(String(id))}`, data),

  dispatchShipment: (
    id: string | number,
    data: {
      tracking_number?: string;
      tracking_url?: string;
      estimated_delivery?: string;
      location?: string;
      note?: string;
    } = {}
  ): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Post(`/admin/shipments/${encodeURIComponent(String(id))}/dispatch`, data),

  cancelShipment: (
    id: string | number,
    reason?: string
  ): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Post(`/admin/shipments/${encodeURIComponent(String(id))}/cancel`, { reason }),

  getTrackingHistory: (
    id: string | number
  ): Promise<ApiResponse<{ trackingEvents: ShipmentTrackingEventRecord[] }>> =>
    api.v1Get(`/admin/shipments/${encodeURIComponent(String(id))}/tracking`),

  addTrackingEvent: (
    id: string | number,
    data: { status: string; location?: string; description?: string; occurred_at?: string }
  ): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Post(`/admin/shipments/${encodeURIComponent(String(id))}/tracking`, data),

  generateLabel: (id: string | number): Promise<ApiResponse<{ shipment: AdminShipment }>> =>
    api.v1Post(`/admin/shipments/${encodeURIComponent(String(id))}/label`),

  refreshTracking: (id: string | number): Promise<ApiResponse<{ shipment: AdminShipment; addedEvents: number }>> =>
    api.v1Post(`/admin/shipments/${encodeURIComponent(String(id))}/refresh-tracking`),

  downloadLabel: async (id: string | number, filename = `shipment-${id}-label.svg`): Promise<void> => {
    const res = await fetch(`${API_V1_BASE_URL}/admin/shipments/${encodeURIComponent(String(id))}/label`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (!res.ok) {
      throw new Error('Unable to download shipping label.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
