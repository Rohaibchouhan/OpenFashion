'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Plus, Search, Edit, Trash2, Star, Sparkles } from 'lucide-react';
import { Product } from '@/types';

export default function AdminProductsPage() {
  const {
    products,
    categories,
    openProductModal,
    toggleProductStatus,
    toggleProductFeatured,
    toggleProductBestSeller,
    deleteProduct,
    fetchDashboardData,
    isLoaded,
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const itemsPerPage = 10;

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set).sort();
  }, [products]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.slug, c.name));
    products.forEach((p) => {
      if (p.category && !map.has(p.category)) {
        map.set(p.category, p.categoryName || p.category);
      }
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [categories, products]);

  const getProductStock = (p: Product) => {
    if (p.availableStock !== undefined) {
      return p.availableStock;
    }
    if (p.variants && p.variants.length > 0) {
      return p.variants.reduce((sum, v) => sum + (v.availableStock ?? v.available ?? v.stock ?? 0), 0);
    }
    return p.stock ?? 0;
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products
      .filter((p) => {
        const prodTitle = p.title || p.name || '';
        const prodSku = p.sku || p.defaultSku || '';
        const matchesSearch =
          !q ||
          prodTitle.toLowerCase().includes(q) ||
          prodSku.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.subcategory || '').toLowerCase().includes(q);

        const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter;
        const matchesGender =
          genderFilter === 'ALL' || (p.gender || '').toLowerCase() === genderFilter.toLowerCase();
        const matchesBrand = brandFilter === 'ALL' || p.brand === brandFilter;
        const prodStatus = p.status || 'Active';
        const matchesStatus = statusFilter === 'ALL' || prodStatus === statusFilter;

        const qty = getProductStock(p);
        const lowThreshold = p.lowStockThreshold ?? 5;
        const matchesStock =
          stockFilter === 'ALL' ||
          (stockFilter === 'in-stock' && qty > lowThreshold) ||
          (stockFilter === 'low-stock' && qty > 0 && qty <= lowThreshold) ||
          (stockFilter === 'out-of-stock' && qty <= 0);

        return (
          matchesSearch &&
          matchesCategory &&
          matchesGender &&
          matchesBrand &&
          matchesStatus &&
          matchesStock
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return (a.title || a.name).localeCompare(b.title || b.name);
        if (sortBy === 'price-low') return a.price - b.price;
        if (sortBy === 'price-high') return b.price - a.price;
        if (sortBy === 'stock-low') return getProductStock(a) - getProductStock(b);
        return 0;
      });
  }, [
    products,
    searchQuery,
    categoryFilter,
    genderFilter,
    brandFilter,
    statusFilter,
    stockFilter,
    sortBy,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, genderFilter, brandFilter, statusFilter, stockFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Fashion Products Catalog
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage men&apos;s and women&apos;s clothing, footwear, accessories, variants, pricing, and visibility.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openProductModal()}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, SKU, brand, or category..."
              className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="text-[12px] text-secondary">
            Showing <strong className="text-primary">{paginatedProducts.length}</strong> of{' '}
            <strong className="text-primary">{filteredProducts.length}</strong> products
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            {categoryOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Genders</option>
            <option value="men">Men</option>
            <option value="women">Women</option>
            <option value="unisex">Unisex</option>
          </select>

          {brandOptions.length > 0 && (
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Brands</option>
              {brandOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Inactive">Inactive</option>
            <option value="Archived">Archived</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Stock Levels</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock</option>
            <option value="out-of-stock">Out of Stock</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer ml-auto"
          >
            <option value="newest">Sort: Default</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="price-low">Sort: Price Low–High</option>
            <option value="price-high">Sort: Price High–Low</option>
            <option value="stock-low">Sort: Stock Low–High</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Category &amp; Gender</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Stock</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((prod) => {
                  const totalQty = getProductStock(prod);
                  const prodTitle = prod.title || prod.name;
                  const prodImg = prod.image || prod.images?.[0];
                  const prodSku = prod.sku || prod.defaultSku || '—';

                  return (
                    <tr key={prod.id} className="hover:bg-surface-low/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {prodImg && (
                            <img
                              src={prodImg}
                              alt={prodTitle}
                              className="w-12 h-14 object-cover rounded-lg border border-border-subtle bg-surface-low shrink-0"
                            />
                          )}
                          <div className="min-w-0 max-w-xs">
                            <div className="font-semibold text-primary truncate">{prodTitle}</div>
                            {prod.brand && (
                              <div className="text-[11px] text-secondary font-medium">{prod.brand}</div>
                            )}
                            {prod.subtitle && (
                              <div className="text-[11.5px] text-tertiary truncate">{prod.subtitle}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono text-[12px] text-secondary font-medium">
                        {prodSku}
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-primary capitalize">
                          {prod.categoryName || prod.category}
                        </span>
                        {prod.subcategory && (
                          <span className="text-[11px] text-tertiary block">{prod.subcategory}</span>
                        )}
                        {prod.gender && (
                          <span className="text-[11px] text-secondary capitalize block">{prod.gender}</span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-bold text-primary">
                        ${prod.price.toFixed(2)}
                        {(prod.originalPrice || prod.compareAtPrice) && (
                          <span className="text-[11px] text-tertiary line-through block font-normal">
                            ${(prod.originalPrice || prod.compareAtPrice || 0).toFixed(2)}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            totalQty <= (prod.lowStockThreshold ?? 5)
                              ? 'text-accent-crimson'
                              : 'text-primary'
                          }`}
                        >
                          {totalQty} avail
                        </span>
                        <span className="text-[11px] text-tertiary block">
                          {prod.totalStock !== undefined && prod.totalStock !== totalQty
                            ? `${prod.totalStock} on hand • `
                            : ''}
                          {prod.variants?.length || 0} variants
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleProductFeatured(prod.id)}
                            title="Toggle Featured"
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border transition-colors flex items-center gap-1 ${
                              prod.isFeatured
                                ? 'bg-gold-light text-gold border-gold-border'
                                : 'bg-surface-low text-tertiary border-border-subtle hover:text-primary'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Featured</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleProductBestSeller(prod.id)}
                            title="Toggle Best Seller"
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border transition-colors flex items-center gap-1 ${
                              prod.isBestSeller
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-surface-low text-tertiary border-border-subtle hover:text-primary'
                            }`}
                          >
                            <Star className="w-3 h-3" />
                            <span>Best</span>
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleProductStatus(prod.id)}
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full transition-colors ${
                            (prod.status || 'Active') === 'Active'
                              ? 'bg-accent-green-bg text-accent-green hover:bg-emerald-100'
                              : prod.status === 'Low Stock'
                              ? 'bg-accent-crimson-bg text-accent-crimson'
                              : 'bg-surface-highest text-secondary hover:bg-surface-high'
                          }`}
                        >
                          {prod.status || 'Active'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openProductModal(prod)}
                            className="p-1.5 text-secondary hover:text-primary hover:bg-surface-highest rounded-lg transition-colors"
                            title="Edit Product"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(prod)}
                            className="p-1.5 text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg rounded-lg transition-colors"
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No fashion products found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-border-subtle flex items-center justify-between text-[12px]">
            <span className="text-secondary">
              Page <strong className="text-primary">{currentPage}</strong> of{' '}
              <strong className="text-primary">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded border border-border-subtle bg-white text-primary disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded border border-border-subtle bg-white text-primary disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Product Confirmation Modal */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-serif text-[18px] font-medium text-primary">Delete Product</h3>
            <p className="text-[13px] text-secondary leading-relaxed">
              Are you sure you want to remove <strong>{deleteTarget.title || deleteTarget.name}</strong> from the local catalog?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-border-subtle text-[12.5px] font-semibold text-secondary hover:bg-surface-low"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-accent-crimson text-white text-[12.5px] font-semibold hover:opacity-90"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
