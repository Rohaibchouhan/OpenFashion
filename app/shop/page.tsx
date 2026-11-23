'use client';

import { useState, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { SlidersHorizontal, Grid, List, ChevronDown } from 'lucide-react';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { useProducts } from '@/hooks/use-products';

function ShopContent() {
  const { searchProducts } = useProducts();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialFilter = searchParams.get('filter') || 'all';

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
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

  const filteredProducts = useMemo(() => {
    let result = searchProducts(filters);
    if (initialFilter === 'sale') {
      result = result.filter((p: any) => p.isSale || (p.discount && p.discount > 0));
    }
    return result;
  }, [filters, initialFilter, searchProducts]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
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
            <p className="text-xs sm:text-sm text-secondary font-light max-w-sm">
              Discover {filteredProducts.length} meticulously engineered pieces, tailored from virgin wools, pure silk, and Italian leather.
            </p>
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
            <strong className="text-black font-medium">{filteredProducts.length}</strong> styles
          </span>

          {/* Right Toolbar Controls */}
          <div className="flex items-center gap-4 ml-auto">
            {/* Sort Select */}
            <div className="flex items-center gap-2">
              <span className="text-secondary hidden sm:inline">Sort By:</span>
              <div className="relative">
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value }))}
                  className="bg-white border border-surface-variant text-xs font-medium rounded px-3 py-2 pr-8 text-on-surface focus:outline-none focus:border-black appearance-none cursor-pointer"
                >
                  <option value="featured">Featured Edit</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="popular">Customer Acclaim</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary" />
              </div>
            </div>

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
              totalCount={filteredProducts.length}
            />
          </aside>

          {/* Product Grid Area */}
          <main className="lg:col-span-3">
            <ProductGrid
              products={paginatedProducts}
              viewMode={viewMode}
              emptyMessage="No pieces match your selected refinements. Try resetting your filters."
            />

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
          </main>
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
                totalCount={filteredProducts.length}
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
