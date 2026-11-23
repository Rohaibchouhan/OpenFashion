'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';

export default function CollectionsSection() {
  const { categories, isLoaded, isLoading, fetchCatalog } = useCatalogStore();

  useEffect(() => {
    if (!isLoaded && !isLoading) {
      fetchCatalog();
    }
  }, [isLoaded, isLoading, fetchCatalog]);

  return (
    <section className="w-full bg-surface py-20 lg:py-28 border-b border-surface-variant/60">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 sm:mb-16">
          <div>
            <div className="flex items-center space-x-2 text-xs uppercase tracking-[0.25em] text-secondary font-medium mb-3">
              <span className="w-6 h-px bg-secondary" />
              <span>Curated Edits</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-on-surface font-normal tracking-tight">
              Our Collections
            </h2>
          </div>
          <Link
            href="/shop"
            className="group inline-flex items-center space-x-2 text-xs uppercase tracking-widest font-semibold text-primary hover:text-secondary mt-4 sm:mt-0 transition-colors"
          >
            <span>View All Collections</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {categories.map((cat: any) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group relative flex flex-col overflow-hidden rounded bg-surface-container-low border border-surface-variant/40"
            >
              {/* Image Container */}
              <div className="relative aspect-[3/4] w-full overflow-hidden">
                {cat.image ? (
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    fill
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />
                ) : (
                  <div className="w-full h-full bg-surface-variant flex items-center justify-center text-secondary">
                    {cat.name}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                {/* Badge */}
                {cat.badge && (
                  <div className="absolute top-4 left-4">
                    <span className="bg-white/90 backdrop-blur-xs text-black text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded">
                      {cat.badge}
                    </span>
                  </div>
                )}

                {/* Content Overlay */}
                <div className="absolute bottom-0 inset-x-0 p-6 flex flex-col justify-end text-white">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-white/80 mb-1">
                    {cat.itemCount ? `${cat.itemCount} Creations` : 'Collection'}
                  </span>
                  <h3 className="font-serif text-2xl font-normal text-white group-hover:text-amber-200 transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-white/70 line-clamp-2 mt-1.5 font-light">
                    {cat.description}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
