import api from './client';
import { ApiResponse, Product, ProductCategory, ProductReview, ProductFilters } from '@/types';

function serializeFilters(params: ProductFilters = {}): Record<string, any> {
  const query: Record<string, any> = {};

  if (params.category && params.category !== 'all') query.category = params.category;
  if (params.subcategory && params.subcategory !== 'all') query.subcategory = params.subcategory;
  if (params.gender && params.gender !== 'all') query.gender = params.gender;
  if (params.search) query.search = params.search;
  if (params.sort) query.sort = params.sort;
  if (params.page) query.page = params.page;
  if (params.per_page) query.per_page = params.per_page;

  const minPrice = params.minPrice ?? params.priceRange?.[0];
  const maxPrice = params.maxPrice ?? params.priceRange?.[1];
  if (minPrice !== undefined && minPrice > 0) query.min_price = minPrice;
  if (maxPrice !== undefined && maxPrice < 1500) query.max_price = maxPrice;

  if (params.colors && params.colors.length > 0) query.colors = params.colors.join(',');
  if (params.sizes && params.sizes.length > 0) query.sizes = params.sizes.join(',');
  if (params.inStockOnly) query.in_stock = 1;
  if (params.featured) query.featured = 1;
  if (params.newArrival) query.new_arrival = 1;
  if (params.sale) query.sale = 1;

  return query;
}

export const productsApi = {
  getProducts: (params: ProductFilters = {}): Promise<ApiResponse<Product[]>> =>
    api.v1Get('/products', serializeFilters(params)),

  getProduct: (idOrSlug: string): Promise<ApiResponse<{ product: Product; relatedProducts?: Product[] }>> =>
    api.v1Get(`/products/${encodeURIComponent(idOrSlug)}`),

  getCategories: (): Promise<ApiResponse<ProductCategory[]>> =>
    api.v1Get('/categories'),

  getCategory: (slug: string): Promise<ApiResponse<{ category: ProductCategory }>> =>
    api.v1Get(`/categories/${encodeURIComponent(slug)}`),

  getFeatured: (): Promise<ApiResponse<Product[]>> =>
    api.v1Get('/products/featured'),

  getNewArrivals: (): Promise<ApiResponse<Product[]>> =>
    api.v1Get('/products/new-arrivals'),

  getBestsellers: (): Promise<ApiResponse<Product[]>> =>
    api.v1Get('/products/bestsellers'),

  getProductReviews: (productId: string): Promise<ApiResponse<ProductReview[]>> =>
    api.get(`/products/${productId}/reviews`),

  submitReview: (productId: string, data: Record<string, any>): Promise<ApiResponse> =>
    api.post(`/products/${productId}/reviews`, data),
};
