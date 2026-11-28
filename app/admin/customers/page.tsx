'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import { Customer } from '@/types';
import {
  Search,
  Sparkles,
  Download,
  Crown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';

function CustomersContent() {
  const { customers: storeCustomers, openCustomerModal, triggerToast } = useAdminStore();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'VIP' | 'REGULAR'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [apiCustomers, setApiCustomers] = useState<Customer[] | null>(null);
  const [summary, setSummary] = useState<{ total: number; vipCount: number; regularCount: number; activeCount: number } | null>(null);
  const [meta, setMeta] = useState<{ current_page: number; last_page: number; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'vip') {
      setActiveTab('VIP');
    }
  }, [searchParams]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getCustomers({
        search: searchQuery || undefined,
        tier: activeTab === 'VIP' ? 'VIP' : activeTab === 'REGULAR' ? 'Regular' : undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        page,
        per_page: 25,
      });
      setApiCustomers(res?.data?.customers || []);
      if (res?.data?.summary) {
        setSummary(res.data.summary as any);
      }
      if (res?.meta) {
        setMeta({
          current_page: res.meta.current_page ?? page,
          last_page: res.meta.last_page ?? 1,
          total: res.meta.total ?? 0,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load customers.');
      setApiCustomers(null);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, activeTab, statusFilter, page]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, activeTab, statusFilter]);

  const displayedCustomers = apiCustomers ?? storeCustomers;

  const handleExportCSV = () => {
    let csv = 'Customer ID,Name,Email,Phone,Status,Tier,Total Spend,Orders Count,Last Order\n';
    displayedCustomers.forEach((c) => {
      csv += `"${c.id}","${c.name}","${c.email}","${c.phone || ''}","${(c as any).status || 'Active'}","${c.tier || ''}","${c.lifetimeSpend || ''}",${c.ordersCount ?? c.totalOrders},"${c.lastOrderDate || ''}"\n`;
    });
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_customers_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Customer roster (.csv) downloaded.');
  };

  const totalCount = summary?.total ?? displayedCustomers.length;
  const vipCount = summary?.vipCount ?? displayedCustomers.filter((c) => c.tier === 'VIP').length;
  const regularCount = summary?.regularCount ?? displayedCustomers.filter((c) => c.tier !== 'VIP').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Customer Directory & VIP Tiers
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage registered store customers, purchase frequencies, lifetime spending, and VIP loyalty status.
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="px-3.5 py-2 rounded-lg border border-border-subtle hover:bg-white text-[13px] font-semibold text-primary flex items-center gap-1.5 bg-surface-low transition-colors shadow-2xs self-start md:self-auto"
        >
          <Download className="w-4 h-4 text-secondary" />
          <span>Export Customers (.csv)</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[13px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Segment Tabs */}
      <div className="flex items-center gap-2 border-b border-border-subtle pb-1">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-4 py-2 text-[13px] font-medium border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'ALL'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <span>All Customers</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-surface-highest text-secondary">
            {totalCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('VIP')}
          className={`px-4 py-2 text-[13px] font-medium border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'VIP'
              ? 'border-gold text-gold font-semibold'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <Crown className="w-3.5 h-3.5 text-gold" />
          <span>VIP Customers</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-gold-light text-gold border border-gold-border">
            {vipCount}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('REGULAR')}
          className={`px-4 py-2 text-[13px] font-medium border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'REGULAR'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <span>Regular Customers</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-surface-highest text-secondary">
            {regularCount}
          </span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customers by name, email, phone..."
              className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-40 px-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        <div className="text-[12.5px] text-tertiary">
          {loading ? 'Loading...' : (
            <>Showing <strong>{displayedCustomers.length}</strong> of {meta?.total ?? totalCount} customer records</>
          )}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Loyalty Tier</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-center">Orders</th>
                <th className="py-3 px-4">Lifetime Spend</th>
                <th className="py-3 px-4">Last Order</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {loading && displayedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-tertiary">
                    Loading customer directory...
                  </td>
                </tr>
              ) : displayedCustomers.length > 0 ? (
                displayedCustomers.map((c) => {
                  const status = (c as any).status || 'Active';
                  return (
                    <tr
                      key={c.id}
                      onClick={() => openCustomerModal(String(c.id))}
                      className="hover:bg-surface-low/80 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary text-white font-serif text-[13px] flex items-center justify-center shrink-0 shadow-xs">
                            {c.initials}
                          </div>
                          <div>
                            <div className="font-semibold text-primary">{c.name}</div>
                            <div className="text-[11.5px] text-tertiary">{c.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : status === 'Suspended'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-surface-highest text-secondary'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            c.tier === 'VIP'
                              ? 'bg-gold-light text-gold border border-gold-border'
                              : 'bg-surface-highest text-secondary'
                          }`}
                        >
                          {c.tier === 'VIP' && <Sparkles className="w-3 h-3" />}
                          {c.tierLabel || c.tier}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                        {c.phone || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                        {c.shippingAddress?.city ? `${c.shippingAddress.city}, ${c.shippingAddress.country}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-primary">
                        {c.ordersCount}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-primary whitespace-nowrap">
                        {c.lifetimeSpend}
                      </td>
                      <td className="py-3.5 px-4 text-tertiary whitespace-nowrap">
                        {c.lastOrderDate}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openCustomerModal(String(c.id))}
                          className="text-[12px] font-bold text-primary underline hover:text-gold mr-2"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-tertiary">
                    No customers found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="px-4 py-3 border-t border-border-subtle bg-surface-lowest flex items-center justify-between text-[12.5px]">
            <span className="text-secondary">
              Page {meta.current_page} of {meta.last_page}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-border-subtle bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-border-subtle bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-secondary">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}
