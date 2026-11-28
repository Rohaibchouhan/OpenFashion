import api from './client';
import {
  ApiResponse,
  Product,
  Order,
  PaymentRecord,
  RefundRecord,
  BackendInventoryRecord,
  InventoryMovementRecord,
  InventoryAlertRecord,
  InventoryValuation,
  ReturnRequest,
  User,
  Customer,
  Promotion,
  ProductCategory,
  UserRoleDefinition,
  RolePermissionMap,
} from '@/types';

export const adminApi = {
  getOverview: (): Promise<ApiResponse> => api.v1Get('/admin/dashboard'),
  getSettings: (): Promise<ApiResponse> => api.v1Get('/admin/settings'),
  updateSettings: (data: Record<string, any>): Promise<ApiResponse> => api.v1Put('/admin/settings', data),

  // Products (Phase 3 v1 endpoints)
  getProducts: (params: Record<string, any> = {}): Promise<ApiResponse<{ products: Product[] }>> =>
    api.v1Get('/admin/products', params),
  createProduct: (data: Record<string, any>): Promise<ApiResponse<{ product: Product }>> =>
    api.v1Post('/admin/products', data),
  getProduct: (id: string): Promise<ApiResponse<{ product: Product }>> =>
    api.v1Get(`/admin/products/${encodeURIComponent(id)}`),
  updateProduct: (id: string, data: Record<string, any>): Promise<ApiResponse<{ product: Product }>> =>
    api.v1Put(`/admin/products/${encodeURIComponent(id)}`, data),
  archiveProduct: (id: string): Promise<ApiResponse> =>
    api.v1Del(`/admin/products/${encodeURIComponent(id)}`),
  publishProduct: (id: string): Promise<ApiResponse<{ product: Product }>> =>
    api.v1Post(`/admin/products/${encodeURIComponent(id)}/publish`),
  toggleProductFlags: (id: string, data: Record<string, any>): Promise<ApiResponse<{ product: Product }>> =>
    api.v1Patch(`/admin/products/${encodeURIComponent(id)}/flags`, data),
  uploadProductImage: (id: string, formData: FormData): Promise<ApiResponse<{ image: { id: number; url: string } }>> =>
    api.v1Post(`/admin/products/${encodeURIComponent(id)}/images`, formData),
  deleteProductImage: (id: string, imageId: number | string): Promise<ApiResponse> =>
    api.v1Del(`/admin/products/${encodeURIComponent(id)}/images/${imageId}`),

  // Inventory (Phase 4 v1 endpoints)
  getInventory: (params: Record<string, any> = {}): Promise<ApiResponse<{ items: BackendInventoryRecord[] }>> =>
    api.v1Get('/admin/inventory', params),
  getInventorySummary: (): Promise<ApiResponse<{ summary: InventoryValuation; activeAlerts: InventoryAlertRecord[] }>> =>
    api.v1Get('/admin/inventory/summary'),
  getLowStockInventory: (params: Record<string, any> = {}): Promise<ApiResponse<{ items: BackendInventoryRecord[] }>> =>
    api.v1Get('/admin/inventory/low-stock', params),
  getOutOfStockInventory: (params: Record<string, any> = {}): Promise<ApiResponse<{ items: BackendInventoryRecord[] }>> =>
    api.v1Get('/admin/inventory/out-of-stock', params),
  getInventoryItem: (id: string | number): Promise<ApiResponse<{ item: BackendInventoryRecord; movements: InventoryMovementRecord[]; activeAlert: InventoryAlertRecord | null }>> =>
    api.v1Get(`/admin/inventory/${id}`),
  getInventoryMovements: (id: string | number, params: Record<string, any> = {}): Promise<ApiResponse<{ movements: InventoryMovementRecord[] }>> =>
    api.v1Get(`/admin/inventory/${id}/movements`, params),
  getAllInventoryMovements: (params: Record<string, any> = {}): Promise<ApiResponse<{ movements: InventoryMovementRecord[] }>> =>
    api.v1Get('/admin/inventory/movements', params),
  adjustInventory: (
    id: string | number,
    data: { adjustment_type: 'manual_addition' | 'manual_reduction' | 'stock_correction'; quantity: number; reason: string; notes?: string }
  ): Promise<ApiResponse<{ item: BackendInventoryRecord }>> =>
    api.v1Post(`/admin/inventory/${id}/adjustments`, data),
  receiveInventory: (
    id: string | number,
    data: { quantity: number; reason?: string; reference_id?: string; notes?: string }
  ): Promise<ApiResponse<{ item: BackendInventoryRecord }>> =>
    api.v1Post(`/admin/inventory/${id}/receive`, data),
  damageInventory: (
    id: string | number,
    data: { damage_type?: 'damaged' | 'lost' | 'write_off'; quantity: number; reason: string; notes?: string }
  ): Promise<ApiResponse<{ item: BackendInventoryRecord }>> =>
    api.v1Post(`/admin/inventory/${id}/damage`, data),
  updateInventoryThresholds: (
    id: string | number,
    data: {
      low_stock_threshold?: number;
      critical_stock_threshold?: number;
      reorder_point?: number;
      warehouse_location?: string | null;
      incoming_stock?: number;
    }
  ): Promise<ApiResponse<{ item: BackendInventoryRecord }>> =>
    api.v1Patch(`/admin/inventory/${id}/thresholds`, data),

  // Orders & Refunds (Phase 6 v1 endpoints)
  getOrders: (params: Record<string, any> = {}): Promise<ApiResponse<{ orders: Order[] }>> =>
    api.v1Get('/admin/orders', params),
  getOrder: (id: string): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Get(`/admin/orders/${encodeURIComponent(id)}`),
  updateOrderStatus: (
    id: string,
    status: string,
    notes?: string,
    trackingNumber?: string
  ): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Patch(`/admin/orders/${encodeURIComponent(id)}/status`, {
      status,
      ...(notes ? { notes } : {}),
      ...(trackingNumber ? { tracking_number: trackingNumber } : {}),
    }),
  cancelOrder: (id: string, reason?: string): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Patch(`/admin/orders/${encodeURIComponent(id)}/status`, {
      status: 'Cancelled',
      notes: reason || 'Cancelled by administrator',
    }),
  addOrderNote: (id: string, note: string): Promise<ApiResponse<{ order: Order }>> =>
    api.v1Post(`/admin/orders/${encodeURIComponent(id)}/notes`, { note }),
  getOrderPayments: (
    id: string
  ): Promise<ApiResponse<{ payments: PaymentRecord[]; refunds: RefundRecord[]; refundableBalance: number }>> =>
    api.v1Get(`/admin/orders/${encodeURIComponent(id)}/payments`),
  issueRefund: (
    id: string,
    data: { amount: number; reason: string; idempotency_key?: string; payment_id?: number }
  ): Promise<ApiResponse<{ refund: RefundRecord; order: Order }>> =>
    api.v1Post(`/admin/orders/${encodeURIComponent(id)}/refunds`, data),
  getRefunds: (params: Record<string, any> = {}): Promise<ApiResponse<{ refunds: RefundRecord[] }>> =>
    api.v1Get('/admin/refunds', params),

  // Returns
  getReturns: (params: Record<string, any> = {}): Promise<ApiResponse<ReturnRequest[]>> =>
    api.get('/admin/returns', params),
  getReturn: (id: string): Promise<ApiResponse<ReturnRequest>> =>
    api.get(`/admin/returns/${id}`),
  updateReturnStatus: (id: string, status: string, inspectionNotes?: string, restock = false): Promise<ApiResponse> =>
    api.put(`/admin/returns/${id}/status`, { status, inspectionNotes, restock }),

  // Users & Roles (Phase 2 v1 endpoints)
  getUsers: (params: Record<string, any> = {}): Promise<ApiResponse<{ users: User[]; stats?: Record<string, number> }>> =>
    api.v1Get('/admin/users', params),
  getUser: (id: string | number): Promise<ApiResponse<{ user: User }>> =>
    api.v1Get(`/admin/users/${id}`),
  createUser: (data: Record<string, any>): Promise<ApiResponse<{ user: User }>> =>
    api.v1Post('/admin/users', data),
  updateUser: (id: string | number, data: Record<string, any>): Promise<ApiResponse<{ user: User }>> =>
    api.v1Put(`/admin/users/${id}`, data),
  updateUserStatus: (id: string | number, status: 'Active' | 'Inactive' | 'Suspended'): Promise<ApiResponse<{ user: User; status: string }>> =>
    api.v1Patch(`/admin/users/${id}/status`, { status }),
  updateUserRoles: (id: string | number, roleIds: number[]): Promise<ApiResponse<{ user: User }>> =>
    api.v1Put(`/admin/users/${id}/roles`, { role_ids: roleIds }),
  updateUserPermissions: (id: string | number, permissions: RolePermissionMap): Promise<ApiResponse<{ user: User }>> =>
    api.v1Put(`/admin/users/${id}/permissions`, { permissions }),
  deleteUser: (id: string | number): Promise<ApiResponse> =>
    api.v1Del(`/admin/users/${id}`),

  getRoles: (): Promise<ApiResponse<{ roles: UserRoleDefinition[] }>> =>
    api.v1Get('/admin/roles'),
  createRole: (data: Record<string, any>): Promise<ApiResponse<{ role: UserRoleDefinition }>> =>
    api.v1Post('/admin/roles', data),
  updateRole: (id: string | number, data: Record<string, any>): Promise<ApiResponse<{ role: UserRoleDefinition }>> =>
    api.v1Put(`/admin/roles/${id}`, data),
  deleteRole: (id: string | number): Promise<ApiResponse> =>
    api.v1Del(`/admin/roles/${id}`),
  getPermissions: (): Promise<ApiResponse> =>
    api.v1Get('/admin/permissions'),

  getCustomers: (params: Record<string, any> = {}): Promise<ApiResponse<{ customers: Customer[]; summary?: Record<string, number> }>> =>
    api.v1Get('/admin/customers', params),
  getCustomer: (id: string | number): Promise<ApiResponse<{ customer: Customer; returns?: ReturnRequest[]; exchanges?: any[] }>> =>
    api.v1Get(`/admin/customers/${id}`),
  updateCustomer: (
    id: string | number,
    data: { name?: string; phone?: string; membership_tier?: 'Regular' | 'VIP'; gender_preference?: string; notes?: string }
  ): Promise<ApiResponse<{ customer: Customer }>> =>
    api.v1Put(`/admin/customers/${id}`, data),
  updateCustomerStatus: (
    id: string | number,
    status: 'Active' | 'Inactive' | 'Suspended',
    reason?: string
  ): Promise<ApiResponse<{ customer: Customer; status: string }>> =>
    api.v1Patch(`/admin/customers/${id}/status`, { status, ...(reason ? { reason } : {}) }),
  getCustomerOrders: (id: string | number, params: Record<string, any> = {}): Promise<ApiResponse<{ orders: Order[] }>> =>
    api.v1Get(`/admin/customers/${id}/orders`, params),
  getCustomerAddresses: (id: string | number): Promise<ApiResponse<{ addresses: any[] }>> =>
    api.v1Get(`/admin/customers/${id}/addresses`),

  // Analytics (Phase 12 v1 endpoints)
  getAnalyticsOverview: (params: Record<string, any> = {}): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/overview', params),
  getAnalyticsSales: (params: Record<string, any> = {}): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/sales', params),
  getAnalyticsOrders: (params: Record<string, any> = {}): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/orders', params),
  getAnalyticsProducts: (params: Record<string, any> = {}): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/products', params),
  getAnalyticsCustomers: (params: Record<string, any> = {}): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/customers', params),
  getAnalyticsInventory: (): Promise<ApiResponse<any>> =>
    api.v1Get('/admin/analytics/inventory'),

  // Activity Logs (Phase 12 v1 endpoints)
  getActivityLogs: (params: Record<string, any> = {}): Promise<ApiResponse<{ logs: any[] }>> =>
    api.v1Get('/admin/activity-logs', params),
  getActivityLog: (id: string | number): Promise<ApiResponse<{ log: any }>> =>
    api.v1Get(`/admin/activity-logs/${id}`),

  // Categories (Phase 3 v1 endpoints)
  getCategories: (): Promise<ApiResponse<{ categories: ProductCategory[] }>> =>
    api.v1Get('/admin/categories'),
  createCategory: (data: Record<string, any> | FormData): Promise<ApiResponse<{ category: ProductCategory }>> =>
    api.v1Post('/admin/categories', data),
  updateCategory: (id: string, data: Record<string, any> | FormData): Promise<ApiResponse<{ category: ProductCategory }>> =>
    data instanceof FormData
      ? api.v1Post(`/admin/categories/${encodeURIComponent(id)}?_method=PUT`, data)
      : api.v1Put(`/admin/categories/${encodeURIComponent(id)}`, data),
  deleteCategory: (id: string): Promise<ApiResponse> =>
    api.v1Del(`/admin/categories/${encodeURIComponent(id)}`),

  // Promotions (v1 endpoints with RBAC permissions)
  getPromotions: (): Promise<ApiResponse<{ promotions: Promotion[] }>> =>
    api.v1Get('/admin/promotions'),
  createPromotion: (data: Record<string, any>): Promise<ApiResponse<{ promotion: Promotion }>> =>
    api.v1Post('/admin/promotions', data),
  updatePromotion: (id: string, data: Record<string, any>): Promise<ApiResponse<{ promotion: Promotion }>> =>
    api.v1Put(`/admin/promotions/${encodeURIComponent(id)}`, data),
  togglePromotion: (id: string): Promise<ApiResponse<{ promotion: Promotion }>> =>
    api.v1Patch(`/admin/promotions/${encodeURIComponent(id)}/toggle`, {}),
  deletePromotion: (id: string): Promise<ApiResponse> =>
    api.v1Del(`/admin/promotions/${encodeURIComponent(id)}`),
};
