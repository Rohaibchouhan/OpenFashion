'use client';

import { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal, Grid, List } from 'lucide-react';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import ActiveFilterChips from '@/components/products/ActiveFilterChips';
import SortSelect from '@/components/products/SortSelect';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { useProducts } from '@/hooks/use-products';
import { productsApi } from '@/lib/api/products';
import { Product } from '@/types';

function ShopContent() {
  const { searchProducts, isLoading, isLoaded, error, refetch } = useProducts();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialFilter = searchParams.get('filter') || 'all';

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [apiState, setApiState] = useState<{
    items: Product[] | null;
    total: number;
    lastPage: number;
    loading: boolean;
  }>({ items: null, total: 0, lastPage: 1, loading: false });
  const itemsPerPage = 12;

  const [filters, setFilters] = useState<FilterState>({
    gender: 'all',
    category: initialCategory,
    subcategory: 'all',
    priceRange: [0, 1500],
    sizes: [],
    colors: [],
    sortBy: initialFilter === 'sale' ? 'price-low' : initialFilter === 'new' ? 'newest' : 'featured',
  });

  useEffect(() => {
    const targetSort =
      initialFilter === 'sale' ? 'price-low' : initialFilter === 'new' ? 'newest' : undefined;
    setFilters((prev) => {
      const nextSort = targetSort ?? prev.sortBy;
      if (prev.category === initialCategory && prev.sortBy === nextSort) {
        return prev;
      }
      return {
        ...prev,
        category: initialCategory,
        sortBy: nextSort,
      };
    });
  }, [initialCategory, initialFilter]);

  useEffect(() => {
    setCurrentPage((prev) => (prev === 1 ? prev : 1));
  }, [filters, initialFilter]);

  useEffect(() => {
    let cancelled = false;
    setApiState((prev) => ({ ...prev, loading: true }));

    productsApi
      .getProducts({
        category: filters.category,
        subcategory: filters.subcategory,
        gender: filters.gender,
        priceRange: filters.priceRange,
        colors: filters.colors,
        sizes: filters.sizes,
        sort: filters.sortBy || 'featured',
        sale: initialFilter === 'sale',
        newArrival: initialFilter === 'new',
        page: currentPage,
        per_page: itemsPerPage,
      })
      .then((res) => {
        if (cancelled) return;
        const items = Array.isArray(res?.data) ? res.data : [];
        const total = Number(res?.meta?.total ?? items.length);
        const lastPage = Number(res?.meta?.last_page ?? 1);
        setApiState({ items, total, lastPage: Math.max(1, lastPage), loading: false });
      })
      .catch(() => {
        if (cancelled) return;
        setApiState((prev) => ({ ...prev, items: null, loading: false }));
      });

    return () => {
      cancelled = true;
    };
  }, [filters, initialFilter, currentPage]);

  const filteredProducts = useMemo(() => {
    let result = searchProducts(filters);
    if (initialFilter === 'sale') {
      result = result.filter((p: any) => p.isSale || (p.discount && p.discount > 0));
    }
    return result;
  }, [filters, initialFilter, searchProducts]);

  const usingLiveApi = apiState.items !== null;
  const totalCount = usingLiveApi ? apiState.total : filteredProducts.length;
  const totalPages = usingLiveApi
    ? apiState.lastPage
    : Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = usingLiveApi
    ? (apiState.items as Product[])
    : filteredProducts.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
      );

  const handleResetFilters = () => {
    setFilters({
      gender: 'all',
      category: 'all',
      subcategory: 'all',
      priceRange: [0, 1500],
      sizes: [],
      colors: [],
      sortBy: 'featured',
    });
    setCurrentPage(1);
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Breadcrumbs */}
        <Breadcrumbs items={[{ label: 'Shop Archive' }]} />

        {/* Page Banner / Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
                Curated Catalogue
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
                All Collections
              </h1>
            </div>
          </div>
        </div>

        {/* Toolbar: Filter Toggle, Count, Sorting, View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-surface-variant/50 text-xs">
          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-2 bg-white border border-surface-variant px-4 py-2.5 rounded font-medium text-on-surface hover:bg-surface-container"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter Garments</span>
          </button>

          {/* Product Count (Desktop) */}
          <span className="hidden lg:inline text-secondary font-light">
            Showing <strong className="text-black font-medium">{paginatedProducts.length}</strong> of{' '}
            <strong className="text-black font-medium">{totalCount}</strong> styles
          </span>

          {/* Right Toolbar Controls */}
          <div className="flex items-center gap-4 ml-auto">
            {/* Sort Select */}
            <SortSelect
              value={filters.sortBy || 'featured'}
              onChange={(val) => setFilters((prev) => ({ ...prev, sortBy: val }))}
            />

            {/* View Grid/List Mode */}
            <div className="hidden sm:flex items-center border border-surface-variant rounded bg-white overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 transition-colors ${
                  viewMode === 'grid' ? 'bg-primary text-white' : 'text-secondary hover:text-black'
                }`}
                title="Grid View"
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 transition-colors ${
                  viewMode === 'list' ? 'bg-primary text-white' : 'text-secondary hover:text-black'
                }`}
                title="List View"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-12 items-start">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-1 bg-surface-container-low/60 p-6 rounded border border-surface-variant/40 sticky top-36">
            <ProductFilters
              filters={filters}
              setFilters={setFilters as any}
              onReset={handleResetFilters}
              totalCount={totalCount}
            />
          </aside>

          {/* Product Grid Area */}
          <section aria-label="Product catalog" className="lg:col-span-3">
            <ActiveFilterChips
              filters={filters}
              setFilters={setFilters}
              onReset={handleResetFilters}
            />
            {isLoading && !isLoaded ? (
              <div className="py-16 text-center text-sm text-secondary font-light">
                Loading collections...
              </div>
            ) : error && filteredProducts.length === 0 ? (
              <div className="py-16 text-center space-y-4 bg-white rounded border border-surface-variant/40 p-8">
                <p className="text-sm text-secondary font-light">{error}</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="px-5 py-2.5 bg-primary text-white text-xs uppercase tracking-wider font-medium rounded hover:bg-[#252525] transition-colors"
                >
                  Try Again
                </button>
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div className="py-16 text-center space-y-4 bg-white rounded border border-surface-variant/40 p-8">
                <p className="text-sm text-secondary font-light">
                  No pieces match your selected filters.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-5 py-2.5 bg-primary text-white text-xs uppercase tracking-wider font-medium rounded hover:bg-[#252525] transition-colors"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <ProductGrid
                products={paginatedProducts}
                viewMode={viewMode}
                emptyMessage="No pieces match your selected refinements. Try resetting your filters."
              />
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-16 pb-8">
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setCurrentPage(i + 1);
                      window.scrollTo({ top: 300, behavior: 'smooth' });
                    }}
                    className={`w-9 h-9 rounded text-xs font-medium transition-colors ${
                      currentPage === i + 1
                        ? 'bg-primary text-white'
                        : 'bg-white border border-surface-variant text-on-surface hover:border-black'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-sm bg-[#FAF8F5] shadow-2xl overflow-y-auto">
              <ProductFilters
                filters={filters}
                setFilters={setFilters as any}
                onReset={handleResetFilters}
                totalCount={totalCount}
                isMobile={true}
                onCloseMobile={() => setIsMobileFilterOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="min-h-screen py-20 text-center text-xs text-secondary">Loading VELORA Collections...</div>}>
      <ShopContent />
    </Suspense>
  );
}
