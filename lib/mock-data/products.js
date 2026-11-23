/**
 * VELORA Products Module
 * Backed dynamically by live MySQL REST API and Catalog Store.
 * Hardcoded mock data has been completely removed.
 */

import { useCatalogStore } from '@/store/catalog-store';

export const PRODUCTS = [];

export function getProductBySlug(slug) {
  return useCatalogStore.getState().getProductBySlug(slug);
}

export function getProductById(id) {
  return useCatalogStore.getState().getProductById(id);
}

export function getFeaturedProducts() {
  const state = useCatalogStore.getState();
  return state.featured.length > 0 ? state.featured : state.products.filter((p) => p.isFeatured);
}

export function getNewArrivals() {
  const state = useCatalogStore.getState();
  return state.newArrivals.length > 0 ? state.newArrivals : state.products.filter((p) => p.isNewArrival);
}

export function getBestSellers() {
  const state = useCatalogStore.getState();
  return state.bestSellers.length > 0 ? state.bestSellers : state.products.filter((p) => p.isBestSeller);
}

export function getProductsByCategory(categorySlug) {
  return useCatalogStore.getState().products.filter((p) => p.category === categorySlug);
}

export function getRelatedProducts(product, limit = 4) {
  return useCatalogStore.getState().getRelatedProducts(product, limit);
}

export function searchProducts(filters = {}) {
  return useCatalogStore.getState().searchProducts(filters);
}
