/**
 * VELORA Categories Module
 * Backed dynamically by live MySQL REST API and Catalog Store.
 * Hardcoded mock data has been completely removed.
 */

import { useCatalogStore } from '@/store/catalog-store';

export const CATEGORIES = [];

export function getCategoryBySlug(slug) {
  return useCatalogStore.getState().categories.find((c) => c.slug === slug) || null;
}

export function getCategoryById(id) {
  return useCatalogStore.getState().categories.find((c) => c.id === id) || null;
}

export function getAllSubcategories() {
  const { categories } = useCatalogStore.getState();
  return categories.flatMap((c) => c.subcategories || []);
}
