'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminStore } from '@/store/admin-store';
import {
  Search,
  ChevronRight,
} from 'lucide-react';

export default function AdminReturnsPage() {
  const {
    returns,
    exchanges,
    supportRequests,
    updateExchangeStatus,
    replySupportRequest,
    fetchDashboardData,
    isLoaded,
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [sectionTab, setSectionTab] = useState<'returns' | 'exchanges' | 'support'>('returns');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});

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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Accepted':
      case 'Approved & Refunded':
      case 'Store Credit Issued':
      case 'Completed':
        return 'bg-accent-green-bg text-accent-green border border-accent-green/20';
      case 'Approved':
      case 'Awaiting Shipment':
      case 'In Transit':
      case 'Received':
      case 'Inspection':
      case 'Refund Pending':
      case 'Inspection Passed':
      case 'Exchange Authorized':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'Rejected':
      case 'Declined After Inspection':
      case 'Inspection Failed':
      case 'Cancelled':
        return 'bg-accent-crimson-bg text-accent-crimson border border-accent-crimson/20';
      case 'Requested':
      case 'Under Review':
      case 'Pending Review':
      default:
        return 'bg-gold-light text-gold border border-gold-border';
    }
  };

  const statusTabs = [
    { label: 'All Returns', value: 'ALL', count: returns.length },
    { label: 'Requested', value: 'requested', count: returns.filter((r) => r.status === 'Requested' || r.status === 'Pending Review').length },
    { label: 'Under Review', value: 'under-review', count: returns.filter((r) => r.status === 'Under Review').length },
    { label: 'Approved', value: 'approved', count: returns.filter((r) => r.status === 'Approved').length },
    { label: 'Received', value: 'received', count: returns.filter((r) => r.status === 'Received' || r.status === 'Inspection').length },
    { label: 'Accepted', value: 'accepted', count: returns.filter((r) => r.status === 'Accepted' || r.status === 'Refund Pending').length },
    { label: 'Completed', value: 'completed', count: returns.filter((r) => r.status === 'Completed' || r.status === 'Approved & Refunded').length },
    { label: 'Rejected', value: 'rejected', count: returns.filter((r) => r.status === 'Rejected' || r.status === 'Declined After Inspection').length },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="pb-4 border-b border-border-subtle flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-secondary font-semibold">
            <span className="text-gold font-serif">VELORA FASHION STORE</span>
            <span>•</span>
            <span>CUSTOMER SERVICE & FULFILLMENT</span>
          </div>
          <h1 className="font-serif text-[28px] md:text-[34px] font-medium text-primary mt-1 tracking-tight">
            Returns, Exchanges & Support
          </h1>
          <p className="text-[13.5px] text-secondary mt-1 max-w-2xl">
            Review customer return requests, inspect returned garments, authorize exchanges, process refunds, and reply to support tickets.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border-subtle bg-white p-0.5 self-start">
          <button
            type="button"
            onClick={() => setSectionTab('returns')}
            className={`px-3.5 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
              sectionTab === 'returns' ? 'bg-primary text-white' : 'text-secondary hover:text-primary'
            }`}
          >
            Returns ({returns.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('exchanges')}
            className={`px-3.5 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
              sectionTab === 'exchanges' ? 'bg-primary text-white' : 'text-secondary hover:text-primary'
            }`}
          >
            Exchanges ({exchanges.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('support')}
            className={`px-3.5 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
              sectionTab === 'support' ? 'bg-primary text-white' : 'text-secondary hover:text-primary'
            }`}
          >
            Support ({supportRequests.length})
          </button>
        </div>
      </div>

      {sectionTab === 'returns' && (
        <>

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
        </>
      )}

      {sectionTab === 'exchanges' && (
        <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                  <th className="py-3.5 px-4">Exchange ID</th>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Original -&gt; Replacement</th>
                  <th className="py-3.5 px-4">Price Diff</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {exchanges.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-tertiary">No exchange requests found.</td>
                  </tr>
                ) : (
                  exchanges.map((ex) => (
                    <tr key={ex.id} className="hover:bg-surface-low/60">
                      <td className="py-3.5 px-4 font-mono font-semibold text-primary">{ex.id}</td>
                      <td className="py-3.5 px-4">#{ex.orderNumber || ex.orderId}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-primary">
                          {ex.originalItem.title || ex.originalItem.sku} ({ex.originalItem.size || 'Std'}) -&gt;{' '}
                          {ex.replacementItem.title} ({ex.replacementItem.size || 'Std'})
                        </div>
                        <div className="text-[11px] text-tertiary">Qty: {ex.quantity} • {ex.reason}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {ex.priceDifference === 0 ? '$0.00' : `${ex.priceDifference > 0 ? '+' : ''}$${ex.priceDifference.toFixed(2)}`}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${getStatusBadge(ex.status)}`}>
                          {ex.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {ex.status === 'Requested' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateExchangeStatus(ex.id, 'Approved')}
                              className="px-2.5 py-1 rounded bg-primary text-white text-[11px] font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => updateExchangeStatus(ex.id, 'Rejected')}
                              className="px-2.5 py-1 rounded border border-red-200 text-red-700 text-[11px] font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {ex.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={() => updateExchangeStatus(ex.id, 'Dispatched')}
                            className="px-2.5 py-1 rounded bg-primary text-white text-[11px] font-semibold"
                          >
                            Mark Dispatched
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sectionTab === 'support' && (
        <div className="space-y-4">
          {supportRequests.length === 0 ? (
            <div className="bg-white rounded-xl border border-border-subtle p-10 text-center text-tertiary text-[13px]">
              No customer support requests submitted yet.
            </div>
          ) : (
            supportRequests.map((ticket) => (
              <div key={ticket.id} className="bg-white rounded-xl border border-border-subtle p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-gold">{ticket.ticketReference}</span>
                    <h3 className="font-serif text-[17px] font-medium text-primary">{ticket.subject}</h3>
                    <p className="text-[12px] text-secondary">
                      {ticket.name} ({ticket.email}) {ticket.orderNumber ? `• Order #${ticket.orderNumber}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface-low border border-border-subtle text-primary">
                    {ticket.status}
                  </span>
                </div>
                <p className="text-[13px] text-secondary bg-surface-low/60 p-3 rounded-lg">{ticket.message}</p>
                {ticket.responses && ticket.responses.length > 0 && (
                  <div className="space-y-1.5 pl-3 border-l-2 border-gold/50">
                    {ticket.responses.map((msg) => (
                      <div key={msg.id} className="text-[12px]">
                        <span className="font-semibold text-primary">{msg.senderName} ({msg.senderType}):</span>{' '}
                        <span className="text-secondary">{msg.message}</span>
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = (replyTextMap[String(ticket.id)] || '').trim();
                    if (!text) return;
                    const res = await replySupportRequest(ticket.id, text, 'In Progress');
                    if (res.ok) {
                      setReplyTextMap((prev) => ({ ...prev, [String(ticket.id)]: '' }));
                    }
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={replyTextMap[String(ticket.id)] || ''}
                    onChange={(e) => setReplyTextMap((prev) => ({ ...prev, [String(ticket.id)]: e.target.value }))}
                    placeholder="Write official staff response..."
                    className="flex-1 text-[12.5px] border border-border-subtle rounded-lg px-3 py-1.5 bg-surface-low"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-primary text-white text-[12px] font-semibold"
                  >
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => replySupportRequest(ticket.id, 'Resolved by customer care.', 'Resolved')}
                    className="px-3 py-1.5 rounded-lg border border-border-subtle text-[12px] font-semibold text-primary hover:bg-surface-low"
                  >
                    Resolve
                  </button>
                </form>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
