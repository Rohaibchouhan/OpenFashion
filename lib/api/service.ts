import api from './client';
import { ApiResponse, AdminReview, ReturnRequest } from '@/types';

export interface CustomerExchangeRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  returnRequestId?: string | null;
  customerName: string;
  quantity: number;
  status: string;
  reason: string;
  customerNotes?: string | null;
  adminNotes?: string | null;
  originalUnitPrice: number;
  replacementUnitPrice: number;
  priceDifference: number;
  priceDifferencePolicyNote?: string | null;
  originalItem: {
    orderItemId?: number | null;
    productId?: string | null;
    variantId?: number | null;
    title?: string | null;
    sku?: string | null;
    color?: string | null;
    size?: string | null;
  };
  replacementItem: {
    productId: string;
    variantId?: number | null;
    title?: string | null;
    sku?: string | null;
    color?: string | null;
    size?: string | null;
    availableStock?: number | null;
  };
  createdAt?: string | null;
}

export interface CustomerNotificationRecord {
  id: string;
  event?: string | null;
  title: string;
  message: string;
  orderNumber?: string | null;
  extra?: Record<string, any>;
  unread: boolean;
  readAt?: string | null;
  timestamp: string;
  createdAt?: string | null;
}

export interface SupportTicketRecord {
  id: number | string;
  ticketReference: string;
  userId?: number | null;
  name: string;
  email: string;
  orderNumber?: string | null;
  subject: string;
  message: string;
  status: string;
  responses: Array<{
    id: string;
    senderType: 'customer' | 'staff';
    senderName: string;
    message: string;
    createdAt: string;
  }>;
  resolvedAt?: string | null;
  createdAt?: string | null;
}

export const serviceApi = {
  // Customer Returns
  getMyReturns: (): Promise<ApiResponse<{ returns: ReturnRequest[] }>> =>
    api.v1Get('/returns'),
  createReturn: (data: Record<string, any> | FormData): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Post('/returns', data),
  getReturn: (id: string): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Get(`/returns/${encodeURIComponent(id)}`),
  cancelReturn: (id: string, reason?: string): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Post(`/returns/${encodeURIComponent(id)}/cancel`, { reason }),

  // Customer Exchanges
  getMyExchanges: (): Promise<ApiResponse<{ exchanges: CustomerExchangeRecord[] }>> =>
    api.v1Get('/exchanges'),
  createExchange: (data: Record<string, any>): Promise<ApiResponse<{ exchange: CustomerExchangeRecord }>> =>
    api.v1Post('/exchanges', data),

  // Product Reviews
  getProductReviews: (slug: string): Promise<ApiResponse<{ stats: { averageRating: number; totalReviews: number }; reviews: any[] }>> =>
    api.v1Get(`/products/${encodeURIComponent(slug)}/reviews`),
  getMyReviews: (): Promise<ApiResponse<{ reviews: any[] }>> =>
    api.v1Get('/reviews/mine'),
  submitProductReview: (slug: string, data: Record<string, any> | FormData): Promise<ApiResponse<{ review: any }>> =>
    api.v1Post(`/products/${encodeURIComponent(slug)}/reviews`, data),
  updateReview: (id: number | string, data: Record<string, any>): Promise<ApiResponse<{ review: any }>> =>
    api.v1Put(`/reviews/${id}`, data),
  deleteReview: (id: number | string): Promise<ApiResponse> =>
    api.v1Del(`/reviews/${id}`),

  // Notifications
  getNotifications: (): Promise<ApiResponse<{ notifications: CustomerNotificationRecord[]; unreadCount: number }>> =>
    api.v1Get('/notifications'),
  markNotificationRead: (id: string): Promise<ApiResponse> =>
    api.v1Patch(`/notifications/${encodeURIComponent(id)}/read`, {}),
  markAllNotificationsRead: (): Promise<ApiResponse> =>
    api.v1Patch('/notifications/read-all', {}),

  // Customer Support
  getMySupportRequests: (): Promise<ApiResponse<{ supportRequests: SupportTicketRecord[] }>> =>
    api.v1Get('/support-requests'),
  createSupportRequest: (data: {
    name: string;
    email: string;
    order_number?: string;
    subject: string;
    message: string;
  }): Promise<ApiResponse<{ supportRequest: SupportTicketRecord }>> =>
    api.v1Post('/support-requests', data),
  replySupportRequest: (id: number | string, message: string): Promise<ApiResponse<{ supportRequest: SupportTicketRecord }>> =>
    api.v1Post(`/support-requests/${encodeURIComponent(String(id))}/reply`, { message }),

  // Admin Returns & Inspection & Refunds
  getAdminReturns: (params: Record<string, any> = {}): Promise<ApiResponse<{ returns: ReturnRequest[] }>> =>
    api.v1Get('/admin/returns', params),
  getAdminReturn: (id: string): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Get(`/admin/returns/${encodeURIComponent(id)}`),
  updateAdminReturnStatus: (id: string, data: Record<string, any>): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Patch(`/admin/returns/${encodeURIComponent(id)}/status`, data),
  inspectAdminReturn: (id: string, data: {
    inspection_outcome: string;
    inspection_notes?: string;
    restock?: boolean;
    accept_return?: boolean;
  }): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Post(`/admin/returns/${encodeURIComponent(id)}/inspection`, data),
  refundAdminReturn: (id: string, data: {
    amount?: number;
    reason?: string;
    idempotency_key?: string;
  } = {}): Promise<ApiResponse<{ return: ReturnRequest }>> =>
    api.v1Post(`/admin/returns/${encodeURIComponent(id)}/refund`, data),

  // Admin Exchanges
  getAdminExchanges: (params: Record<string, any> = {}): Promise<ApiResponse<{ exchanges: CustomerExchangeRecord[] }>> =>
    api.v1Get('/admin/exchanges', params),
  updateAdminExchangeStatus: (id: string, status: string, admin_notes?: string): Promise<ApiResponse<{ exchange: CustomerExchangeRecord }>> =>
    api.v1Patch(`/admin/exchanges/${encodeURIComponent(id)}/status`, { status, ...(admin_notes ? { admin_notes } : {}) }),

  // Admin Reviews Moderation
  getAdminReviews: (params: Record<string, any> = {}): Promise<ApiResponse<{ reviews: AdminReview[] }>> =>
    api.v1Get('/admin/reviews', params),
  moderateAdminReview: (id: number | string, status: string, note?: string): Promise<ApiResponse<{ review: AdminReview }>> =>
    api.v1Patch(`/admin/reviews/${id}/moderation`, { status, ...(note ? { note } : {}) }),
  deleteAdminReview: (id: number | string): Promise<ApiResponse> =>
    api.v1Del(`/admin/reviews/${id}`),

  // Admin Support
  getAdminSupportRequests: (params: Record<string, any> = {}): Promise<ApiResponse<{ supportRequests: SupportTicketRecord[] }>> =>
    api.v1Get('/admin/support-requests', params),
  replyAdminSupportRequest: (id: number | string, message: string, status?: string): Promise<ApiResponse<{ supportRequest: SupportTicketRecord }>> =>
    api.v1Post(`/admin/support-requests/${encodeURIComponent(String(id))}/reply`, { message, ...(status ? { status } : {}) }),
};
