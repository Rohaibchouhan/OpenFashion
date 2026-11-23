'use client';

import { useEffect, useMemo } from 'react';
import { useCatalogStore } from '@/store/catalog-store';

export function useProducts(filterParams) {
  const {
    products,
    categories,
    featured,
    newArrivals,
    bestSellers,
    isLoading,
    isLoaded,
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
    getProductBySlug,
    getProductById,
    getRelatedProducts,
    searchProducts,
    refetch: fetchCatalog,
  };
}
