'use client';

import { useAdminStore } from '@/store/admin-store';
import {
  Download,
  CreditCard,
} from 'lucide-react';
import {
  CATEGORY_SALES,
  REGIONAL_SALES,
  PAYMENT_METHODS,
} from '@/lib/mock-data/admin/kpis';

export default function AdminAnalyticsPage() {
  const { activePeriod, setActivePeriod, kpis, triggerToast } = useAdminStore();
  const current = kpis[activePeriod] || kpis['30d'];

  const funnelSteps = [
    { step: '1. Store Visitors (Mock Est.)', count: '14,250', conv: '100%' },
    { step: '2. Product Views (Mock Est.)', count: '4,820', conv: '33.8%' },
    { step: '3. Cart Additions (Mock Est.)', count: '984', conv: '6.9%' },
    { step: '4. Orders Completed', count: current.totalOrders ?? current.ordersCount, conv: current.conversionRate || '3.4%' },
  ];

  const handleExport = () => {
    const csv =
      'Metric,Value,Period\n' +
      `Gross Merchandise Value,${current.totalRevenue},${activePeriod}\n` +
      `Net Revenue,${current.netRevenue},${activePeriod}\n` +
      `Total Orders,${current.totalOrders},${activePeriod}\n` +
      `Average Order Value,${current.aov},${activePeriod}\n` +
      `Conversion Rate,${current.conversionRate},${activePeriod}\n`;
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_analytics_${Date.now()}.csv`);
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
            Customer conversion funnel, category sales velocity, and regional order telemetry.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-surface border border-border-subtle rounded-xl p-1 text-[12px]">
            <button
              onClick={() => setActivePeriod('30d')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activePeriod === '30d' ? 'font-semibold bg-white text-primary shadow-xs' : 'text-secondary'
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setActivePeriod('quarter')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activePeriod === 'quarter' ? 'font-semibold bg-white text-primary shadow-xs' : 'text-secondary'
              }`}
            >
              Quarter
            </button>
            <button
              onClick={() => setActivePeriod('ytd')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activePeriod === 'ytd' ? 'font-semibold bg-white text-primary shadow-xs' : 'text-secondary'
              }`}
            >
              YTD
            </button>
          </div>

          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Download className="w-4 h-4 text-gold" />
            <span>Export Report (.csv)</span>
          </button>
        </div>
      </div>

      {/* Funnel Telemetry */}
      <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
        <div>
          <h3 className="font-serif text-[20px] font-medium text-primary">
            Online Store Conversion Funnel
          </h3>
          <p className="text-[12.5px] text-tertiary">
            Progress from initial visitor arrival to checkout completion.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {funnelSteps.map((f, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-low space-y-2">
              <div className="text-[11px] font-semibold text-tertiary uppercase">{f.step}</div>
              <div className="font-serif text-[24px] font-medium text-primary">{f.count}</div>
              <div className="text-[12px] font-semibold text-gold">{f.conv} Conversion</div>
            </div>
          ))}
        </div>
      </div>

      {/* Category & Regional Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <h3 className="font-serif text-[18px] font-medium text-primary">
            Fashion Category Sales Volume
          </h3>
          <div className="space-y-3">
            {CATEGORY_SALES.map((c, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-surface-low text-[13px]">
                <span className="font-medium text-primary">{c.name}</span>
                <span className="font-bold text-primary">{c.amount} ({c.percentage}%)</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <h3 className="font-serif text-[18px] font-medium text-primary">
            Regional Market Revenue Share
          </h3>
          <div className="space-y-3">
            {REGIONAL_SALES.map((s, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-surface-low text-[13px]">
                <span className="font-medium text-primary">{s.name}</span>
                <span className="font-bold text-primary">{s.revenue}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Revenue & Margin KPI Trio */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Gross Merchandise Value
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.totalRevenue}
          </div>
          <div className="text-[12px] text-emerald-700 font-semibold mt-2">
            {current.revenueGrowth || '+0%'} period growth
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Net Revenue Realization
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.netRevenue ?? current.totalRevenue}
          </div>
          <div className="text-[12px] text-secondary mt-2">
            Margin: <strong className="text-primary">{current.profitMargin || '—'}</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Average Order Value (AOV)
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.aov ?? current.averageOrderValue}
          </div>
          <div className="text-[12px] text-gold font-semibold mt-2">
            {current.totalOrders ?? current.ordersCount} total transactions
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
            Distribution across credit/debit cards, Apple Pay, PayPal Express, and other payment methods.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PAYMENT_METHODS.map((pm, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-low space-y-2">
              <div className="flex items-center justify-between">
                <CreditCard className="w-4 h-4 text-gold" />
                <span className="text-[12px] font-bold text-primary">
                  {pm.percentage || (pm as { share?: number }).share}%
                </span>
              </div>
              <div className="font-semibold text-[13.5px] text-primary">{pm.name}</div>
              <div className="font-serif text-[18px] font-medium text-primary pt-1 border-t border-border-subtle">
                {pm.amount}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Regional Market Attribution Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Regional Sales &amp; Market Revenue
            </h3>
            <p className="text-[12px] text-tertiary">
              Geographic breakdown of online sales revenue and order growth for current period.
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
                <th className="py-3 px-4">Growth</th>
                <th className="py-3 px-4 text-right">Settlement Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {REGIONAL_SALES.map((st) => (
                <tr key={st.id} className="hover:bg-surface-low/80 transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-primary">{st.name}</td>
                  <td className="py-3.5 px-4 font-serif font-bold text-primary">{st.revenue}</td>
                  <td className="py-3.5 px-4 text-secondary">{st.orders} orders</td>
                  <td className="py-3.5 px-4 text-emerald-700 font-semibold">{st.growth}</td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-accent-green-bg text-accent-green">
                      Settled
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
