'use client';

import { useState } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Layers, Plus, Edit, Eye, Sparkles, ChevronRight, Check } from 'lucide-react';

export default function AdminCategoriesPage() {
  const { categories, triggerToast } = useAdminStore();
  const [selectedCat, setSelectedCat] = useState(null);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Fashion Categories & Collections
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Organize clothing departments, seasonal fashion edits, and storefront navigation hierarchies.
          </p>
        </div>

        <button
          onClick={() => triggerToast('Category creation drawer ready.')}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>+ New Category</span>
        </button>
      </div>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden flex flex-col justify-between hover:border-border-medium transition-all group"
          >
            <div>
              <div className="h-44 w-full relative overflow-hidden bg-surface-low">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-primary/70 via-transparent to-transparent flex items-end p-4">
                  <div className="text-white">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-gold/90 text-white">
                      {cat.slug}
                    </span>
                    <h3 className="font-serif text-[18px] font-medium mt-1 leading-snug">
                      {cat.name}
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <p className="text-[12.5px] text-secondary leading-relaxed">
                  {cat.description}
                </p>

                <div className="flex items-center justify-between text-[12px] pt-3 border-t border-border-subtle">
                  <span className="text-secondary font-medium">
                    Products: <strong className="text-primary">{cat.productCount} SKUs</strong>
                  </span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-green-bg text-accent-green">
                    {cat.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-surface-low border-t border-border-subtle flex items-center justify-between text-[12px]">
              <span className="text-tertiary">
                {cat.featured ? 'Featured on Storefront' : 'Standard Catalog'}
              </span>
              <button
                onClick={() => triggerToast(`Editing category: ${cat.name}`)}
                className="font-bold text-primary underline hover:text-gold flex items-center gap-1"
              >
                <span>Configure</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
