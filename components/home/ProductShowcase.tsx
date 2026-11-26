'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ProductGrid from '@/components/products/ProductGrid';
import { useCatalogStore } from '@/store/catalog-store';

export default function ProductShowcase() {
  const [activeTab, setActiveTab] = useState<'featured' | 'new' | 'bestsellers'>('featured');
  const { products, featured, newArrivals, bestSellers, isLoaded, fetchCatalog, isLoading, error } = useCatalogStore();

  useEffect(() => {
    if (!isLoaded && !isLoading) {
      fetchCatalog();
    }
  }, [isLoaded, isLoading, fetchCatalog]);

  const fallbackBestSellers =
    bestSellers.length > 0 ? bestSellers : products.filter((p) => p.isBestSeller);

  const currentProducts =
    activeTab === 'featured'
      ? featured.slice(0, 8)
      : activeTab === 'new'
      ? newArrivals.slice(0, 8)
      : fallbackBestSellers.slice(0, 8);

  return (
    <section className="w-full bg-surface py-20 lg:py-28 border-b border-surface-variant/60">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Header with Navigation Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 border-b border-surface-variant/60 pb-6">
          <div>
            <div className="flex items-center space-x-2 text-xs uppercase tracking-[0.25em] text-secondary font-medium mb-2">
              <span className="w-6 h-px bg-secondary" />
              <span>Sartorial Excellence</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-on-surface font-normal tracking-tight">
              Curated Wardrobe
            </h2>
          </div>

          {/* Interactive Tabs */}
          <div className="flex items-center space-x-6 sm:space-x-8 text-xs font-semibold uppercase tracking-widest mt-6 md:mt-0">
            <button
              onClick={() => setActiveTab('featured')}
              className={`pb-2 border-b-2 transition-all duration-200 ${
                activeTab === 'featured'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-secondary hover:text-black'
              }`}
            >
              Featured Edit
            </button>
            <button
              onClick={() => setActiveTab('new')}
              className={`pb-2 border-b-2 transition-all duration-200 ${
                activeTab === 'new'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-secondary hover:text-black'
              }`}
            >
              Latest Arrivals
            </button>
            <button
              onClick={() => setActiveTab('bestsellers')}
              className={`pb-2 border-b-2 transition-all duration-200 ${
                activeTab === 'bestsellers'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-secondary hover:text-black'
              }`}
            >
              Atelier Best Sellers
            </button>
          </div>
        </div>

        {/* Dynamic Product Grid */}
        {isLoading && !isLoaded ? (
          <div className="py-16 text-center text-sm text-secondary font-light">
            Loading curated pieces...
          </div>
        ) : error && currentProducts.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm text-secondary font-light">{error}</p>
            <button
              type="button"
              onClick={() => fetchCatalog()}
              className="px-5 py-2 border border-surface-variant hover:border-black text-xs uppercase tracking-wider font-medium rounded transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : (
          <ProductGrid
            products={currentProducts}
            emptyMessage="No products are currently available in this selection."
          />
        )}

        {/* View All Collection CTA */}
        <div className="mt-16 text-center">
          <Link
            href="/shop"
            className="inline-flex items-center space-x-3 px-8 py-4 bg-primary text-on-primary hover:bg-[#252525] text-xs uppercase tracking-widest font-semibold transition-all duration-200"
          >
            <span>Explore Complete Collection</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
