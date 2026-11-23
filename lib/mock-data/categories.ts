/**
 * VELORA Categories Module
 * Backed dynamically by live MySQL REST API and Catalog Store.
 * Hardcoded mock data has been completely removed.
 */

import { useCatalogStore } from '@/store/catalog-store';
import { ProductCategory } from '@/types';

export const CATEGORIES: ProductCategory[] = [];

export function getCategoryBySlug(slug: string): ProductCategory | null {
  return useCatalogStore.getState().categories.find((c: any) => c.slug === slug) || null;
}

export function getCategoryById(id: string): ProductCategory | null {
  return useCatalogStore.getState().categories.find((c: any) => c.id === id) || null;
}

export function getAllSubcategories(): any[] {
  const { categories } = useCatalogStore.getState();
  return categories.flatMap((c: any) => c.subcategories || []);
}
