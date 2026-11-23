'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import {
  Search,
  Sparkles,
  Download,
  Crown,
} from 'lucide-react';

function CustomersContent() {
  const { customers, openCustomerModal, triggerToast } = useAdminStore();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'vip') {
      setActiveTab('VIP');
    }
  }, [searchParams]);

  const filtered = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery));

    const matchesTab =
      activeTab === 'ALL' ||
      (activeTab === 'VIP' && c.tier === 'VIP') ||
      (activeTab === 'REGULAR' && c.tier === 'Regular');

    return matchesSearch && matchesTab;
  });

  const handleExportCSV = () => {
    triggerToast('Exporting Customer Directory (.csv)...');
    setTimeout(() => {
      let csv = 'Customer ID,Name,Email,Phone,Tier,Total Spend,Orders Count,Last Order\n';
      filtered.forEach((c) => {
        csv += `"${c.id}","${c.name}","${c.email}","${c.phone}","${c.tier}","${c.lifetimeSpend}",${c.ordersCount},"${c.lastOrderDate}"\n`;
      });
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `velora_customers_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Customer roster downloaded.');
    }, 500);
  };

  const vipCount = customers.filter((c) => c.tier === 'VIP').length;
  const regularCount = customers.filter((c) => c.tier !== 'VIP').length;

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
            {customers.length}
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

        <div className="text-[12.5px] text-tertiary">
          Showing <strong>{filtered.length}</strong> of {customers.length} customer records
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Customer</th>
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
              {filtered.length > 0 ? (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openCustomerModal(c.id)}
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
                      {c.phone}
                    </td>
                    <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                      {c.shippingAddress?.city}, {c.shippingAddress?.country}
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
                        onClick={() => openCustomerModal(c.id)}
                        className="text-[12px] font-bold text-primary underline hover:text-gold mr-2"
                      >
                        View Profile
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No customers found matching your search.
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

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-secondary">Loading customers...</div>}>
      <CustomersContent />
    </Suspense>
  );
}
