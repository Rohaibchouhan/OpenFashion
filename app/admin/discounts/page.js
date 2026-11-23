'use client';

import { useAdminStore } from '@/store/admin-store';
import { Tag, Plus, CheckCircle2, Clock, XCircle, ChevronRight } from 'lucide-react';

export default function AdminDiscountsPage() {
  const { discounts, toggleDiscountStatus, openNewDiscountModal } = useAdminStore();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Discounts & Promotional Codes
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Create and manage online store coupon codes, percentage discounts, minimum order thresholds, and redemption limits.
          </p>
        </div>

        <button
          onClick={openNewDiscountModal}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4 text-gold" />
          <span>+ Create Discount Code</span>
        </button>
      </div>

      {/* Discounts Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Promo Code</th>
                <th className="py-3 px-4">Campaign Title</th>
                <th className="py-3 px-4">Type & Value</th>
                <th className="py-3 px-4">Min. Spend</th>
                <th className="py-3 px-4">Redemptions</th>
                <th className="py-3 px-4">Valid Until</th>
                <th className="py-3 px-4">Customer Scope</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {discounts.map((d) => (
                <tr key={d.id} className="hover:bg-surface-low/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">
                    <span className="px-2.5 py-1 rounded bg-surface-low border border-border-subtle">
                      {d.code}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-primary">
                    {d.title}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-bold text-primary">{d.value}</span>
                    <span className="text-[11px] text-tertiary block">{d.type}</span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-secondary">
                    {d.minOrder}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-semibold text-primary">{d.timesUsed}</span>
                    <span className="text-tertiary"> / {d.usageLimit} max</span>
                  </td>
                  <td className="py-3.5 px-4 text-tertiary text-[12px]">
                    {d.validUntil}
                  </td>
                  <td className="py-3.5 px-4 text-[12px] text-secondary">
                    {d.scope}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
