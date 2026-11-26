'use client';

import { useState, useMemo } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Plus, Search, Edit, Trash2, AlertTriangle } from 'lucide-react';
import { ProductCategory } from '@/types';

export default function AdminCategoriesPage() {
  const {
    categories,
    products,
    openCategoryModal,
    toggleCategoryStatus,
    deleteCategory,
  } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [parentFilter, setParentFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'products'>('name');
  const [deleteTarget, setDeleteTarget] = useState<{
    category: ProductCategory;
    productCount: number;
  } | null>(null);

  const getProductCountForCategory = (cat: ProductCategory) => {
    const storeMatches = products.filter(
      (p) =>
        p.category?.toLowerCase() === cat.slug.toLowerCase() ||
        p.category?.toLowerCase() === cat.name.toLowerCase()
    ).length;
    return storeMatches > 0 ? storeMatches : cat.productCount ?? cat.itemCount ?? 0;
  };

  const filteredCategories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return categories
      .filter((cat) => {
        const matchesSearch =
          !q ||
          cat.name.toLowerCase().includes(q) ||
          cat.slug.toLowerCase().includes(q) ||
          (cat.description || '').toLowerCase().includes(q);
        const catStatus = cat.status || 'Active';
        const matchesStatus =
          statusFilter === 'ALL' || catStatus.toLowerCase() === statusFilter.toLowerCase();
        const matchesParent =
          parentFilter === 'ALL' ||
          (parentFilter === 'top' && !cat.parentCategory) ||
          (cat.parentCategory || '').toLowerCase() === parentFilter.toLowerCase();
        return matchesSearch && matchesStatus && matchesParent;
      })
      .sort((a, b) => {
        if (sortBy === 'products') {
          return getProductCountForCategory(b) - getProductCountForCategory(a);
        }
        return a.name.localeCompare(b.name);
      });
  }, [categories, products, searchQuery, statusFilter, parentFilter, sortBy]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Fashion Categories &amp; Collections
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Organize clothing departments, subcategories, and storefront navigation hierarchies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCategoryModal()}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search categories or slugs..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <select
            value={parentFilter}
            onChange={(e) => setParentFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            <option value="top">Top-Level Only</option>
            <option value="men">Men</option>
            <option value="women">Women</option>
            <option value="unisex">Unisex</option>
            <option value="footwear">Footwear</option>
            <option value="accessories">Accessories</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'products')}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="products">Sort: Most Products</option>
          </select>
        </div>
      </div>

      {/* Categories Grid */}
      {filteredCategories.length === 0 ? (
        <div className="bg-white rounded-xl border border-border-subtle p-12 text-center text-[13px] text-tertiary">
          No categories match your current search or filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCategories.map((cat) => {
            const count = getProductCountForCategory(cat);
            const subs = (cat.subcategories || []).map((s) =>
              typeof s === 'string' ? s : s.name
            );
            const isActive = (cat.status || 'Active') === 'Active';

            return (
              <div
                key={cat.id}
                className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden flex flex-col justify-between hover:border-border-medium transition-all group"
              >
                <div>
                  <div className="h-44 w-full relative overflow-hidden bg-surface-low">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-tertiary text-xs">
                        No Image
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/75 via-transparent to-transparent flex items-end p-4">
                      <div className="text-white">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-gold/90 text-white">
                            {cat.slug}
                          </span>
                          {cat.parentCategory && (
                            <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded bg-white/20 text-white">
                              {cat.parentCategory}
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif text-[18px] font-medium mt-1 leading-snug">
                          {cat.name}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    {cat.description && (
                      <p className="text-[12.5px] text-secondary leading-relaxed line-clamp-2">
                        {cat.description}
                      </p>
                    )}

                    {subs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {subs.map((subName) => (
                          <span
                            key={subName}
                            className="text-[10.5px] px-2 py-0.5 rounded bg-surface-low border border-border-subtle text-secondary"
                          >
                            {subName}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[12px] pt-3 border-t border-border-subtle">
                      <span className="text-secondary font-medium">
                        Products: <strong className="text-primary">{count} SKUs</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCategoryStatus(cat.id)}
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-colors ${
                          isActive
                            ? 'bg-accent-green-bg text-accent-green hover:bg-emerald-100'
                            : 'bg-surface-highest text-secondary hover:bg-surface-high'
                        }`}
                      >
                        {cat.status || 'Active'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-surface-low border-t border-border-subtle flex items-center justify-between text-[12px]">
                  <span className="text-tertiary">
                    {cat.featured ? 'Featured on Storefront' : 'Standard Catalog'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openCategoryModal(cat)}
                      className="p-1.5 text-secondary hover:text-primary hover:bg-white rounded-lg transition-colors"
                      title="Edit Category"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ category: cat, productCount: count })}
                      className="p-1.5 text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg rounded-lg transition-colors"
                      title="Delete Category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Dialog with Product Safeguard */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent-crimson-bg text-accent-crimson flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  Delete Category
                </h3>
                <p className="text-[12.5px] text-secondary">
                  {deleteTarget.category.name}
                </p>
              </div>
            </div>

            {deleteTarget.productCount > 0 ? (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-[12.5px] text-amber-900 leading-relaxed">
                This category currently contains <strong>{deleteTarget.productCount} products</strong>. Please reassign or remove those products before deleting this category, or set it to <strong>Inactive</strong> instead.
              </div>
            ) : (
              <p className="text-[13px] text-secondary leading-relaxed">
                Are you sure you want to delete <strong>{deleteTarget.category.name}</strong>? This action removes the category from your local catalog state.
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-border-subtle text-[12.5px] font-semibold text-secondary hover:bg-surface-low"
              >
                Cancel
              </button>
              {deleteTarget.productCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    if ((deleteTarget.category.status || 'Active') === 'Active') {
                      toggleCategoryStatus(deleteTarget.category.id);
                    }
                    setDeleteTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-white text-[12.5px] font-semibold hover:bg-primary-soft"
                >
                  Set Inactive Instead
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    deleteCategory(deleteTarget.category.id);
                    setDeleteTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-accent-crimson text-white text-[12.5px] font-semibold hover:opacity-90"
                >
                  Delete Category
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
