'use client';

import { useState, useMemo, useEffect, Suspense, FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search, X, SlidersHorizontal } from 'lucide-react';
import { useProducts } from '@/hooks/use-products';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import Breadcrumbs from '@/components/common/Breadcrumbs';

function SearchPageContent() {
  const { searchProducts } = useProducts();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get('q') || '';
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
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

  const searchResults = useMemo(() => {
    return searchProducts({
      query: searchQuery,
      ...filters,
    });
  }, [searchQuery, filters, searchProducts]);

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
            Found <strong className="text-black font-medium">{searchResults.length}</strong> matching pieces
            {searchQuery ? ` for "${searchQuery}"` : ''}
          </span>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-secondary hidden sm:inline">Sort:</span>
            <select
              value={filters.sortBy}
              onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value }))}
              className="bg-white border border-surface-variant text-xs font-medium rounded px-3 py-2 text-on-surface focus:outline-none focus:border-black cursor-pointer"
            >
              <option value="featured">Featured Edit</option>
              <option value="newest">Newest</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="popular">Popularity</option>
            </select>
          </div>
        </div>

        {/* Grid and Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-12 items-start">
          <aside className="hidden lg:block lg:col-span-1 bg-surface-container-low/60 p-6 rounded border border-surface-variant/40 sticky top-36">
            <ProductFilters
              filters={filters}
              setFilters={setFilters as any}
              onReset={handleResetFilters}
              totalCount={searchResults.length}
            />
          </aside>

          <main className="lg:col-span-3">
            <ProductGrid
              products={searchResults}
              emptyMessage={
                searchQuery
                  ? `No pieces found matching "${searchQuery}". Please verify spelling or try exploring another category.`
                  : 'Start typing above to search the VELORA catalogue.'
              }
            />
          </main>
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
                totalCount={searchResults.length}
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
