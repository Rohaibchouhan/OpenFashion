import api from './client';
import { ApiResponse, Product, ProductCategory, ProductReview, ProductFilters } from '@/types';

export const productsApi = {
  getProducts: (params: ProductFilters = {}): Promise<ApiResponse<Product[]>> =>
    api.get('/products', params),

  getProduct: (idOrSlug: string): Promise<ApiResponse<Product>> =>
    api.get(`/products/${idOrSlug}`),

  getCategories: (): Promise<ApiResponse<ProductCategory[]>> =>
    api.get('/categories'),

  getCategory: (slug: string): Promise<ApiResponse<ProductCategory>> =>
    api.get(`/categories/${slug}`),

  getFeatured: (): Promise<ApiResponse<Product[]>> =>
    api.get('/products/featured'),

  getNewArrivals: (): Promise<ApiResponse<Product[]>> =>
    api.get('/products/new-arrivals'),

  getBestsellers: (): Promise<ApiResponse<Product[]>> =>
    api.get('/products/bestsellers'),

  getProductReviews: (productId: string): Promise<ApiResponse<ProductReview[]>> =>
    api.get(`/products/${productId}/reviews`),

  submitReview: (productId: string, data: Record<string, any>): Promise<ApiResponse> =>
    api.post(`/products/${productId}/reviews`, data),
};
