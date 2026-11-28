'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import {
  Download,
  CreditCard,
  AlertCircle,
} from 'lucide-react';

type PeriodKey = 'today' | '7d' | '30d' | '90d' | 'this_month' | 'prev_month' | 'this_year' | 'custom';

export default function AdminAnalyticsPage() {
  const { triggerToast } = useAdminStore();

  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getAnalyticsOverview({
        period,
        ...(period === 'custom' && dateFrom ? { date_from: dateFrom } : {}),
        ...(period === 'custom' && dateTo ? { date_to: dateTo } : {}),
      });
      setOverview(res?.data || null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load analytics data.');
      setOverview(null);
    } finally {
      setLoading(false);
    }
  }, [period, dateFrom, dateTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const sales = overview?.sales || {};
  const orders = overview?.orders || {};
  const products = overview?.products || {};
  const customers = overview?.customers || {};
  const inventory = overview?.inventory || {};

  const categorySales: Array<{ name: string; revenue: number; percentage: number }> = products.categorySales || [];
  const regionalSales: Array<{ id: string; name: string; revenue: number; orders: number }> = orders.regionalSales || [];
  const paymentMethods: Array<{ name: string; amount: number; percentage: number; transactions: number }> = orders.paymentMethods || [];

  const totalOrders = Number(orders.totalOrders ?? 0);
  const paidOrders = Number(sales.paidOrderCount ?? 0);
  const deliveredOrders = Number(orders.deliveredOrders ?? 0);

  const orderLifecycleCards = [
    { label: '1. Orders Placed', count: totalOrders, sub: 'All non-draft orders in period' },
    { label: '2. Paid Orders', count: paidOrders, sub: totalOrders > 0 ? `${Math.round((paidOrders / totalOrders) * 100)}% payment rate` : '0% payment rate' },
    { label: '3. Processing / Shipped', count: Number(orders.processingOrders ?? 0) + Number(orders.shippedOrders ?? 0), sub: `${orders.confirmedOrders ?? 0} confirmed` },
    { label: '4. Delivered', count: deliveredOrders, sub: `${orders.cancelledOrders ?? 0} cancelled` },
  ];

  const handleExport = () => {
    const csv =
      'Metric,Value,Period\n' +
      `Total Sales,${sales.totalSales ?? 0},${period}\n` +
      `Net Revenue,${sales.netRevenue ?? 0},${period}\n` +
      `Refunded Amount,${sales.refundedAmount ?? 0},${period}\n` +
      `Total Orders,${orders.totalOrders ?? 0},${period}\n` +
      `Average Order Value,${sales.averageOrderValue ?? 0},${period}\n` +
      `New Customers,${customers.newCustomers ?? 0},${period}\n`;
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_analytics_${period}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Analytics report (.csv) downloaded.');
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            E-Commerce Analytics & Reports
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Database-backed sales velocity, order lifecycle, category performance, and regional revenue.
            {overview?.timezone ? ` (${overview.timezone})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-white text-[12.5px] font-medium text-primary"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="this_month">This Month</option>
            <option value="prev_month">Previous Month</option>
            <option value="this_year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>

          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-border-subtle bg-white text-[12px]"
              />
              <span className="text-tertiary text-xs">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-border-subtle bg-white text-[12px]"
              />
            </div>
          )}

          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4 text-gold" />
            <span>Export Report (.csv)</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[13px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Order Lifecycle Telemetry */}
      <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
        <div>
          <h3 className="font-serif text-[20px] font-medium text-primary">
            Order Lifecycle & Fulfillment Telemetry
          </h3>
          <p className="text-[12.5px] text-tertiary">
            Authoritative order progression from placement through payment and delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {orderLifecycleCards.map((f, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-low space-y-2">
              <div className="text-[11px] font-semibold text-tertiary uppercase">{f.label}</div>
              <div className="font-serif text-[24px] font-medium text-primary">
                {loading ? '—' : f.count}
              </div>
              <div className="text-[12px] font-semibold text-gold">{f.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue & Margin KPI Trio */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Gross Merchandise Value
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {loading ? '—' : `$${Number(sales.totalSales ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="text-[12px] text-emerald-700 font-semibold mt-2">
            {(sales.growthPercent ?? 0) >= 0 ? `+${sales.growthPercent ?? 0}%` : `${sales.growthPercent}%`} vs. previous period
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Net Revenue (After Refunds)
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {loading ? '—' : `$${Number(sales.netRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="text-[12px] text-secondary mt-2">
            Refunds: <strong className="text-primary">${Number(sales.refundedAmount ?? 0).toFixed(2)}</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Average Order Value (AOV)
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {loading ? '—' : `$${Number(sales.averageOrderValue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="text-[12px] text-gold font-semibold mt-2">
            {sales.paidOrderCount ?? 0} paid orders • {customers.newCustomers ?? 0} new customers
          </div>
        </div>
      </div>

      {/* Category & Regional Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <h3 className="font-serif text-[18px] font-medium text-primary">
            Fashion Category Sales Volume
          </h3>
          {categorySales.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-tertiary">
              {loading ? 'Loading category sales...' : 'No category sales recorded in this period.'}
            </div>
          ) : (
            <div className="space-y-3">
              {categorySales.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-surface-low text-[13px]">
                  <span className="font-medium text-primary">{c.name}</span>
                  <span className="font-bold text-primary">
                    ${Number(c.revenue).toFixed(2)} ({c.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <h3 className="font-serif text-[18px] font-medium text-primary">
            Inventory & Customer Snapshot
          </h3>
          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="p-3.5 rounded-lg bg-surface-low">
              <div className="text-[11px] text-tertiary uppercase">Tracked Variants</div>
              <div className="font-serif text-[20px] font-medium text-primary mt-1">{inventory.totalTrackedVariants ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-surface-low">
              <div className="text-[11px] text-tertiary uppercase">Low / Out of Stock</div>
              <div className="font-serif text-[20px] font-medium text-primary mt-1">
                {(inventory.lowStockCount ?? 0) + (inventory.criticalStockCount ?? 0)} / {inventory.outOfStockCount ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-surface-low">
              <div className="text-[11px] text-tertiary uppercase">Total Customers</div>
              <div className="font-serif text-[20px] font-medium text-primary mt-1">{customers.totalCustomers ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-surface-low">
              <div className="text-[11px] text-tertiary uppercase">Returning Customers</div>
              <div className="font-serif text-[20px] font-medium text-primary mt-1">{customers.returningCustomers ?? 0}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Methods Breakdown */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm p-6 space-y-5">
        <div>
          <h3 className="font-serif text-[20px] font-medium text-primary">
            Payment Method Settlement Split
          </h3>
          <p className="text-[12.5px] text-tertiary">
            Verified successful payments by provider and payment method type.
          </p>
        </div>

        {paymentMethods.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-tertiary">
            {loading ? 'Loading payment breakdown...' : 'No settled payments recorded in this period.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {paymentMethods.map((pm, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-low space-y-2">
                <div className="flex items-center justify-between">
                  <CreditCard className="w-4 h-4 text-gold" />
                  <span className="text-[12px] font-bold text-primary">{pm.percentage}%</span>
                </div>
                <div className="font-semibold text-[13.5px] text-primary">{pm.name}</div>
                <div className="font-serif text-[18px] font-medium text-primary pt-1 border-t border-border-subtle">
                  ${Number(pm.amount).toFixed(2)}
                </div>
                <div className="text-[11px] text-tertiary">{pm.transactions} transactions</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Regional Market Attribution Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Regional Sales &amp; Market Revenue
            </h3>
            <p className="text-[12px] text-tertiary">
              Geographic breakdown of orders and revenue for the selected period.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Market Region</th>
                <th className="py-3 px-4">Period Volume</th>
                <th className="py-3 px-4">Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {regionalSales.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-tertiary">
                    {loading ? 'Loading regional sales...' : 'No regional order data recorded in this period.'}
                  </td>
                </tr>
              ) : (
                regionalSales.map((st) => (
                  <tr key={st.id} className="hover:bg-surface-low/80 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-primary">{st.name}</td>
                    <td className="py-3.5 px-4 font-serif font-bold text-primary">
                      ${Number(st.revenue).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-secondary">{st.orders} orders</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
