/**
 * VELORA Products Module
 * Backed dynamically by live MySQL REST API and Catalog Store.
 * Hardcoded mock data has been completely removed.
 */

import { useCatalogStore } from '@/store/catalog-store';
import { Product, ProductFilters } from '@/types';

export const PRODUCTS: Product[] = [];

export function getProductBySlug(slug: string): Product | null {
  return useCatalogStore.getState().getProductBySlug(slug);
}

export function getProductById(id: string): Product | null {
  return useCatalogStore.getState().getProductById(id);
}

export function getFeaturedProducts(): Product[] {
  const state = useCatalogStore.getState();
  return state.featured.length > 0 ? state.featured : state.products.filter((p: Product) => p.isFeatured);
}

export function getNewArrivals(): Product[] {
  const state = useCatalogStore.getState();
  return state.newArrivals.length > 0 ? state.newArrivals : state.products.filter((p: Product) => p.isNewArrival);
}

export function getBestSellers(): Product[] {
  const state = useCatalogStore.getState();
  return state.bestSellers.length > 0 ? state.bestSellers : state.products.filter((p: Product) => p.isBestSeller);
}

export function getProductsByCategory(categorySlug: string): Product[] {
  return useCatalogStore.getState().products.filter((p: Product) => p.category === categorySlug);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  return useCatalogStore.getState().getRelatedProducts(product, limit);
}

export function searchProducts(filters: ProductFilters = {}): Product[] {
  return useCatalogStore.getState().searchProducts(filters);
}
