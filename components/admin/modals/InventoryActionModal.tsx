'use client';

import React, { useState, useEffect } from 'react';
import { X, History, PackagePlus, AlertTriangle, SlidersHorizontal, ArrowLeftRight } from 'lucide-react';
import { adminApi } from '@/lib/api/admin';
import { useAdminStore } from '@/store/admin-store';
import { InventoryMovementRecord, InventoryVariant } from '@/types';

export type InventoryModalMode = 'adjust' | 'receive' | 'damage' | 'thresholds' | 'history';

interface InventoryActionModalProps {
  isOpen: boolean;
  mode: InventoryModalMode;
  productName: string;
  variant: InventoryVariant | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function InventoryActionModal({
  isOpen,
  mode,
  productName,
  variant,
  onClose,
  onSuccess,
}: InventoryActionModalProps) {
  const {
    adjustInventoryStock,
    receiveInventoryStock,
    recordInventoryDamage,
    updateInventoryThresholds,
  } = useAdminStore();

  const [adjustmentType, setAdjustmentType] = useState<'manual_addition' | 'manual_reduction' | 'stock_correction'>('manual_addition');
  const [damageType, setDamageType] = useState<'damaged' | 'lost' | 'write_off'>('damaged');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [notes, setNotes] = useState('');

  const [lowThreshold, setLowThreshold] = useState('5');
  const [criticalThreshold, setCriticalThreshold] = useState('2');
  const [reorderPoint, setReorderPoint] = useState('10');
  const [incomingStock, setIncomingStock] = useState('0');
  const [warehouseLocation, setWarehouseLocation] = useState('');

  const [movements, setMovements] = useState<InventoryMovementRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !variant) return;
    setError(null);
    setNotes('');
    setReferenceId('');
    setQuantity(mode === 'adjust' && adjustmentType === 'stock_correction' ? String(variant.stock) : '1');
    setReason(
      mode === 'receive'
        ? 'Warehouse stock replenishment receipt'
        : mode === 'damage'
        ? ''
        : ''
    );
    setLowThreshold(String(variant.lowStockThreshold ?? 5));
    setCriticalThreshold(String(variant.criticalStockThreshold ?? 2));
    setReorderPoint(String(variant.reorderPoint ?? 10));
    setIncomingStock(String(variant.incoming ?? 0));
    setWarehouseLocation(variant.warehouseLocation || 'MAIN-ATELIER');

