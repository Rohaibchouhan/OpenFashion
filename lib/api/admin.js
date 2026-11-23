import api from './client';

export const adminApi = {
  getOverview: () => api.get('/admin/overview'),

  // Products
  getProducts: (params = {}) => api.get('/admin/products', params),
  createProduct: (data) => api.post('/admin/products', data),
  getProduct: (id) => api.get(`/admin/products/${id}`),
  updateProduct: (id, data) => api.put(`/admin/products/${id}`, data),
  archiveProduct: (id) => api.del(`/admin/products/${id}`),

  // Inventory
  getInventory: (params = {}) => api.get('/admin/inventory', params),
  adjustStock: (variantId, stock, notes) =>
    api.post(`/admin/inventory/${variantId}/adjust`, { stock, notes }),
  getInventoryMovements: (variantId) =>
    api.get(`/admin/inventory/${variantId}/movements`),

  // Orders
  getOrders: (params = {}) => api.get('/admin/orders', params),
  getOrder: (id) => api.get(`/admin/orders/${id}`),
  updateOrderStatus: (id, status, notes, trackingNumber) =>
    api.put(`/admin/orders/${id}/status`, { status, notes, trackingNumber }),
  cancelOrder: (id, reason) =>
    api.post(`/admin/orders/${id}/cancel`, { reason }),

  // Returns
  getReturns: (params = {}) => api.get('/admin/returns', params),
  getReturn: (id) => api.get(`/admin/returns/${id}`),
  updateReturnStatus: (id, status, inspectionNotes, restock = false) =>
    api.put(`/admin/returns/${id}/status`, { status, inspectionNotes, restock }),

  // Users
  getUsers: () => api.get('/admin/users'),
  createUser: (data) => api.post('/admin/users', data),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  toggleUserStatus: (id) => api.put(`/admin/users/${id}/toggle`),
  deleteUser: (id) => api.del(`/admin/users/${id}`),
  getCustomers: () => api.get('/admin/customers'),

  // Categories
  getCategories: () => api.get('/categories'),

  // Promotions
  getPromotions: () => api.get('/admin/promotions'),
  createPromotion: (data) => api.post('/admin/promotions', data),
  togglePromotion: (id) => api.put(`/admin/promotions/${id}/toggle`),
  deletePromotion: (id) => api.del(`/admin/promotions/${id}`),
};
