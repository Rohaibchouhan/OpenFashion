'use client';

import { create } from 'zustand';
import { productsApi } from '@/lib/api/products';
import { Product, ProductCategory, ProductFilters } from '@/types';
import { INITIAL_PRODUCTS } from '@/lib/mock-data/admin/products';
import { INITIAL_CATEGORIES } from '@/lib/mock-data/admin/categories';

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
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  featured: INITIAL_PRODUCTS.filter((p) => p.isFeatured),
  newArrivals: INITIAL_PRODUCTS.slice(0, 4),
  bestSellers: INITIAL_PRODUCTS.filter((p) => p.isBestSeller),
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

      const state = get();
      const apiProducts = prodsRes.status === 'fulfilled' && prodsRes.value?.data ? prodsRes.value.data : [];
      const products = apiProducts.length > 0 ? apiProducts : state.products;

      const apiCategories = catsRes.status === 'fulfilled' && catsRes.value?.data ? catsRes.value.data : [];
      const categories = apiCategories.length > 0 ? apiCategories : state.categories;

      const apiFeatured = featRes.status === 'fulfilled' && featRes.value?.data ? featRes.value.data : [];
      const featured = apiFeatured.length > 0 ? apiFeatured : products.filter((p) => p.isFeatured);

      const apiNewArrivals = newRes.status === 'fulfilled' && newRes.value?.data ? newRes.value.data : [];
      const newArrivals = apiNewArrivals.length > 0 ? apiNewArrivals : products.slice(0, 4);

      const apiBestSellers = bestRes.status === 'fulfilled' && bestRes.value?.data ? bestRes.value.data : [];
      const bestSellers =
        apiBestSellers.length > 0 ? apiBestSellers : products.filter((p) => p.isBestSeller);

      set({
        products,
        categories,
        featured,
        newArrivals,
        bestSellers,
        isLoading: false,
        isLoaded: true,
        error: null,
      });
    } catch (err: unknown) {
      console.warn('Failed to fetch catalog from live API, using local mock fallback:', err);
      set({
        isLoading: false,
        isLoaded: true,
        error: null,
      });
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
      if (filters.gender === 'unisex') {
        result = result.filter((p) => p.gender === 'unisex');
      } else {
        result = result.filter((p) => p.gender === filters.gender || p.gender === 'unisex');
      }
    }

    if (filters.category && filters.category !== 'all') {
      if (filters.category === 'men' || filters.category === 'women') {
        result = result.filter(
          (p) =>
            p.category === filters.category ||
            p.gender === filters.category ||
            p.gender === 'unisex'
        );
      } else {
        result = result.filter((p) => p.category === filters.category);
      }
    }

    if (filters.subcategory && filters.subcategory !== 'all') {
      const sub = filters.subcategory.toLowerCase();
      result = result.filter((p) => {
        const pSub = p.subcategory?.toLowerCase() || '';
        return pSub === sub || pSub.endsWith(`-${sub}`);
      });
    }

    if (filters.priceRange && Array.isArray(filters.priceRange)) {
      const minP = filters.minPrice ?? filters.priceRange[0] ?? 0;
      const maxP = filters.maxPrice ?? filters.priceRange[1] ?? Infinity;
      result = result.filter((p) => p.price >= minP && p.price <= maxP);
    } else if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const minP = filters.minPrice ?? 0;
      const maxP = filters.maxPrice ?? Infinity;
      result = result.filter((p) => p.price >= minP && p.price <= maxP);
    }

    if (filters.brands && filters.brands.length > 0) {
      result = result.filter((p) => {
        const brand = (p as Product & { brand?: string }).brand;
        return Boolean(brand && filters.brands?.includes(brand));
      });
    }

    if (filters.colors && filters.colors.length > 0) {
      result = result.filter(
        (p) =>
          p.colors?.some((c) => filters.colors?.includes(c.name)) ||
          p.variants?.some((v) => v.color && filters.colors?.includes(v.color))
      );
    }

    if (filters.sizes && filters.sizes.length > 0) {
      const matchesSize = (productSize: string, filterSize: string) => {
        const normProduct = productSize.trim().toLowerCase();
        const normFilter = filterSize.trim().toLowerCase();
        if (normProduct === normFilter) return true;
        const tokens = normProduct.split(/\s*\/\s*/);
        return tokens.includes(normFilter);
      };

      result = result.filter(
        (p) =>
          p.sizes?.some((s) => filters.sizes?.some((fs) => matchesSize(s, fs))) ||
          p.variants?.some((v) => v.size && filters.sizes?.some((fs) => matchesSize(v.size!, fs)))
      );
    }

    const rawQuery = (filters.search ?? filters.query ?? '').trim().toLowerCase();
    if (rawQuery) {
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(rawQuery) ||
          p.title?.toLowerCase().includes(rawQuery) ||
          p.description?.toLowerCase().includes(rawQuery) ||
          p.category?.toLowerCase().includes(rawQuery) ||
          p.categoryName?.toLowerCase().includes(rawQuery) ||
          p.subcategory?.toLowerCase().includes(rawQuery) ||
          p.material?.toLowerCase().includes(rawQuery) ||
          p.gender?.toLowerCase().includes(rawQuery) ||
          p.badge?.toLowerCase().includes(rawQuery) ||
          p.sku?.toLowerCase().includes(rawQuery) ||
          p.defaultSku?.toLowerCase().includes(rawQuery) ||
          p.colors?.some((c) => c.name.toLowerCase().includes(rawQuery))
      );
    }

    if (filters.sortBy) {
      switch (filters.sortBy) {
        case 'featured':
          result.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
          break;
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
        case 'popular':
          result.sort(
            (a, b) =>
              (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0) ||
              (b.salesCount ?? 0) - (a.salesCount ?? 0) ||
              (b.reviewsCount ?? 0) - (a.reviewsCount ?? 0) ||
              (b.rating ?? 0) - (a.rating ?? 0)
          );
          break;
        default:
          break;
      }
    }

    return result;
  },
}));

