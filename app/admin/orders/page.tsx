'use client';

import { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  Search,
  Download,
  Plus,
} from 'lucide-react';

export default function AdminOrdersPage() {
  const {
    orders,
    openOrderDrawer,
    openNewOrderModal,
    triggerToast,
    fetchDashboardData,
    isLoaded,
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const filteredOrders = orders.filter((o) => {
    const custName = o.customer?.name || o.customerName || '';
    const custEmail = o.customer?.email || o.customerEmail || '';
    const orderRef = String(o.orderNumber || o.id || '').toLowerCase();
    const matchesSearch =
      orderRef.includes(searchQuery.toLowerCase()) ||
      String(o.id).toLowerCase().includes(searchQuery.toLowerCase()) ||
      custName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      custEmail.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === 'ALL' ||
      o.status.toLowerCase().replace(/\s+/g, '-') === statusFilter.toLowerCase();

    const payLower = (o.paymentStatus || '').toLowerCase();
    const matchesPayment =
      paymentFilter === 'ALL' ||
      (paymentFilter === 'paid' && payLower === 'paid') ||
      (paymentFilter === 'pending' && payLower === 'pending') ||
      (paymentFilter === 'failed' && payLower === 'failed') ||
      (paymentFilter === 'partially-refunded' && payLower === 'partially refunded') ||
      (paymentFilter === 'refunded' && payLower.includes('refunded')) ||
      (paymentFilter === 'cancelled' && payLower === 'cancelled');

    return matchesSearch && matchesStatus && matchesPayment;
  });

  const handleExportCSV = () => {
    let csv = 'Order ID,Customer Name,Customer Email,Date,Status,Payment Status,Total\n';
    filteredOrders.forEach((o) => {
      csv += `"${o.orderNumber || o.id}","${o.customer?.name || o.customerName || ''}","${o.customer?.email || o.customerEmail || ''}","${o.date}","${o.status}","${o.paymentStatus}",${o.total}\n`;
    });
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_orders_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Orders export (.csv) downloaded.');
  };

  const statusTabs = [
    { label: 'All Orders', value: 'ALL', count: orders.length },
    { label: 'Pending', value: 'pending', count: orders.filter((o) => o.status === 'Pending').length },
    { label: 'Awaiting Payment', value: 'awaiting-payment', count: orders.filter((o) => o.status === 'Awaiting Payment').length },
    { label: 'Confirmed', value: 'confirmed', count: orders.filter((o) => o.status === 'Confirmed').length },
    { label: 'Processing', value: 'processing', count: orders.filter((o) => o.status === 'Processing').length },
    { label: 'Shipped', value: 'shipped', count: orders.filter((o) => o.status === 'Shipped').length },
    { label: 'Delivered', value: 'delivered', count: orders.filter((o) => o.status === 'Delivered').length },
    { label: 'Cancelled', value: 'cancelled', count: orders.filter((o) => o.status === 'Cancelled').length },
    { label: 'Failed', value: 'failed', count: orders.filter((o) => o.status === 'Failed').length },
    { label: 'Refunded', value: 'refunded', count: orders.filter((o) => o.status === 'Refunded' || o.status === 'Partially Refunded').length },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Customer Orders & Fulfillment
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage online orders, track carrier fulfillment, print invoices, and issue customer refunds.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg border border-border-subtle hover:bg-white text-[13px] font-semibold text-primary flex items-center gap-1.5 bg-surface-low transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-secondary" />
            <span>Export Orders (.csv)</span>
          </button>
          <button
            onClick={openNewOrderModal}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-gold" />
            <span>+ Create Order</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-border-subtle text-[13px]">
        {statusTabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3.5 py-2 font-medium whitespace-nowrap transition-all border-b-2 flex items-center gap-1.5 ${
              statusFilter === tab.value
                ? 'border-primary text-primary font-semibold'
                : 'border-transparent text-secondary hover:text-primary'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                statusFilter === tab.value
                  ? 'bg-primary text-white'
                  : 'bg-surface-highest text-secondary'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search & Payment Filter Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID, customer, or email..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <span className="text-[12px] font-medium text-tertiary">Payment:</span>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Payment States</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="partially-refunded">Partially Refunded</option>
            <option value="refunded">Refunded</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Items & Sizing</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Fulfillment Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => openOrderDrawer(String(ord.id))}
                    className="hover:bg-surface-low/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-serif font-semibold text-primary">
                      #{ord.orderNumber || ord.id}
                    </td>
                    <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                      <div className="font-medium text-secondary">{(ord.date || '').split(' ')[0]}</div>
                      <div className="text-[11px] text-tertiary">{(ord.date || '').split(' ')[1]}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-primary">{ord.customer?.name || ord.customerName}</div>
                      <div className="text-[11px] text-gold font-medium">
                        {ord.customer?.tierLabel || 'Customer'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-medium text-primary truncate">
                        {ord.items?.[0]?.title || ord.items?.[0]?.name || 'Order items'}
                      </div>
                      <div className="text-[11.5px] text-tertiary truncate">
                        {ord.items?.[0]
                          ? `${ord.items[0].color || 'Standard'} • ${ord.items[0].size || 'Standard'} (Qty: ${ord.items[0].quantity})`
                          : `${ord.items?.length || 0} item(s)`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-primary whitespace-nowrap">
                      ${Number(ord.total || 0).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          ord.paymentStatus === 'Paid'
                            ? 'bg-accent-green-bg text-accent-green'
                            : ord.paymentStatus === 'Failed' || ord.paymentStatus === 'Cancelled'
                            ? 'bg-accent-crimson-bg text-accent-crimson'
                            : ord.paymentStatus === 'Refunded' || ord.paymentStatus === 'Partially Refunded'
                            ? 'bg-purple-50 text-purple-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          ord.status === 'Delivered' || ord.status === 'Confirmed'
                            ? 'bg-accent-green-bg text-accent-green'
                            : ord.status === 'Cancelled' || ord.status === 'Failed'
                            ? 'bg-accent-crimson-bg text-accent-crimson'
                            : ord.status === 'Shipped'
                            ? 'bg-blue-50 text-blue-700'
                            : ord.status === 'Processing' || ord.status === 'Refunded' || ord.status === 'Partially Refunded'
                            ? 'bg-purple-50 text-purple-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => openOrderDrawer(String(ord.id))}
                        className="text-[12px] font-bold text-primary underline hover:text-gold mr-3"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No orders match your filter criteria.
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
