'use client';

import { create } from 'zustand';
import { productsApi } from '@/lib/api/products';
import { Product, ProductCategory, ProductFilters } from '@/types';

export interface CatalogFilterParams extends ProductFilters {
  sortBy?: string;
  shortDescription?: string;
  query?: string;
}

export interface CatalogStore {
  products: Product[];
  categories: ProductCategory[];
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;

  fetchCatalog: () => Promise<void>;
  getProductBySlug: (slug: string) => Product | null;
  getProductById: (id: string) => Product | null;
  getRelatedProducts: (product: Product, limit?: number) => Product[];
  searchProducts: (filters?: CatalogFilterParams) => Product[];
}

export const useCatalogStore = create<CatalogStore>((set, get) => ({
  products: [],
  categories: [],
  featured: [],
  newArrivals: [],
  bestSellers: [],
  isLoading: false,
  isLoaded: false,
  error: null,

  fetchCatalog: async () => {
    if (get().isLoading) return;
    set({ isLoading: true, error: null });

    try {
      const [prodsRes, catsRes, featRes, newRes, bestRes] = await Promise.allSettled([
        productsApi.getProducts({ per_page: 100 }),
        productsApi.getCategories(),
        productsApi.getFeatured(),
        productsApi.getNewArrivals(),
        productsApi.getBestsellers(),
      ]);

      const products = prodsRes.status === 'fulfilled' && prodsRes.value?.data ? prodsRes.value.data : [];
      const categories = catsRes.status === 'fulfilled' && catsRes.value?.data ? catsRes.value.data : [];
      const featured = featRes.status === 'fulfilled' && featRes.value?.data ? featRes.value.data : [];
      const newArrivals = newRes.status === 'fulfilled' && newRes.value?.data ? newRes.value.data : [];
      const bestSellers = bestRes.status === 'fulfilled' && bestRes.value?.data ? bestRes.value.data : [];

      set({
        products,
        categories,
        featured,
        newArrivals,
        bestSellers,
        isLoading: false,
        isLoaded: true,
      });
    } catch (err: any) {
      console.warn('Failed to fetch catalog from live API:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  getProductBySlug: (slug: string) => {
    return get().products.find((p) => p.slug === slug || p.id === slug) || null;
  },

  getProductById: (id: string) => {
    return get().products.find((p) => p.id === id) || null;
  },

  getRelatedProducts: (product: Product, limit = 4) => {
    if (!product) return [];
    return get()
      .products.filter(
        (p) => p.id !== product.id && (p.category === product.category || p.gender === product.gender)
      )
      .slice(0, limit);
  },

  searchProducts: (filters: CatalogFilterParams = {}) => {
    let result = [...get().products];

    if (filters.gender && filters.gender !== 'all') {
      result = result.filter((p) => p.gender === filters.gender || p.gender === 'unisex');
    }

    if (filters.category && filters.category !== 'all') {
      result = result.filter((p) => p.category === filters.category);
    }

    if (filters.subcategory && filters.subcategory !== 'all') {
      result = result.filter(
        (p) => p.subcategory === filters.subcategory || p.subcategory?.endsWith(filters.subcategory || '')
      );
    }

    if (filters.priceRange && Array.isArray(filters.priceRange)) {
      result = result.filter(
        (p) => p.price >= (filters.priceRange?.[0] ?? 0) && p.price <= (filters.priceRange?.[1] ?? Infinity)
      );
    }

    if (filters.colors && filters.colors.length > 0) {
      result = result.filter((p) =>
        p.colors?.some((c) => filters.colors?.includes(c.name)) ||
        p.variants?.some((v) => v.color && filters.colors?.includes(v.color))
      );
    }

    if (filters.sizes && filters.sizes.length > 0) {
      result = result.filter((p) =>
        p.sizes?.some((s) => filters.sizes?.some((fs) => s.includes(fs))) ||
        p.variants?.some((v) => v.size && filters.sizes?.some((fs) => v.size?.includes(fs)))
      );
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)
      );
    }

    if (filters.sortBy) {
      switch (filters.sortBy) {
        case 'price-asc':
        case 'price-low':
          result.sort((a, b) => a.price - b.price);
          break;
        case 'price-desc':
        case 'price-high':
          result.sort((a, b) => b.price - a.price);
          break;
        case 'rating':
          result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
          break;
        case 'newest':
          result.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
          break;
        default:
          break;
      }
    }

    return result;
  },
}));

