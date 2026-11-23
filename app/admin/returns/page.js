'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminStore } from '@/store/admin-store';
import {
  RotateCcw,
  Search,
  ChevronRight,
  ArrowRight,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Sparkles
} from 'lucide-react';

export default function AdminReturnsPage() {
  const { returns, fetchDashboardData, isLoaded } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredReturns = returns.filter((ret) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      ret.id.toLowerCase().includes(q) ||
      ret.orderId.toLowerCase().includes(q) ||
      ret.customerName.toLowerCase().includes(q) ||
      (ret.productName || ret.product?.name || '').toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === 'ALL' ||
      ret.status.toLowerCase().replace(/\s+/g, '-') === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved & Refunded':
      case 'Store Credit Issued':
      case 'Completed':
        return 'bg-accent-green-bg text-accent-green border border-accent-green/20';
      case 'Inspection Passed':
      case 'Exchange Authorized':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'Rejected':
      case 'Inspection Failed':
        return 'bg-accent-crimson-bg text-accent-crimson border border-accent-crimson/20';
      case 'Pending Review':
      default:
        return 'bg-gold-light text-gold border border-gold-border';
    }
  };

  const statusTabs = [
    { label: 'All Returns', value: 'ALL', count: returns.length },
    {
      label: 'Pending Review',
      value: 'pending-review',
      count: returns.filter((r) => r.status === 'Pending Review').length
    },
    {
      label: 'Inspection Passed',
      value: 'inspection-passed',
      count: returns.filter((r) => r.status === 'Inspection Passed').length
    },
    {
      label: 'Approved & Refunded',
      value: 'approved-&-refunded',
      count: returns.filter((r) => r.status === 'Approved & Refunded').length
    },
    {
      label: 'Rejected',
      value: 'rejected',
      count: returns.filter((r) => r.status === 'Rejected').length
    }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="pb-4 border-b border-border-subtle">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-secondary font-semibold">
          <span className="text-gold font-serif">VELORA FASHION STORE</span>
          <span>•</span>
          <span>CUSTOMER SERVICE & FULFILLMENT</span>
        </div>
        <h1 className="font-serif text-[28px] md:text-[34px] font-medium text-primary mt-1 tracking-tight">
          Returns, Exchanges & Refunds
        </h1>
        <p className="text-[13.5px] text-secondary mt-1 max-w-2xl">
          Review customer return requests, inspect returned garments, authorize exchanges, and process store refunds.
        </p>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[13px]">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === tab.value
                  ? 'bg-primary text-white font-semibold shadow-xs'
                  : 'bg-white border border-border-subtle text-secondary hover:text-primary hover:bg-surface-low'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-semibold px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.value
                    ? 'bg-white/20 text-white'
                    : 'bg-surface-highest text-secondary'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search return ID, order, patron..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary shadow-2xs"
          />
        </div>
      </div>

      {/* Clean, Streamlined Returns Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3.5 px-4">Return ID</th>
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Product</th>
                <th className="py-3.5 px-4">Refund Amount</th>
                <th className="py-3.5 px-4">Return Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredReturns.length > 0 ? (
                filteredReturns.map((ret) => (
                  <tr
                    key={ret.id}
                    className="hover:bg-surface-low/70 transition-colors group"
                  >
                    {/* 1. Return ID */}
                    <td className="py-4 px-4 font-mono font-semibold text-primary whitespace-nowrap">
                      <span className="bg-surface-low px-2 py-1 rounded border border-border-subtle">
                        #{ret.id}
                      </span>
                    </td>

                    {/* 2. Order ID */}
                    <td className="py-4 px-4 font-serif font-medium text-primary whitespace-nowrap">
                      #{ret.orderId}
                    </td>

                    {/* 3. Customer Name */}
                    <td className="py-4 px-4 font-semibold text-primary whitespace-nowrap">
                      {ret.customerName}
                    </td>

                    {/* 4. Product */}
                    <td className="py-4 px-4 text-primary font-medium truncate max-w-xs">
                      {ret.productName || ret.product?.name}
                    </td>

                    {/* 5. Refund Amount */}
                    <td className="py-4 px-4 font-serif font-bold text-primary whitespace-nowrap">
                      {ret.refundAmount}
                    </td>

                    {/* 6. Return Status */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${getStatusBadge(
                          ret.status
                        )}`}
                      >
                        {ret.status}
                      </span>
                    </td>

                    {/* 7. Action: View Details Button */}
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/returns/${ret.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-surface-low hover:bg-primary text-primary hover:text-white border border-border-subtle hover:border-primary text-[12px] font-semibold transition-all shadow-2xs group-hover:border-border-medium"
                      >
                        <span>View Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-tertiary">
                    No returns found matching the current criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-3.5 bg-surface-low/60 border-t border-border-subtle flex items-center justify-between text-[12px] text-tertiary">
          <span>
            Showing {filteredReturns.length} of {returns.length} total return commissions
          </span>
          <span>Click "View Details" to inspect garment condition and authorize actions</span>
        </div>
      </div>
    </div>
  );
}
