import api from './client';
import { ApiResponse, Product } from '@/types';

export const wishlistApi = {
  getWishlist: (): Promise<ApiResponse<{ items: Product[]; count: number }>> =>
    api.v1Get('/wishlist'),

  addItem: (productId: string): Promise<ApiResponse<{ added: boolean; items: Product[]; count: number }>> =>
    api.v1Post('/wishlist/items', { product_id: productId }),

  removeItem: (productId: string): Promise<ApiResponse<{ items: Product[]; count: number }>> =>
    api.v1Del(`/wishlist/items/${encodeURIComponent(productId)}`),

  clearWishlist: (): Promise<ApiResponse<{ items: Product[]; count: number }>> =>
    api.v1Del('/wishlist/items'),

  syncWishlist: (productIds: string[]): Promise<ApiResponse<{ items: Product[]; count: number; addedCount: number; skippedCount: number }>> =>
    api.v1Post('/wishlist/sync', { product_ids: productIds }),

  getStatus: (productIds: string[]): Promise<ApiResponse<{ statuses: Record<string, boolean> }>> =>
    api.v1Get('/wishlist/status', { product_ids: productIds.join(',') }),
};
