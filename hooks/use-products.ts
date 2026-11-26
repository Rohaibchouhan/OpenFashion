'use client';

import { useEffect, useMemo } from 'react';
import { useCatalogStore, CatalogFilterParams } from '@/store/catalog-store';
import { Product, ProductCategory } from '@/types';

export interface UseProductsReturn {
  products: Product[];
  allProducts: Product[];
  categories: ProductCategory[];
  featuredProducts: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;
  getProductBySlug: (slug: string) => Product | null;
  getProductById: (id: string) => Product | null;
  getRelatedProducts: (product: Product, limit?: number) => Product[];
  searchProducts: (filters?: CatalogFilterParams) => Product[];
  refetch: () => Promise<void>;
}

export function useProducts(filterParams?: CatalogFilterParams): UseProductsReturn {
  const {
    products,
    categories,
    featured,
    newArrivals,
    bestSellers,
    isLoading,
    isLoaded,
    error,
    fetchCatalog,
    getProductBySlug,
    getProductById,
    getRelatedProducts,
    searchProducts,
  } = useCatalogStore();

  useEffect(() => {
    if (!isLoaded && !isLoading) {
      fetchCatalog();
    }
  }, [isLoaded, isLoading, fetchCatalog]);

  const filteredProducts = useMemo(() => {
    if (!filterParams) return products;
    return searchProducts(filterParams);
  }, [products, filterParams, searchProducts]);

  return {
    products: filteredProducts,
    allProducts: products,
    categories,
    featuredProducts: featured,
    newArrivals,
    bestSellers,
    isLoading,
    isLoaded,
    error,
    getProductBySlug,
    getProductById,
    getRelatedProducts,
    searchProducts,
    refetch: fetchCatalog,
  };
}
