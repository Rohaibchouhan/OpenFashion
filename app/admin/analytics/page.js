'use client';

import { useAdminStore } from '@/store/admin-store';
import {
  BarChart3,
  Download,
  Calendar,
  TrendingUp,
  Users,
  ShoppingBag,
  ArrowUpRight,
  Filter
} from 'lucide-react';
import { CATEGORY_SALES, REGIONAL_SALES } from '@/lib/mock-data/admin/kpis';

export default function AdminAnalyticsPage() {
  const { activePeriod, setActivePeriod, kpis, triggerToast } = useAdminStore();
  const current = kpis[activePeriod] || kpis['30d'];

  const funnelSteps = [
    { step: '1. Online Store Visitors', count: '142,500', conv: '100%' },
    { step: '2. Product Pages Viewed', count: '48,200', conv: '33.8%' },
    { step: '3. Items Added to Cart', count: '9,840', conv: '6.9%' },
    { step: '4. Orders Completed & Paid', count: current.totalOrders, conv: current.conversionRate },
  ];

  const handleExport = () => {
    triggerToast('Compiling E-Commerce Analytics Report (.csv)...');
    setTimeout(() => {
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
      triggerToast('Analytics report downloaded.');
    }, 500);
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
    </div>
  );
}
