'use client';

import { useState, useMemo, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, Grid, List } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';
import ProductGrid from '@/components/products/ProductGrid';
import ProductFilters, { FilterState } from '@/components/products/ProductFilters';
import ActiveFilterChips from '@/components/products/ActiveFilterChips';
import SortSelect from '@/components/products/SortSelect';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { productsApi } from '@/lib/api/products';
import { Product } from '@/types';

interface CategoryPageProps {
  params: {
    slug: string;
  };
}

function CategoryPageContent({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSubcategory = searchParams.get('subcategory') || 'all';
  const { categories, isLoaded, isLoading, error, fetchCatalog, searchProducts } = useCatalogStore();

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

  const [activeSubcategory, setActiveSubcategory] = useState(urlSubcategory);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [apiItems, setApiItems] = useState<Product[] | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    gender: slug === 'men' ? 'men' : slug === 'women' ? 'women' : 'all',
    category: slug,
    subcategory: urlSubcategory,
    priceRange: [0, 1500],
    sizes: [],
    colors: [],
    sortBy: 'featured',
  });

  useEffect(() => {
    setActiveSubcategory(urlSubcategory);
    setFilters((prev) => ({
      ...prev,
      gender: slug === 'men' ? 'men' : slug === 'women' ? 'women' : prev.gender,
      category: slug,
      subcategory: urlSubcategory,
    }));
  }, [slug, urlSubcategory]);

  const handleSubcategoryChange = (subSlug: string) => {
    setActiveSubcategory(subSlug);
    setFilters((prev) => ({ ...prev, subcategory: subSlug }));
    const nextUrl = subSlug === 'all' ? `/categories/${slug}` : `/categories/${slug}?subcategory=${encodeURIComponent(subSlug)}`;
    router.replace(nextUrl, { scroll: false });
  };

  useEffect(() => {
    let cancelled = false;
    productsApi
      .getProducts({
        category: filters.category,
        subcategory: activeSubcategory,
        gender: filters.gender,
        priceRange: filters.priceRange,
        colors: filters.colors,
        sizes: filters.sizes,
        sort: filters.sortBy || 'featured',
        per_page: 48,
      })
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data)) {
          setApiItems(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) setApiItems(null);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, activeSubcategory]);

  const fallbackProducts = useMemo(() => {
    return searchProducts({
      ...filters,
      subcategory: activeSubcategory,
    });
  }, [activeSubcategory, filters, searchProducts]);

  const categoryProducts = apiItems !== null ? apiItems : fallbackProducts;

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
    router.replace(`/categories/${slug}`, { scroll: false });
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
            onClick={() => handleSubcategoryChange('all')}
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
              onClick={() => handleSubcategoryChange(sub.slug)}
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
            <SortSelect
              value={filters.sortBy || 'featured'}
              onChange={(val) => setFilters((prev) => ({ ...prev, sortBy: val }))}
              showLabel={false}
            />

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
            <ActiveFilterChips
              filters={filters}
              setFilters={setFilters}
              onReset={handleResetFilters}
              defaultCategory={slug}
              defaultGender={slug === 'men' ? 'men' : slug === 'women' ? 'women' : 'all'}
            />
            {isLoading && !isLoaded ? (
              <div className="py-16 text-center text-sm text-secondary font-light">
                Loading collection...
              </div>
            ) : error && categoryProducts.length === 0 ? (
              <div className="py-16 text-center space-y-4 bg-white rounded border border-surface-variant/40 p-8">
                <p className="text-sm text-secondary font-light">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchCatalog()}
                  className="px-5 py-2.5 bg-primary text-white text-xs uppercase tracking-wider font-medium rounded hover:bg-[#252525] transition-colors"
                >
                  Try Again
                </button>
              </div>
            ) : categoryProducts.length === 0 ? (
              <div className="py-16 text-center space-y-4 bg-white rounded border border-surface-variant/40 p-8">
                <p className="text-sm text-secondary font-light">
                  No {(category as { shortName?: string }).shortName || category.name} pieces match your selected filters.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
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
              <ProductGrid
                products={categoryProducts}
                viewMode={viewMode}
                emptyMessage={`No ${(category as { shortName?: string }).shortName || category.name} pieces match your selected filters.`}
              />
            )}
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

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen py-20 text-center text-xs text-secondary">Loading Collection...</div>}>
      <CategoryPageContent slug={params.slug} />
    </Suspense>
  );
}
