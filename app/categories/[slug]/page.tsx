'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { SlidersHorizontal, ChevronDown, Grid, List } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import Breadcrumbs from '@/components/common/Breadcrumbs';

interface CategoryPageProps {
  params: {
    slug: string;
  };
}

export default function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = params;
  const { categories, products, isLoaded, isLoading, fetchCatalog } = useCatalogStore();

  useEffect(() => {
    if (!isLoaded && !isLoading) {
      fetchCatalog();
    }
  }, [isLoaded, isLoading, fetchCatalog]);

  const category = categories.find((c) => c.slug === slug) || {
    id: slug,
    slug,
    name: `${slug.charAt(0).toUpperCase() + slug.slice(1)}'s Collection`,
    shortName: `${slug.charAt(0).toUpperCase() + slug.slice(1)}`,
    badge: 'Curated',
    description: 'Explore pieces in this curated collection.',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop',
    subcategories: [] as Array<{ id: string; name: string; slug: string }>,
  };

  const [activeSubcategory, setActiveSubcategory] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    gender: slug === 'men' ? 'men' : slug === 'women' ? 'women' : 'all',
    category: slug,
    subcategory: 'all',
    priceRange: [0, 1500],
    sizes: [],
    colors: [],
    sortBy: 'featured',
  });

  const categoryProducts = useMemo(() => {
    return products.filter((p) => {
      // Must match category
      if (p.category !== slug) return false;

      // Subcategory filter
      if (activeSubcategory !== 'all' && p.subcategory !== activeSubcategory) return false;

      // Price filter
      const [minP, maxP] = filters.priceRange || [0, 1500];
      if (p.price < minP || p.price > maxP) return false;

      // Color filter
      if (filters.colors && filters.colors.length > 0 && p.colors) {
        const hasColor = p.colors.some((c) => filters.colors!.includes(c.name));
        if (!hasColor) return false;
      }

      // Size filter
      if (filters.sizes && filters.sizes.length > 0 && p.sizes) {
        const hasSize = p.sizes.some((s) => filters.sizes!.some((fs) => s.includes(fs)));
        if (!hasSize) return false;
      }

      return true;
    }).sort((a, b) => {
      if (filters.sortBy === 'price-low') return a.price - b.price;
      if (filters.sortBy === 'price-high') return b.price - a.price;
      if (filters.sortBy === 'newest') return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
      if (filters.sortBy === 'popular') return (b.rating || 0) * (b.reviewsCount || 0) - (a.rating || 0) * (a.reviewsCount || 0);
      return 0;
    });
  }, [slug, activeSubcategory, filters, products]);

  const handleResetFilters = () => {
    setActiveSubcategory('all');
    setFilters({
      gender: slug === 'men' ? 'men' : slug === 'women' ? 'women' : 'all',
      category: slug,
      subcategory: 'all',
      priceRange: [0, 1500],
      sizes: [],
      colors: [],
      sortBy: 'featured',
    });
  };

  const subcategoriesList = (category.subcategories || []) as Array<{ id: string; name: string; slug: string }>;

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Breadcrumbs */}
        <Breadcrumbs
          items={[
            { label: 'Shop', href: '/shop' },
            { label: category.name },
          ]}
        />

        {/* Editorial Category Banner */}
        <div className="relative overflow-hidden rounded bg-[#1c1b1b] text-white my-6 border border-surface-variant/40">
          <div className="relative min-h-[280px] sm:min-h-[340px] flex items-center p-8 sm:p-12 lg:p-16 z-10">
            <div className="max-w-xl space-y-4">
              <span className="text-xs uppercase tracking-[0.25em] text-white/80 font-medium block">
                {(category as { badge?: string }).badge || 'Curated'} Edition
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal leading-tight text-[#FAF8F5]">
                {category.name}
              </h1>
              <p className="text-xs sm:text-sm text-white/75 font-light leading-relaxed">
                {category.description}
              </p>
            </div>
          </div>
          {/* Background Image with Overlay */}
          <div className="absolute inset-0 z-0 bg-neutral-900">
            {category.image && (
              <Image
                src={category.image}
                alt={category.name}
                fill
                className="object-cover object-center opacity-40"
                sizes="100vw"
                priority
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
          </div>
        </div>

        {/* Subcategory Pills Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 pt-2 scrollbar-none">
          <button
            onClick={() => setActiveSubcategory('all')}
            className={`px-4 py-2 rounded text-xs uppercase tracking-wider font-medium whitespace-nowrap transition-colors ${
              activeSubcategory === 'all'
                ? 'bg-primary text-white'
                : 'bg-white border border-surface-variant text-on-surface hover:border-black'
            }`}
          >
            All {(category as { shortName?: string }).shortName || category.name} ({categoryProducts.length})
          </button>
          {subcategoriesList.map((sub) => (
            <button
              key={sub.id}
              onClick={() => setActiveSubcategory(sub.slug)}
              className={`px-4 py-2 rounded text-xs uppercase tracking-wider font-medium whitespace-nowrap transition-colors ${
                activeSubcategory === sub.slug
                  ? 'bg-primary text-white'
                  : 'bg-white border border-surface-variant text-on-surface hover:border-black'
              }`}
            >
              {sub.name}
            </button>
          ))}
        </div>

        {/* Filter Toolbar */}
        <div className="flex items-center justify-between gap-4 mb-8 pb-4 border-b border-surface-variant/50 text-xs">
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-2 bg-white border border-surface-variant px-4 py-2.5 rounded font-medium text-on-surface"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filter</span>
          </button>

          <span className="hidden lg:inline text-secondary font-light">
            Showing <strong className="text-black font-medium">{categoryProducts.length}</strong> styles
          </span>

          <div className="flex items-center gap-4 ml-auto">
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

            <div className="hidden sm:flex items-center border border-surface-variant rounded bg-white overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 transition-colors ${
                  viewMode === 'grid' ? 'bg-primary text-white' : 'text-secondary hover:text-black'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 transition-colors ${
                  viewMode === 'list' ? 'bg-primary text-white' : 'text-secondary hover:text-black'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Content with Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 lg:gap-12 items-start">
          <aside className="hidden lg:block lg:col-span-1 bg-surface-container-low/60 p-6 rounded border border-surface-variant/40 sticky top-36">
            <ProductFilters
              filters={filters}
              setFilters={setFilters as any}
              onReset={handleResetFilters}
              totalCount={categoryProducts.length}
            />
          </aside>

          <main className="lg:col-span-3">
            <ProductGrid
              products={categoryProducts}
              viewMode={viewMode}
              emptyMessage={`No ${(category as { shortName?: string }).shortName || category.name} pieces match your selected filters.`}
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
                totalCount={categoryProducts.length}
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
