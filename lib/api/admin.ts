import api from './client';
import { ApiResponse, Product, Order, AdminInventoryItem, ReturnRequest, User, Customer, Promotion, ProductCategory } from '@/types';

export const adminApi = {
  getOverview: (): Promise<ApiResponse> => api.get('/admin/overview'),

  // Products
  getProducts: (params: Record<string, any> = {}): Promise<ApiResponse<Product[]>> =>
    api.get('/admin/products', params),
  createProduct: (data: Partial<Product>): Promise<ApiResponse<Product>> =>
    api.post('/admin/products', data),
  getProduct: (id: string): Promise<ApiResponse<Product>> =>
    api.get(`/admin/products/${id}`),
  updateProduct: (id: string, data: Partial<Product>): Promise<ApiResponse<Product>> =>
    api.put(`/admin/products/${id}`, data),
  archiveProduct: (id: string): Promise<ApiResponse> =>
    api.del(`/admin/products/${id}`),

  // Inventory
  getInventory: (params: Record<string, any> = {}): Promise<ApiResponse<AdminInventoryItem[]>> =>
    api.get('/admin/inventory', params),
  adjustStock: (variantId: string | number, stock: number, notes?: string): Promise<ApiResponse> =>
    api.post(`/admin/inventory/${variantId}/adjust`, { stock, notes }),
  getInventoryMovements: (variantId: string | number): Promise<ApiResponse> =>
    api.get(`/admin/inventory/${variantId}/movements`),

  // Orders
  getOrders: (params: Record<string, any> = {}): Promise<ApiResponse<Order[]>> =>
    api.get('/admin/orders', params),
  getOrder: (id: string): Promise<ApiResponse<Order>> =>
    api.get(`/admin/orders/${id}`),
  updateOrderStatus: (id: string, status: string, notes?: string, trackingNumber?: string): Promise<ApiResponse> =>
    api.put(`/admin/orders/${id}/status`, { status, notes, trackingNumber }),
  cancelOrder: (id: string, reason?: string): Promise<ApiResponse> =>
    api.post(`/admin/orders/${id}/cancel`, { reason }),

  // Returns
  getReturns: (params: Record<string, any> = {}): Promise<ApiResponse<ReturnRequest[]>> =>
    api.get('/admin/returns', params),
  getReturn: (id: string): Promise<ApiResponse<ReturnRequest>> =>
    api.get(`/admin/returns/${id}`),
  updateReturnStatus: (id: string, status: string, inspectionNotes?: string, restock = false): Promise<ApiResponse> =>
    api.put(`/admin/returns/${id}/status`, { status, inspectionNotes, restock }),

  // Users
  getUsers: (): Promise<ApiResponse<{ users: User[] }>> => api.get('/admin/users'),
  createUser: (data: Partial<User>): Promise<ApiResponse<{ user: User }>> =>
    api.post('/admin/users', data),
  updateUser: (id: string, data: Partial<User>): Promise<ApiResponse<{ user: User }>> =>
    api.put(`/admin/users/${id}`, data),
  toggleUserStatus: (id: string): Promise<ApiResponse> =>
    api.put(`/admin/users/${id}/toggle`),
  deleteUser: (id: string): Promise<ApiResponse> =>
    api.del(`/admin/users/${id}`),
  getCustomers: (): Promise<ApiResponse<{ customers: Customer[] }>> =>
    api.get('/admin/customers'),

  // Categories
  getCategories: (): Promise<ApiResponse<ProductCategory[]>> =>
    api.get('/categories'),

  // Promotions
  getPromotions: (): Promise<ApiResponse<Promotion[]>> =>
    api.get('/admin/promotions'),
  createPromotion: (data: Partial<Promotion>): Promise<ApiResponse<Promotion>> =>
    api.post('/admin/promotions', data),
  togglePromotion: (id: string): Promise<ApiResponse> =>
    api.put(`/admin/promotions/${id}/toggle`),
  deletePromotion: (id: string): Promise<ApiResponse> =>
    api.del(`/admin/promotions/${id}`),
};
