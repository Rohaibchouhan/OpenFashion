'use client';

import { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  Package,
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  ExternalLink,
  Tag,
  Scissors,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

export default function AdminProductsPage() {
  const {
    products,
    openProductModal,
    toggleProductStatus,
    deleteProduct,
    triggerToast,
    fetchDashboardData,
    isLoaded
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredProducts = products.filter((p) => {
    const prodTitle = p.title || p.name || '';
    const matchesSearch =
      prodTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.id && p.id.toLowerCase().includes(searchQuery.toLowerCase()));
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.subtitle.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter;
    const matchesGender = genderFilter === 'ALL' || p.gender === genderFilter;
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;

    return matchesSearch && matchesCategory && matchesGender && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Fashion Products Catalog
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage men's and women's clothing, sizes, colors, pricing margins, and online catalog status.
          </p>
        </div>

        <button
          onClick={() => openProductModal()}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>+ Add Product</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, SKU, or category..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Collections</option>
            <option value="Tailoring">Tailoring</option>
            <option value="Knitwear">Knitwear</option>
            <option value="Eveningwear">Eveningwear</option>
            <option value="Outerwear">Outerwear</option>
            <option value="Footwear">Footwear</option>
            <option value="Leather Goods">Leather Goods</option>
            <option value="Accessories">Accessories</option>
          </select>

          {/* Gender Filter */}
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Genders</option>
            <option value="Women">Women</option>
            <option value="Men">Men</option>
            <option value="Unisex">Unisex</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Garment Identity</th>
                <th className="py-3 px-4">SKU Code</th>
                <th className="py-3 px-4">Collection & Gender</th>
                <th className="py-3 px-4">Retail Price</th>
                <th className="py-3 px-4">Cost & Margin</th>
                <th className="py-3 px-4">Global Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((prod) => (
                  <tr key={prod.id} className="hover:bg-surface-low/80 transition-colors">
                    {/* Thumbnail & Title */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={prod.image}
                          alt={prod.title}
                          className="w-12 h-14 object-cover rounded-lg border border-border-subtle bg-surface-low shrink-0"
                        />
                        <div className="min-w-0 max-w-xs">
                          <div className="font-semibold text-primary truncate">{prod.title}</div>
                          <div className="text-[11.5px] text-tertiary truncate">{prod.subtitle}</div>
                        </div>
                      </div>
                    </td>

                    {/* SKU */}
                    <td className="py-3 px-4 font-mono text-[12px] text-secondary font-medium">
                      {prod.sku}
                    </td>

                    {/* Category & Gender */}
                    <td className="py-3 px-4">
                      <span className="font-medium text-primary">{prod.category}</span>
                      <span className="text-[11px] text-tertiary block">{prod.gender}</span>
                    </td>

                    {/* Retail Price */}
                    <td className="py-3 px-4 font-bold text-primary">
                      ${prod.price.toFixed(2)}
                      {prod.compareAtPrice && (
                        <span className="text-[11px] text-tertiary line-through block font-normal">
                          ${prod.compareAtPrice.toFixed(2)}
                        </span>
                      )}
                    </td>

                    {/* Cost & Margin */}
                    <td className="py-3 px-4">
                      <span className="text-secondary font-medium">${prod.cost.toFixed(2)}</span>
                      <span className="text-[11px] font-bold text-emerald-700 block">
                        {prod.margin} margin
                      </span>
                    </td>

                    {/* Stock */}
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          prod.stock <= prod.lowStockThreshold
                            ? 'text-accent-crimson'
                            : 'text-primary'
                        }`}
                      >
                        {prod.stock} units
                      </span>
                      <span className="text-[11px] text-tertiary block">
                        {prod.variants?.length || 1} variants
                      </span>
                    </td>

                    {/* Status Toggle */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => toggleProductStatus(prod.id)}
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full transition-colors ${
                          prod.status === 'Active'
                            ? 'bg-accent-green-bg text-accent-green hover:bg-emerald-100'
                            : prod.status === 'Low Stock'
                            ? 'bg-accent-crimson-bg text-accent-crimson'
                            : 'bg-surface-highest text-secondary hover:bg-surface-high'
                        }`}
                      >
                        {prod.status}
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openProductModal(prod)}
                          className="p-1.5 text-secondary hover:text-primary hover:bg-surface-highest rounded-lg transition-colors"
                          title="Edit Garment"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Archive product "${prod.title}"?`)) {
                              deleteProduct(prod.id);
                            }
                          }}
                          className="p-1.5 text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg rounded-lg transition-colors"
                          title="Archive Product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No luxury garments found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
