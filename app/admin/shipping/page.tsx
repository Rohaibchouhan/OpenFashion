'use client';

import { useMemo, useState } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Truck, Search } from 'lucide-react';
import { CARRIER_STATS } from '@/lib/mock-data/admin/shipping';
import { AdminShipmentStatus } from '@/types';

const STATUS_BADGE_MAP: Record<AdminShipmentStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border border-amber-200',
  Processing: 'bg-purple-50 text-purple-700 border border-purple-200',
  Packed: 'bg-gold-light text-gold border border-gold-border',
  Shipped: 'bg-sky-50 text-sky-700 border border-sky-200',
  'In Transit': 'bg-blue-50 text-blue-700 border border-blue-200',
  'Out for Delivery': 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  Delivered: 'bg-accent-green-bg text-accent-green',
  'Failed Delivery': 'bg-accent-crimson-bg text-accent-crimson',
  Returned: 'bg-surface-highest text-secondary',
};

export default function AdminShippingPage() {
  const { shipments, openShipmentModal } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc'>('date-desc');

  const carrierOptions = useMemo(() => {
    const set = new Set<string>();
    shipments.forEach((s) => set.add(s.carrier));
    return Array.from(set);
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return shipments
      .filter((shp) => {
        const matchesSearch =
          !q ||
          shp.id.toLowerCase().includes(q) ||
          shp.orderId.toLowerCase().includes(q) ||
          shp.customerName.toLowerCase().includes(q) ||
          shp.trackingNumber.toLowerCase().includes(q);

        const matchesCarrier = carrierFilter === 'ALL' || shp.carrier === carrierFilter;
        const matchesStatus = statusFilter === 'ALL' || shp.status === statusFilter;

        return matchesSearch && matchesCarrier && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'date-asc') {
          return new Date(a.shippedDate).getTime() - new Date(b.shippedDate).getTime();
        }
        return new Date(b.shippedDate).getTime() - new Date(a.shippedDate).getTime();
      });
  }, [shipments, searchQuery, carrierFilter, statusFilter, sortBy]);

  const hasFilters = searchQuery.trim() !== '' || carrierFilter !== 'ALL' || statusFilter !== 'ALL';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Shipping &amp; Delivery Logistics
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage mock courier shipments, tracking numbers, delivery statuses, and transit milestones.
          </p>
        </div>
      </div>

      {/* Carrier Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {CARRIER_STATS.map((carrier, idx) => {
          const activeCount = shipments.filter(
            (s) => s.carrier === carrier.name && s.status !== 'Delivered' && s.status !== 'Returned'
          ).length;
          return (
            <div key={idx} className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <Truck className="w-5 h-5 text-gold" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-accent-green-bg text-accent-green">
                  {carrier.onTimeRate} On-Time (Demo)
                </span>
              </div>
              <div className="font-serif text-[17px] font-medium text-primary">{carrier.name}</div>
              <div className="text-[12px] text-secondary flex justify-between pt-2 border-t border-border-subtle">
                <span>{activeCount} Active Dispatches</span>
                <span>Avg SLA: {carrier.avgHours} hrs</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by shipment ID, order ID, customer, or tracking..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by carrier"
            value={carrierFilter}
            onChange={(e) => setCarrierFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Carriers</option>
            {carrierOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by shipping status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            {Object.keys(STATUS_BADGE_MAP).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort shipments"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date-desc' | 'date-asc')}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
          >
            <option value="date-desc">Newest Shipments</option>
            <option value="date-asc">Oldest Shipments</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCarrierFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-[12px] font-semibold text-primary underline hover:text-gold"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Shipments Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Shipments &amp; Waybills ({filteredShipments.length})
            </h3>
            <p className="text-[12px] text-tertiary">
              Mock courier tracking numbers and transit milestones (frontend demonstration).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Shipment / Tracking</th>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Carrier &amp; Service</th>
                <th className="py-3 px-4">Destination</th>
                <th className="py-3 px-4">Shipped / ETA</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {shipments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No active shipments or waybills available.
                  </td>
                </tr>
              ) : filteredShipments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    No shipments match your search or filters.
                  </td>
                </tr>
              ) : (
                filteredShipments.map((shp) => (
                  <tr
                    key={shp.id}
                    onClick={() => openShipmentModal(shp.id)}
                    className="hover:bg-surface-low/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-semibold text-primary">
                        {shp.trackingNumber}
                      </div>
                      <div className="text-[11px] text-tertiary">{shp.id}</div>
                    </td>
                    <td className="py-3.5 px-4 font-serif font-medium text-primary whitespace-nowrap">
                      #{shp.orderId}
                    </td>
                    <td className="py-3.5 px-4 text-primary font-medium whitespace-nowrap">
                      {shp.customerName}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-primary">{shp.carrier}</div>
                      <div className="text-[11px] text-tertiary">{shp.service}</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs text-secondary truncate">
                      {shp.destination}
                    </td>
                    <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                      <div>{shp.shippedDate}</div>
                      <div className="text-[11px]">ETA: {shp.estimatedDelivery}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-block ${STATUS_BADGE_MAP[shp.status]}`}
                      >
                        {shp.status}
                      </span>
                    </td>
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openShipmentModal(shp.id)}
                        className="text-[12px] font-bold text-primary underline hover:text-gold"
                      >
                        View Milestones
                      </button>
                    </td>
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
