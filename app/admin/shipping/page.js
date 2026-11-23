'use client';

import { useAdminStore } from '@/store/admin-store';
import { Truck, CheckCircle2, Clock, MapPin, ChevronRight, Download } from 'lucide-react';
import { CARRIER_STATS } from '@/lib/mock-data/admin/shipping';

export default function AdminShippingPage() {
  const { shipments, triggerToast } = useAdminStore();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Shipping & Delivery Logistics
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Track courier shipments, carrier SLA performance, tracking numbers, and delivery milestones.
          </p>
        </div>
      </div>

      {/* Carrier Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {CARRIER_STATS.map((carrier, idx) => (
          <div key={idx} className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <Truck className="w-5 h-5 text-gold" />
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-accent-green-bg text-accent-green">
                {carrier.onTimeRate} On-Time
              </span>
            </div>
            <div className="font-serif text-[17px] font-medium text-primary">{carrier.name}</div>
            <div className="text-[12px] text-secondary flex justify-between pt-2 border-t border-border-subtle">
              <span>{carrier.activeDeliveries} Active Dispatches</span>
              <span>Avg SLA: {carrier.avgHours} hrs</span>
            </div>
          </div>
        ))}
      </div>

      {/* Shipments Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Active Shipments & Waybills
            </h3>
            <p className="text-[12px] text-tertiary">
              Real-time courier telemetry and transit milestones.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Tracking Waybill</th>
                <th className="py-3 px-4">Commission</th>
                <th className="py-3 px-4">Carrier & Service</th>
                <th className="py-3 px-4">Origin Atelier</th>
                <th className="py-3 px-4">Destination</th>
                <th className="py-3 px-4">Estimated Arrival</th>
                <th className="py-3 px-4">Transit Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {shipments.map((shp) => (
                <tr key={shp.id} className="hover:bg-surface-low/80 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-semibold text-primary">
                    {shp.trackingNumber}
                  </td>
                  <td className="py-3.5 px-4 font-serif font-medium text-primary">
                    #{shp.orderId}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-primary">{shp.carrier}</div>
                    <div className="text-[11px] text-tertiary">{shp.service}</div>
                  </td>
                  <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                    {shp.dispatchOrigin}
                  </td>
                  <td className="py-3.5 px-4 max-w-xs text-secondary truncate">
                    {shp.destination}
                  </td>
                  <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                    {shp.estimatedDelivery}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-block ${
                        shp.status === 'Delivered'
                          ? 'bg-accent-green-bg text-accent-green'
                          : shp.status === 'In Transit'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-gold-light text-gold border border-gold-border'
                      }`}
                    >
                      {shp.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={() =>
                        triggerToast(`Simulated tracking check for waybill ${shp.trackingNumber}: All milestones verified.`)
                      }
                      className="text-[12px] font-bold text-primary underline hover:text-gold"
                    >
                      Track Live →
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
