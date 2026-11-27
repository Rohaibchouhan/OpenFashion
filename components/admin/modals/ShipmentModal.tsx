'use client';

import { useState, useEffect, FormEvent } from 'react';
import { X, Truck, Check, MapPin, Clock, Download, Send, FileText, Ban, Plus } from 'lucide-react';
import { useAdminStore } from '@/store/admin-store';
import { AdminShipmentStatus } from '@/types';
import { shippingApi } from '@/lib/api/shipping';

const SHIPMENT_STATUSES: AdminShipmentStatus[] = [
  'Pending',
  'Processing',
  'Label Created',
  'Packed',
  'Dispatched',
  'In Transit',
  'Out for Delivery',
  'Delivered',
  'Delivery Attempt Failed',
  'Exception',
  'Returned to Sender',
  'Cancelled',
];

const CARRIER_OPTIONS = [
  'DHL Express',
  'DHL Express Worldwide',
  'FedEx Priority Air',
  'UPS Worldwide Saver',
  'VELORA Courier',
  'VELORA Sandbox Courier',
];

export default function ShipmentModal() {
  const {
    isShipmentModalOpen,
    selectedShipmentId,
    closeShipmentModal,
    shipments,
    updateShipment,
    dispatchShipment,
    cancelShipment,
    addShipmentTrackingEvent,
    generateShipmentLabel,
    triggerToast,
  } = useAdminStore();

  const shipment = shipments.find(
    (s) =>
      String(s.id) === String(selectedShipmentId) ||
      s.shipmentReference === String(selectedShipmentId)
  );

  const [carrier, setCarrier] = useState('');
  const [service, setService] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDelivery, setEstimatedDelivery] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [packageNotes, setPackageNotes] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<AdminShipmentStatus>('Pending');
  const [note, setNote] = useState('');
  const [milestoneLocation, setMilestoneLocation] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (shipment) {
      setCarrier(shipment.carrier || '');
      setService(shipment.service || '');
      setTrackingNumber(shipment.trackingNumber || '');
      setEstimatedDelivery(shipment.estimatedDelivery || '');
      setWeightKg(shipment.weightKg != null ? String(shipment.weightKg) : '');
      setPackageNotes(shipment.packageNotes || '');
      setNotes(shipment.notes || '');
      setStatus(shipment.status);
      setNote('');
      setMilestoneLocation(shipment.destination || '');
    }
  }, [shipment, isShipmentModalOpen]);

  if (!isShipmentModalOpen || !shipment) return null;

  const isPreDispatch = ['Pending', 'Processing', 'Label Created', 'Packed'].includes(shipment.status);
  const isTerminal = ['Delivered', 'Returned to Sender', 'Cancelled'].includes(shipment.status);
  const events = shipment.trackingEvents || shipment.milestones || [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    const res = await updateShipment(shipment.id, {
      carrier: carrier.trim() || shipment.carrier,
      service: service.trim() || shipment.service,
      trackingNumber: trackingNumber.trim() || undefined,
      estimatedDelivery: estimatedDelivery || undefined,
      weightKg: weightKg ? parseFloat(weightKg) : undefined,
      packageNotes: packageNotes.trim() || undefined,
      notes: notes.trim() || undefined,
      status: status !== shipment.status ? status : undefined,
      location: milestoneLocation.trim() || undefined,
      note: note.trim() || undefined,
    });
    setIsBusy(false);
    if (res.ok) {
      closeShipmentModal();
    }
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
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-[20px] font-medium text-primary">
                  {shipment.shipmentReference || `Shipment #${shipment.id}`}
                </h2>
                {shipment.isSandbox && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                    Sandbox
                  </span>
                )}
              </div>
              <p className="text-[12px] text-tertiary">
                Order #{shipment.orderNumber || shipment.orderId} • Status: {shipment.status}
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Customer & Route */}
          <div className="p-4 rounded-xl border border-border-subtle bg-surface-low/50 space-y-2 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary">{shipment.customerName}</span>
              <span className="text-[11.5px] text-tertiary">
                Origin: {shipment.dispatchOrigin || 'Fulfillment Hub'}
              </span>
            </div>
            <p className="text-[12px] text-secondary flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
              <span>{shipment.customerAddress || shipment.destination}</span>
            </p>
            {shipment.items && shipment.items.length > 0 && (
              <div className="pt-2 border-t border-border-subtle space-y-1">
                {shipment.items.map((it) => (
                  <div key={it.id} className="text-[11.5px] text-secondary flex justify-between">
                    <span>{it.title || `Item #${it.orderItemId}`} {it.size ? `(${it.size})` : ''}</span>
                    <span className="font-semibold text-primary">Qty: {it.quantity}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Fulfillment Actions */}
          {!isTerminal && (
            <div className="flex flex-wrap items-center gap-2">
              {isPreDispatch && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setIsBusy(true);
                    await dispatchShipment(shipment.id, {
                      tracking_number: trackingNumber.trim() || undefined,
                      estimated_delivery: estimatedDelivery || undefined,
                    });
                    setIsBusy(false);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-primary text-white text-[12px] font-semibold flex items-center gap-1.5 hover:bg-primary-soft disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5 text-gold" />
                  <span>Dispatch Shipment</span>
                </button>
              )}

              {shipment.provider === 'sandbox' && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    setIsBusy(true);
                    await generateShipmentLabel(shipment.id);
                    setIsBusy(false);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-border-subtle bg-white text-[12px] font-semibold text-primary flex items-center gap-1.5 hover:bg-surface-low disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5 text-gold" />
                  <span>{shipment.hasLabel ? 'Regenerate Label' : 'Generate Label'}</span>
                </button>
              )}

              {shipment.hasLabel && (
                <button
                  type="button"
                  onClick={() =>
                    shippingApi
                      .downloadLabel(shipment.id, `${shipment.shipmentReference || shipment.id}-label.${shipment.labelFormat || 'svg'}`)
                      .catch(() => triggerToast('Unable to download label.', 'error'))
                  }
                  className="px-3.5 py-2 rounded-lg border border-border-subtle bg-white text-[12px] font-semibold text-primary flex items-center gap-1.5 hover:bg-surface-low"
                >
                  <Download className="w-3.5 h-3.5 text-secondary" />
                  <span>Download Label</span>
                </button>
              )}

              {isPreDispatch && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    if (window.confirm(`Cancel shipment ${shipment.shipmentReference}?`)) {
                      setIsBusy(true);
                      await cancelShipment(shipment.id, 'Cancelled by administrator');
                      setIsBusy(false);
                    }
                  }}
                  className="px-3 py-2 rounded-lg text-[12px] font-semibold text-accent-crimson hover:bg-accent-crimson-bg flex items-center gap-1"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          )}

          {/* Editable Carrier, Tracking & Package Details */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Carrier
                </label>
                <select
                  value={CARRIER_OPTIONS.includes(carrier) ? carrier : 'CUSTOM'}
                  onChange={(e) => {
                    if (e.target.value !== 'CUSTOM') setCarrier(e.target.value);
                  }}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low"
                >
                  {CARRIER_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  {!CARRIER_OPTIONS.includes(carrier) && <option value="CUSTOM">{carrier}</option>}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Service Level
                </label>
                <input
                  type="text"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Tracking Number
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Estimated Delivery
                </label>
                <input
                  type="date"
                  value={estimatedDelivery}
                  onChange={(e) => setEstimatedDelivery(e.target.value)}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Package Info
                </label>
                <input
                  type="text"
                  value={packageNotes}
                  onChange={(e) => setPackageNotes(e.target.value)}
                  disabled={isTerminal}
                  placeholder="Dimensions or packaging notes"
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Shipping Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AdminShipmentStatus)}
                  disabled={isTerminal}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low font-medium"
                >
                  {SHIPMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Event Location
                </label>
                <input
                  type="text"
                  value={milestoneLocation}
                  onChange={(e) => setMilestoneLocation(e.target.value)}
                  disabled={isTerminal}
                  placeholder="City / Hub"
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-secondary uppercase tracking-wider">
                  Milestone Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={isTerminal}
                  placeholder="Event description..."
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                />
              </div>
            </div>

            {!isTerminal && note.trim() !== '' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setIsBusy(true);
                  const res = await addShipmentTrackingEvent(shipment.id, {
                    status: status,
                    location: milestoneLocation.trim() || undefined,
                    description: note.trim(),
                  });
                  setIsBusy(false);
                  if (res.ok) setNote('');
                }}
                className="text-[12px] font-semibold text-primary underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Record Tracking Event Now
              </button>
            )}
          </div>

          {/* Verified Tracking History */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-tertiary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Shipment Tracking History ({events.length})
            </h3>
            <div className="space-y-2.5">
              {events.length === 0 ? (
                <p className="text-[12px] text-tertiary">No tracking events recorded yet.</p>
              ) : (
                events.map((ms) => (
                  <div
                    key={ms.id}
                    className="p-3 rounded-lg border border-border-subtle bg-surface-low/40 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-primary">{ms.status}</span>
                      <span className="text-tertiary text-[11px]">{ms.timestamp}</span>
                    </div>
                    {ms.location && <p className="text-secondary mt-0.5">{ms.location}</p>}
                    {(ms.description || ms.note) && (
                      <p className="text-tertiary mt-0.5">{ms.description || ms.note}</p>
                    )}
                    {ms.source && (
                      <span className="text-[10px] uppercase tracking-wider text-tertiary">
                        Source: {ms.source}
                      </span>
                    )}
                  </div>
                ))
              )}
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
            {!isTerminal && (
              <button
                type="submit"
                disabled={isBusy}
                className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <Check className="w-4 h-4 text-gold" />
                <span>{isBusy ? 'Saving...' : 'Save Shipment'}</span>
              </button>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}
