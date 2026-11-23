import api from './client';

export const productsApi = {
  getProducts: (params = {}) => api.get('/products', params),

  getProduct: (idOrSlug) => api.get(`/products/${idOrSlug}`),

  getCategories: () => api.get('/categories'),

  getCategory: (slug) => api.get(`/categories/${slug}`),

  getFeatured: () => api.get('/products/featured'),

  getNewArrivals: () => api.get('/products/new-arrivals'),

  getBestsellers: () => api.get('/products/bestsellers'),

  getProductReviews: (productId) => api.get(`/products/${productId}/reviews`),

  submitReview: (productId, data) => api.post(`/products/${productId}/reviews`, data),
};
