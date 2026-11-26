'use client';

import { useState, useEffect, FormEvent } from 'react';
import { X, Truck, Check, MapPin, Clock } from 'lucide-react';
import { useAdminStore } from '@/store/admin-store';
import { AdminShipmentStatus } from '@/types';

const SHIPMENT_STATUSES: AdminShipmentStatus[] = [
  'Pending',
  'Processing',
  'Packed',
  'Shipped',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Failed Delivery',
  'Returned',
];

const CARRIER_OPTIONS = [
  'DHL Express Worldwide',
  'FedEx Priority Air',
  'UPS Worldwide Saver',
];

export default function ShipmentModal() {
  const {
    isShipmentModalOpen,
    selectedShipmentId,
    closeShipmentModal,
    shipments,
    updateShipment,
  } = useAdminStore();

  const shipment = shipments.find((s) => s.id === selectedShipmentId);

  const [carrier, setCarrier] = useState('');
  const [service, setService] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDelivery, setEstimatedDelivery] = useState('');
  const [status, setStatus] = useState<AdminShipmentStatus>('Pending');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (shipment) {
      setCarrier(shipment.carrier);
      setService(shipment.service);
      setTrackingNumber(shipment.trackingNumber);
      setEstimatedDelivery(shipment.estimatedDelivery);
      setStatus(shipment.status);
      setNote('');
    }
  }, [shipment, isShipmentModalOpen]);

  if (!isShipmentModalOpen || !shipment) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateShipment(shipment.id, {
      carrier: carrier.trim() || shipment.carrier,
      service: service.trim() || shipment.service,
      trackingNumber: trackingNumber.trim() || shipment.trackingNumber,
      estimatedDelivery: estimatedDelivery || shipment.estimatedDelivery,
      status,
      note: note.trim() || undefined,
    });
    closeShipmentModal();
  };

  return (
    <div
      onClick={closeShipmentModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex justify-end animate-in fade-in duration-200"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-border-subtle flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low">
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-gold" />
            <div>
              <h2 className="font-serif text-[20px] font-medium text-primary">
                Shipment {shipment.id}
              </h2>
              <p className="text-[12px] text-tertiary">
                Order #{shipment.orderId} • Mock Tracking &amp; Milestones
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeShipmentModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Customer & Route */}
          <div className="p-4 rounded-xl border border-border-subtle bg-surface-low/50 space-y-2 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary">{shipment.customerName}</span>
              <span className="text-[11.5px] text-tertiary">
                Shipped: {shipment.shippedDate}
              </span>
            </div>
            <p className="text-[12px] text-secondary flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
              <span>{shipment.customerAddress || shipment.destination}</span>
            </p>
          </div>

          {/* Editable Carrier, Tracking & Status */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                  Carrier
                </label>
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low"
                >
                  {CARRIER_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                  Service Level
                </label>
                <input
                  type="text"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                  Tracking Number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                  Estimated Delivery
                </label>
                <input
                  type="date"
                  value={estimatedDelivery}
                  onChange={(e) => setEstimatedDelivery(e.target.value)}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Shipping Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminShipmentStatus)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low font-medium"
              >
                {SHIPMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Milestone Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note added when status changes..."
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          {/* Milestones */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-tertiary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Shipment Milestones (Mock History)
            </h3>
            <div className="space-y-2.5">
              {shipment.milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="p-3 rounded-lg border border-border-subtle bg-surface-low/40 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-primary">{ms.status}</span>
                    <span className="text-tertiary">{ms.timestamp}</span>
                  </div>
                  <p className="text-secondary mt-0.5">{ms.location}</p>
                  {ms.note && <p className="text-tertiary mt-0.5">{ms.note}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeShipmentModal}
              className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>Save Shipment</span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
