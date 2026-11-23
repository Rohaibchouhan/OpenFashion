'use client';

import { useAdminStore } from '@/store/admin-store';
import {
  TrendingUp,
  DollarSign,
  Receipt,
  CreditCard,
  Download,
  Calendar,
  Building,
  ArrowUpRight
} from 'lucide-react';
import { CATEGORY_SALES, STORE_PERFORMANCE, PAYMENT_METHODS } from '@/lib/mock-data/admin/kpis';

export default function AdminSalesPage() {
  const { activePeriod, setActivePeriod, kpis, triggerToast } = useAdminStore();
  const current = kpis[activePeriod] || kpis['30d'];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Sales & Revenue Analytics
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Financial telemetry, payment channel splits, average order values, and gross margin health.
          </p>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center bg-surface border border-border-subtle rounded-xl p-1 text-[12px] self-start md:self-auto">
          <button
            onClick={() => setActivePeriod('30d')}
            className={`period-btn px-3 py-1.5 rounded-lg transition-all ${
              activePeriod === '30d'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            Last 30 Days
          </button>
          <button
            onClick={() => setActivePeriod('quarter')}
            className={`period-btn px-3 py-1.5 rounded-lg transition-all ${
              activePeriod === 'quarter'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            This Quarter
          </button>
          <button
            onClick={() => setActivePeriod('ytd')}
            className={`period-btn px-3 py-1.5 rounded-lg transition-all ${
              activePeriod === 'ytd'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            Year to Date
          </button>
        </div>
      </div>

      {/* KPI Trio */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Gross Merchandising Value
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.totalRevenue}
          </div>
          <div className="text-[12px] text-emerald-700 font-semibold mt-2 flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" /> {current.revenueGrowth} period growth
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Net Revenue Realization
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.netRevenue}
          </div>
          <div className="text-[12px] text-secondary mt-2">
            Margin: <strong className="text-primary">{current.profitMargin}</strong>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Average Order Value (AOV)
          </div>
          <div className="font-serif text-[30px] font-medium text-primary mt-1">
            {current.aov}
          </div>
          <div className="text-[12px] text-gold font-semibold mt-2">
            {current.totalOrders} total transactions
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
            Distribution across credit/debit cards, Apple Pay, PayPal Express, and Buy Now Pay Later.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PAYMENT_METHODS.map((pm, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-low space-y-2">
              <div className="flex items-center justify-between">
                <CreditCard className="w-4 h-4 text-gold" />
                <span className="text-[12px] font-bold text-primary">{pm.percentage || pm.share}%</span>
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
              Regional Sales & Market Revenue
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
              {STORE_PERFORMANCE.map((st) => (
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
