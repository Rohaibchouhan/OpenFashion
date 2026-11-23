'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Search, X, ArrowRight, TrendingUp, History } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';
import { formatCurrency } from '@/lib/utils/format';

export interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const { products } = useCatalogStore();
  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState([
    'Wool Coat',
    'Silk Blouse',
    'Nappa Sneakers',
    'Cashmere',
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const popularSearches = ['Camel Wool Coat', 'Italian Loafers', 'Slip Dress', 'Titanium Sunglasses', 'Cashmere Scarf'];

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredProducts = query.trim()
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(query.toLowerCase()) ||
            (p.categoryName && p.categoryName.toLowerCase().includes(query.toLowerCase())) ||
            (p.description && p.description.toLowerCase().includes(query.toLowerCase()))
        )
        .slice(0, 4)
    : [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    if (!recentSearches.includes(query.trim())) {
      setRecentSearches([query.trim(), ...recentSearches.slice(0, 4)]);
    }

    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    onClose();
  };

  const handleTermClick = (term: string) => {
    setQuery(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm animate-fade-in flex flex-col">
      <div className="w-full bg-[#FAF8F5] border-b border-surface-variant shadow-xl">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6">
          {/* Search bar row */}
          <div className="flex items-center justify-between gap-4 border-b border-black/20 pb-4">
            <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-3">
              <Search className="w-6 h-6 text-on-surface shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search garments, footwear, accessories, or materials..."
                className="w-full bg-transparent text-lg sm:text-xl font-serif placeholder:font-sans placeholder:text-sm placeholder:text-secondary focus:outline-none text-on-surface"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-secondary hover:text-black p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
            <button
              onClick={onClose}
              className="p-2 text-secondary hover:text-black rounded-full hover:bg-surface-container transition-colors"
              aria-label="Close search"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Quick tags / Suggestions */}
          <div className="py-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Recent Searches */}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-secondary uppercase tracking-widest mb-3">
                <History className="w-3.5 h-3.5" />
                <span>Recent Searches</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    onClick={() => handleTermClick(term)}
                    className="text-xs bg-surface-container-low hover:bg-surface-container-high px-3 py-1.5 rounded text-on-surface transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Popular Searches */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-secondary uppercase tracking-widest mb-3">
                <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                <span>Popular Editorial Searches</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {popularSearches.map((term) => (
                  <button
                    key={term}
                    onClick={() => handleTermClick(term)}
                    className="text-xs bg-white border border-surface-variant hover:border-black px-3 py-1.5 rounded text-on-surface transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Real-time search results preview */}
          {query.trim() && (
            <div className="pt-2 pb-6 border-t border-surface-variant/50">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium uppercase tracking-wider text-secondary">
                  Matching Products ({filteredProducts.length})
                </span>
                {filteredProducts.length > 0 && (
                  <button
                    onClick={handleSearchSubmit}
                    className="text-xs font-medium text-black hover:underline flex items-center gap-1"
                  >
                    <span>View all results for &quot;{query}&quot;</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {filteredProducts.length === 0 ? (
                <p className="text-sm text-secondary py-4 font-light">
                  No direct products found matching &quot;{query}&quot;. Press enter to see full archive results.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {filteredProducts.map((p) => (
                    <Link
                      key={p.id}
                      href={`/products/${p.slug}`}
                      onClick={onClose}
                      className="group block bg-white p-2.5 rounded border border-surface-variant/40 hover:shadow-md transition-shadow"
                    >
                      <div className="relative aspect-[3/4] bg-surface-container-low rounded overflow-hidden mb-2">
                        <Image
                          src={p.images[0]}
                          alt={p.name}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <p className="text-xs font-serif font-medium text-on-surface line-clamp-1 group-hover:text-secondary">
                        {p.name}
                      </p>
                      <p className="text-xs text-secondary mt-0.5">{formatCurrency(p.price)}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex-1" onClick={onClose} />
    </div>
  );
}