    if (mode === 'history' && variant.inventoryId) {
      setLoadingHistory(true);
      adminApi
        .getInventoryMovements(variant.inventoryId, { per_page: 25 })
        .then((res) => {
          setMovements(res?.data?.movements || []);
        })
        .catch(() => setMovements([]))
        .finally(() => setLoadingHistory(false));
    }
  }, [isOpen, mode, variant]);

  if (!isOpen || !variant) return null;

  const inventoryId = variant.inventoryId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inventoryId) {
      setError('This inventory record is only loaded in offline mock mode.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'adjust') {
        const qty = parseInt(quantity, 10);
        if (Number.isNaN(qty) || qty < 0) {
          setError('Please enter a valid non-negative integer quantity.');
          setSubmitting(false);
          return;
        }
        if (!reason.trim()) {
          setError('An adjustment reason is required for audit compliance.');
          setSubmitting(false);
          return;
        }
        const res = await adjustInventoryStock(inventoryId, {
          adjustment_type: adjustmentType,
          quantity: qty,
          reason: reason.trim(),
          notes: notes.trim() || undefined,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to adjust inventory.');
          setSubmitting(false);
          return;
        }
      } else if (mode === 'receive') {
        const qty = parseInt(quantity, 10);
        if (Number.isNaN(qty) || qty <= 0) {
          setError('Received quantity must be greater than zero.');
          setSubmitting(false);
          return;
        }
        const res = await receiveInventoryStock(inventoryId, {
          quantity: qty,
          reason: reason.trim() || 'Warehouse stock receipt',
          reference_id: referenceId.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to record stock receipt.');
          setSubmitting(false);
          return;
        }
      } else if (mode === 'damage') {
        const qty = parseInt(quantity, 10);
        if (Number.isNaN(qty) || qty <= 0) {
          setError('Quantity must be greater than zero.');
          setSubmitting(false);
          return;
        }
        if (!reason.trim()) {
          setError('A reason is required when reporting damaged or lost stock.');
          setSubmitting(false);
          return;
        }
        const res = await recordInventoryDamage(inventoryId, {
          damage_type: damageType,
          quantity: qty,
          reason: reason.trim(),
          notes: notes.trim() || undefined,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to record damaged stock.');
          setSubmitting(false);
          return;
        }
      } else if (mode === 'thresholds') {
        const res = await updateInventoryThresholds(inventoryId, {
          low_stock_threshold: Math.max(0, parseInt(lowThreshold, 10) || 0),
          critical_stock_threshold: Math.max(0, parseInt(criticalThreshold, 10) || 0),
          reorder_point: Math.max(0, parseInt(reorderPoint, 10) || 0),
          incoming_stock: Math.max(0, parseInt(incomingStock, 10) || 0),
          warehouse_location: warehouseLocation.trim() || null,
        });
        if (!res.ok) {
          setError(res.error || 'Failed to update thresholds.');
          setSubmitting(false);
          return;
        }
      }

      onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const titleByMode: Record<InventoryModalMode, string> = {
    adjust: 'Manual Stock Adjustment',
    receive: 'Receive Warehouse Stock',
    damage: 'Record Damaged / Lost Stock',
    thresholds: 'Configure Stock Thresholds',
    history: 'Stock Movement Ledger',
  };

  const IconByMode: Record<InventoryModalMode, React.ReactNode> = {
    adjust: <ArrowLeftRight className="w-4 h-4 text-primary" />,
    receive: <PackagePlus className="w-4 h-4 text-emerald-700" />,
    damage: <AlertTriangle className="w-4 h-4 text-accent-crimson" />,
    thresholds: <SlidersHorizontal className="w-4 h-4 text-gold" />,
    history: <History className="w-4 h-4 text-primary" />,
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-border-subtle shadow-xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-4 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {IconByMode[mode]}
            <div>
              <h3 className="font-serif text-[18px] font-medium text-primary">
                {titleByMode[mode]}
              </h3>
              <p className="text-[11.5px] text-secondary">
                {productName} • <span className="font-mono">{variant.sku}</span> ({variant.size}
                {variant.color ? ` / ${variant.color}` : ''})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-tertiary hover:text-primary hover:bg-surface-high"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stock Context Banner */}
        <div className="px-5 py-3 bg-surface-lowest border-b border-border-subtle grid grid-cols-4 gap-2 text-center text-[11.5px]">
          <div>
            <div className="text-tertiary uppercase text-[10px] font-semibold">On-Hand</div>
            <div className="font-bold text-primary text-[14px]">{variant.stock}</div>
          </div>
          <div>
            <div className="text-tertiary uppercase text-[10px] font-semibold">Reserved</div>
            <div className="font-bold text-gold text-[14px]">{variant.reserved ?? 0}</div>
          </div>
          <div>
            <div className="text-tertiary uppercase text-[10px] font-semibold">Damaged</div>
            <div className="font-bold text-accent-crimson text-[14px]">{variant.damaged ?? 0}</div>
          </div>
          <div>
            <div className="text-tertiary uppercase text-[10px] font-semibold">Available</div>
            <div className="font-bold text-emerald-700 text-[14px]">{variant.available}</div>
          </div>
        </div>

        {mode === 'history' ? (
          <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
            {loadingHistory ? (
              <div className="py-10 text-center text-[12.5px] text-secondary">
                Loading audit movement ledger...
              </div>
            ) : movements.length === 0 ? (
              <div className="py-10 text-center text-[12.5px] text-tertiary border border-dashed border-border-subtle rounded-xl">
                No stock movements recorded for this item yet.
              </div>
            ) : (
              movements.map((mv) => (
                <div
                  key={mv.id}
                  className="p-3 rounded-xl border border-border-subtle bg-surface-low/60 flex items-start justify-between gap-3 text-[12px]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-primary">{mv.typeLabel}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          mv.quantity > 0
                            ? 'bg-accent-green-bg text-accent-green'
                            : mv.quantity < 0
                            ? 'bg-accent-crimson-bg text-accent-crimson'
                            : 'bg-surface-high text-secondary'
                        }`}
                      >
                        {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                      </span>
                      {mv.referenceId && (
                        <span className="font-mono text-[10.5px] text-tertiary">
                          Ref: {mv.referenceId}
                        </span>
                      )}
                    </div>
                    {mv.reason && <p className="text-secondary">{mv.reason}</p>}
                    <p className="text-[11px] text-tertiary">
                      On-hand: {mv.stockBefore} → {mv.stockAfter} • Available: {mv.availableBefore} → {mv.availableAfter} • By {mv.performedBy}
                    </p>
                  </div>
                  <div className="text-[11px] text-tertiary whitespace-nowrap">
                    {mv.formattedDate}
                  </div>
                </div>
              ))
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-border-subtle text-[12.5px] font-semibold text-primary hover:bg-surface-low"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-[13px]">
            {mode === 'adjust' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      Adjustment Type
                    </label>
                    <select
                      value={adjustmentType}
                      onChange={(e) => {
                        const nextType = e.target.value as typeof adjustmentType;
                        setAdjustmentType(nextType);
                        if (nextType === 'stock_correction') {
                          setQuantity(String(variant.stock));
                        } else if (quantity === String(variant.stock)) {
                          setQuantity('1');
                        }
                      }}
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low text-primary"
                    >
                      <option value="manual_addition">Manual Stock Addition (+)</option>
                      <option value="manual_reduction">Manual Stock Reduction (-)</option>
                      <option value="stock_correction">Set Physical Count (Correction)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      {adjustmentType === 'stock_correction' ? 'Corrected On-Hand Qty' : 'Quantity'}
                    </label>
                    <input
                      type="number"
                      min={adjustmentType === 'stock_correction' ? 0 : 1}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Adjustment Reason *
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Cycle count discrepancy reconciliation"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                    required
                  />
                </div>
              </>
            )}

            {mode === 'receive' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      Units Received *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      Receipt Reference ID
                    </label>
                    <input
                      type="text"
                      value={referenceId}
                      onChange={(e) => setReferenceId(e.target.value)}
                      placeholder="e.g., PO-2026-041"
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Reason / Intake Summary
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Warehouse delivery intake"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                  />
                </div>
              </>
            )}

            {mode === 'damage' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      Incident Classification
                    </label>
                    <select
                      value={damageType}
                      onChange={(e) => setDamageType(e.target.value as typeof damageType)}
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low text-primary"
                    >
                      <option value="damaged">Damaged (Flag Unavailable)</option>
                      <option value="lost">Lost / Missing Stock</option>
                      <option value="write_off">Write Off Previously Damaged</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                      Quantity Affected *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-semibold"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Damage / Loss Reason *
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g., Seam defect found during quality check"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                    required
                  />
                </div>
              </>
            )}

            {mode === 'thresholds' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Low-Stock Threshold
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={lowThreshold}
                    onChange={(e) => setLowThreshold(e.target.value)}
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Critical-Stock Threshold
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={criticalThreshold}
                    onChange={(e) => setCriticalThreshold(e.target.value)}
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Reorder Point
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={reorderPoint}
                    onChange={(e) => setReorderPoint(e.target.value)}
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Incoming Expected Units
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={incomingStock}
                    onChange={(e) => setIncomingStock(e.target.value)}
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                    Warehouse Bin / Location
                  </label>
                  <input
                    type="text"
                    value={warehouseLocation}
                    onChange={(e) => setWarehouseLocation(e.target.value)}
                    placeholder="MAIN-ATELIER"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-mono"
                  />
                </div>
              </div>
            )}

            {mode !== 'thresholds' && (
              <div>
                <label className="text-[11.5px] font-semibold text-secondary block mb-1">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional warehouse audit details..."
                  className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                />
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-lg border border-accent-crimson/30 bg-accent-crimson-bg text-accent-crimson text-[12px]">
                {error}
              </div>
            )}

            <div className="pt-3 border-t border-border-subtle flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-border-subtle text-[12.5px] font-semibold text-secondary hover:bg-surface-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Confirm Update'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
