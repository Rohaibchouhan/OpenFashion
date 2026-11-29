'use client';

import { useState, useMemo, useEffect, Suspense, FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, X, SlidersHorizontal } from 'lucide-react';
import { useProducts } from '@/hooks/use-products';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import ActiveFilterChips from '@/components/products/ActiveFilterChips';
import SortSelect from '@/components/products/SortSelect';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { productsApi } from '@/lib/api/products';
import { Product } from '@/types';

function SearchPageContent() {
  const { searchProducts, isLoading, isLoaded, error, refetch } = useProducts();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get('q') || '';
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [apiState, setApiState] = useState<{ items: Product[] | null; total: number; lastPage: number }>({
    items: null,
    total: 0,
    lastPage: 1,
  });
  const itemsPerPage = 12;
  const [recentSearches, setRecentSearches] = useState(['Wool Coat', 'Silk Blouse', 'Loafers', 'Cashmere']);

  const [filters, setFilters] = useState<FilterState>({
    gender: 'all',
    category: 'all',
    subcategory: 'all',
    priceRange: [0, 1500],
    sizes: [],
    colors: [],
    sortBy: 'featured',
  });

  useEffect(() => {
    setSearchQuery(queryParam);
  }, [queryParam]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filters]);

  useEffect(() => {
    let cancelled = false;
    productsApi
      .getProducts({
        search: searchQuery,
        category: filters.category,
        subcategory: filters.subcategory,
        gender: filters.gender,
        priceRange: filters.priceRange,
        colors: filters.colors,
        sizes: filters.sizes,
        sort: filters.sortBy || 'featured',
        page: currentPage,
        per_page: itemsPerPage,
      })
      .then((res) => {
        if (cancelled) return;
        const items = Array.isArray(res?.data) ? res.data : [];
        const total = Number(res?.meta?.total ?? items.length);
        const lastPage = Number(res?.meta?.last_page ?? 1);
        setApiState({ items, total, lastPage: Math.max(1, lastPage) });
      })
      .catch(() => {
        if (!cancelled) setApiState((prev) => ({ ...prev, items: null }));
      });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, filters, currentPage]);

  const fallbackResults = useMemo(() => {
    return searchProducts({
      search: searchQuery,
      ...filters,
    });
  }, [searchQuery, filters, searchProducts]);

  const usingLiveApi = apiState.items !== null;
  const searchResultsCount = usingLiveApi ? apiState.total : fallbackResults.length;
  const totalPages = usingLiveApi
    ? apiState.lastPage
    : Math.ceil(fallbackResults.length / itemsPerPage);
  const paginatedResults = usingLiveApi
    ? (apiState.items as Product[])
    : fallbackResults.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
      );
  const searchResults = usingLiveApi ? (apiState.items as Product[]) : fallbackResults;

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    if (!recentSearches.includes(searchQuery.trim())) {
      setRecentSearches([searchQuery.trim(), ...recentSearches.slice(0, 4)]);
    }

    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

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
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Search Archives' }]} />

        {/* Search Header Banner */}
        <div className="py-8 border-b border-surface-variant/70 mb-10 max-w-4xl mx-auto text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-3">
            Atelier Search
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight mb-6">
            Find Your Signature Piece
          </h1>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="relative max-w-2xl mx-auto flex items-center">
            <Search className="w-5 h-5 absolute left-4 text-secondary pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by garment, fabric, category, or color..."
              className="w-full bg-white border border-surface-variant rounded-full py-4 pl-12 pr-12 text-sm text-on-surface placeholder:text-secondary focus:outline-none focus:border-black shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  router.push('/search');
                }}
                className="absolute right-4 text-secondary hover:text-black p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Popular searches suggestions */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-xs text-secondary">
            <span className="font-medium">Trending:</span>
            {['Camel Coat', 'Silk Blouse', 'Nappa Sneakers', 'Cashmere Scarf', 'Penny Loafers'].map((term) => (
              <button
                key={term}
                onClick={() => {
                  setSearchQuery(term);
                  router.push(`/search?q=${encodeURIComponent(term)}`);
                }}
                className="bg-surface-container-low hover:bg-surface-container-high px-2.5 py-1 rounded text-on-surface transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between gap-4 mb-8 pb-4 border-b border-surface-variant/50 text-xs">
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-2 bg-white border border-surface-variant px-4 py-2.5 rounded font-medium text-on-surface"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </button>

          <span className="text-secondary font-light">
            Found <strong className="text-black font-medium">{searchResultsCount}</strong> matching pieces
            {searchQuery ? ` for "${searchQuery}"` : ''}
          </span>

          <div className="ml-auto">
            <SortSelect
              value={filters.sortBy || 'featured'}
              onChange={(val) => setFilters((prev) => ({ ...prev, sortBy: val }))}
            />
          </div>
        </div>

        {/* Grid and Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-12 items-start">
          <aside className="hidden lg:block lg:col-span-1 bg-surface-container-low/60 p-6 rounded border border-surface-variant/40 sticky top-36">
            <ProductFilters
              filters={filters}
              setFilters={setFilters as any}
              onReset={handleResetFilters}
              totalCount={searchResultsCount}
            />
          </aside>

          <section aria-label="Search results" className="lg:col-span-3">
            <ActiveFilterChips
              filters={filters}
              setFilters={setFilters}
              onReset={handleResetFilters}
            />
            {isLoading && !isLoaded ? (
              <div className="py-16 text-center text-sm text-secondary font-light">
                Loading products...
              </div>
            ) : error && searchResults.length === 0 ? (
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
            ) : searchResults.length === 0 ? (
              <div className="py-16 text-center space-y-4 bg-white rounded border border-surface-variant/40 p-8">
                <p className="text-sm text-secondary font-light">
                  {searchQuery
                    ? `No products found matching "${searchQuery}". Try adjusting your search or clearing filters.`
                    : 'No products match your selected filters.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        router.push('/search');
                      }}
                      className="px-5 py-2.5 border border-surface-variant hover:border-black text-xs uppercase tracking-wider font-medium rounded transition-colors"
                    >
                      Clear Search
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-5 py-2.5 border border-surface-variant hover:border-black text-xs uppercase tracking-wider font-medium rounded transition-colors"
                  >
                    Reset Filters
                  </button>
                  <Link
                    href="/shop"
                    className="px-5 py-2.5 bg-primary text-white text-xs uppercase tracking-wider font-medium rounded hover:bg-[#252525] transition-colors"
                  >
                    Continue Shopping
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <ProductGrid products={paginatedResults} />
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
              </>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Drawer */}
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
                totalCount={searchResultsCount}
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

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen py-20 text-center text-xs text-secondary">Searching VELORA collections...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
