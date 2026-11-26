'use client';

import { useMemo, useState } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  AlertTriangle,
  X,
  Tag,
} from 'lucide-react';
import { Promotion } from '@/types';

export default function AdminDiscountsPage() {
  const {
    discounts,
    toggleDiscountStatus,
    openDiscountModal,
    deleteDiscount,
  } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'created-desc' | 'expiry-asc' | 'expiry-desc'>('created-desc');

  const [viewingDiscount, setViewingDiscount] = useState<Promotion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Promotion | null>(null);

  const filteredDiscounts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return discounts
      .filter((d) => {
        const matchesSearch =
          !q ||
          d.code.toLowerCase().includes(q) ||
          (d.title || '').toLowerCase().includes(q) ||
          (d.description || '').toLowerCase().includes(q);

        const matchesStatus =
          statusFilter === 'ALL' || d.status.toLowerCase() === statusFilter.toLowerCase();

        const isFixed =
          d.discountType === 'fixed' ||
          String(d.type || '').toLowerCase().includes('fixed');
        const matchesType =
          typeFilter === 'ALL' ||
          (typeFilter === 'percentage' && !isFixed) ||
          (typeFilter === 'fixed' && isFixed);

        return matchesSearch && matchesStatus && matchesType;
      })
      .sort((a, b) => {
        if (sortBy === 'expiry-asc') {
          return (
            new Date(a.endDate || a.validUntil || 0).getTime() -
            new Date(b.endDate || b.validUntil || 0).getTime()
          );
        }
        if (sortBy === 'expiry-desc') {
          return (
            new Date(b.endDate || b.validUntil || 0).getTime() -
            new Date(a.endDate || a.validUntil || 0).getTime()
          );
        }
        return (
          new Date(b.createdAt || b.startDate || 0).getTime() -
          new Date(a.createdAt || a.startDate || 0).getTime()
        );
      });
  }, [discounts, searchQuery, statusFilter, typeFilter, sortBy]);

  const hasFilters = searchQuery.trim() !== '' || statusFilter !== 'ALL' || typeFilter !== 'ALL';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Discounts &amp; Promotional Codes
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Create, edit, and manage store coupon codes, percentage/fixed discounts, and usage limits.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openDiscountModal(null)}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>Create Discount Code</span>
        </button>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by coupon code or discount name..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            aria-label="Filter by discount type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Types</option>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount ($)</option>
          </select>

          <select
            aria-label="Sort discounts"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'created-desc' | 'expiry-asc' | 'expiry-desc')}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="created-desc">Newest Created</option>
            <option value="expiry-asc">Expiring Soonest</option>
            <option value="expiry-desc">Expiring Latest</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-[12px] font-semibold text-primary underline hover:text-gold"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Discounts Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Promo Code</th>
                <th className="py-3 px-4">Campaign Title</th>
                <th className="py-3 px-4">Type &amp; Value</th>
                <th className="py-3 px-4">Min. Spend</th>
                <th className="py-3 px-4">Redemptions</th>
                <th className="py-3 px-4">Valid Until</th>
                <th className="py-3 px-4">Targeting</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {discounts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-tertiary">
                    <p className="font-medium text-primary">No discounts created yet</p>
                    <p className="text-[12px] mt-1">
                      Create a promotional code to offer percentage or fixed discounts.
                    </p>
                    <button
                      type="button"
                      onClick={() => openDiscountModal(null)}
                      className="mt-3 px-4 py-1.5 rounded-lg bg-primary text-white text-[12px] font-semibold hover:bg-primary-soft transition-colors"
                    >
                      Create Discount Code
                    </button>
                  </td>
                </tr>
              ) : filteredDiscounts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-tertiary">
                    <p className="font-medium text-primary">No discounts match your filters</p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-2 text-[12px] font-semibold text-primary underline hover:text-gold"
                    >
                      Clear Filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredDiscounts.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-low/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-primary whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded bg-surface-low border border-border-subtle">
                        {d.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-primary">
                      <div>{d.title}</div>
                      {d.description && (
                        <div className="text-[11px] font-normal text-tertiary line-clamp-1">
                          {d.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-primary">{d.value}</span>
                      <span className="text-[11px] text-tertiary block">{d.type}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-secondary whitespace-nowrap">
                      {d.minOrder || `$${d.minSpend ?? 0}`}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-primary">{d.timesUsed ?? 0}</span>
                      <span className="text-tertiary"> / {d.usageLimit ?? '∞'} max</span>
                    </td>
                    <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                      {d.endDate || d.validUntil || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-secondary">
                      {d.scope || 'All Products'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleDiscountStatus(d.id)}
                        className={`text-[11px] font-bold px-3 py-1 rounded-full transition-colors ${
                          d.status === 'Active'
                            ? 'bg-accent-green-bg text-accent-green hover:bg-emerald-100'
                            : 'bg-surface-highest text-secondary hover:bg-surface-high'
                        }`}
                      >
                        {d.status}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingDiscount(d)}
                          title="View Details"
                          className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-high transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDiscountModal(d)}
                          title="Edit Discount"
                          className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-high transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          title="Delete Discount"
                          className="p-1.5 rounded-lg text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Discount Details Modal */}
      {viewingDiscount && (
        <div
          onClick={() => setViewingDiscount(null)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md overflow-hidden"
          >
            <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-gold" />
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  {viewingDiscount.code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingDiscount(null)}
                className="p-1 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px]">
              <div>
                <span className="text-[11px] font-bold uppercase text-tertiary">Campaign Name</span>
                <p className="font-semibold text-primary mt-0.5">{viewingDiscount.title}</p>
              </div>
              {viewingDiscount.description && (
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Description</span>
                  <p className="text-secondary mt-0.5">{viewingDiscount.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border-subtle">
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Value</span>
                  <p className="font-bold text-primary">
                    {viewingDiscount.value} ({viewingDiscount.type})
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Min. Spend</span>
                  <p className="font-medium text-primary">
                    {viewingDiscount.minOrder || `$${viewingDiscount.minSpend ?? 0}`}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Start Date</span>
                  <p className="text-secondary">{viewingDiscount.startDate || '—'}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Expires</span>
                  <p className="text-secondary">
                    {viewingDiscount.endDate || viewingDiscount.validUntil || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Targeting</span>
                  <p className="text-secondary">{viewingDiscount.scope || 'All Products'}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase text-tertiary">Redemptions</span>
                  <p className="text-primary font-medium">
                    {viewingDiscount.timesUsed ?? 0} / {viewingDiscount.usageLimit ?? '∞'}
                  </p>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-border-subtle bg-surface-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewingDiscount;
                  setViewingDiscount(null);
                  openDiscountModal(target);
                }}
                className="px-4 py-1.5 rounded-lg bg-primary text-white text-[12.5px] font-semibold"
              >
                Edit Discount
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-accent-crimson-bg text-accent-crimson flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-serif text-[20px] font-medium text-primary">
                Delete Discount Code?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="font-mono">{deleteTarget.code}</strong> ({deleteTarget.title})?
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteDiscount(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-5 py-2 rounded-lg bg-accent-crimson hover:bg-red-700 text-white text-[13px] font-semibold"
              >
                Delete Discount
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
