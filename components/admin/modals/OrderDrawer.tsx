'use client';

import { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  X,
  Printer,
  CheckCircle,
  Sparkles,
  MapPin,
  Clock,
  CreditCard,
  RotateCcw,
  StickyNote,
  Truck,
} from 'lucide-react';
import { OrderStatus } from '@/types';

export default function OrderDrawer() {
  const {
    isOrderDrawerOpen,
    selectedOrderId,
    closeOrderDrawer,
    orders,
    updateOrderStatus,
    cancelOrder,
    addOrderNote,
    issueOrderRefund,
    refreshOrderDetail,
    openShipmentModal,
    createShipment,
    triggerToast,
  } = useAdminStore();

  const [trackingInput, setTrackingInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (isOrderDrawerOpen && selectedOrderId) {
      refreshOrderDetail(selectedOrderId);
    }
  }, [isOrderDrawerOpen, selectedOrderId, refreshOrderDetail]);

  if (!isOrderDrawerOpen) return null;

  const order =
    orders.find(
      (o) =>
        String(o.id) === String(selectedOrderId) ||
        o.orderNumber === String(selectedOrderId)
    ) || orders[0];
  if (!order) return null;

  const displayOrderRef = order.orderNumber || String(order.id);
  const isPaidOrPartial = ['Paid', 'Partially Refunded', 'Refunded'].includes(
    order.paymentStatus
  );
  const refundableBalance =
    order.refundableBalance ??
    Math.max(0, Number(order.total || 0) - Number(order.refundedAmount || 0));

  const handlePrintInvoice = () => {
    triggerToast(`Generating Official Invoice for Order #${displayOrderRef}...`);
    setTimeout(() => {
      window.print();
    }, 400);
  };

  const nextStatusMap: Record<string, OrderStatus> = {
    ...(isPaidOrPartial ? { Pending: 'Processing' as OrderStatus } : {}),
    Confirmed: 'Processing',
    Processing: 'Shipped',
    Shipped: 'Delivered',
  };

  const nextStatus = nextStatusMap[order.status];
  const canCancel = ![
    'Shipped',
    'Delivered',
    'Cancelled',
    'Refunded',
    'Partially Refunded',
  ].includes(order.status);
  const customerName = order.customer?.name || order.customerName || 'Customer';
  const customerEmail = order.customer?.email || order.customerEmail || '';
  const customerPhone = order.customer?.phone || '';
  const customerInitials = order.customer?.initials || customerName.slice(0, 2).toUpperCase() || 'CU';
  const customerTierLabel = order.customer?.tierLabel || 'Customer';
  const addressStreet = order.customer?.address && 'street' in order.customer.address ? order.customer.address.street : order.shippingAddress?.street;
  const addressCity = order.customer?.address && 'city' in order.customer.address ? order.customer.address.city : order.shippingAddress?.city;
  const addressPostcode = order.customer?.address && 'postcode' in order.customer.address ? order.customer.address.postcode : (order.shippingAddress?.postalCode || '');
  const addressCountry = order.customer?.address && 'country' in order.customer.address ? order.customer.address.country : order.shippingAddress?.country;

  return (
    <div
      id="order-drawer-backdrop"
      onClick={closeOrderDrawer}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex justify-end animate-in fade-in duration-200"
    >
      <aside
        id="order-drawer"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300 border-l border-border-subtle"
      >
        {/* Drawer Header */}
        <div className="p-5 sm:p-6 border-b border-border-subtle flex items-center justify-between bg-surface-low">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-serif text-[22px] font-medium text-primary" id="drawer-order-id">
                #{displayOrderRef}
              </span>
              <span
                id="drawer-status-pill"
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                  order.status === 'Delivered' || order.status === 'Confirmed'
                    ? 'bg-accent-green-bg text-accent-green'
                    : order.status === 'Cancelled' || order.status === 'Failed'
                    ? 'bg-accent-crimson-bg text-accent-crimson'
                    : order.status === 'Shipped'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : order.status === 'Processing' || order.status === 'Refunded' || order.status === 'Partially Refunded'
                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {order.status}
              </span>
            </div>
            <p className="text-[12.5px] text-tertiary mt-1">
              Placed online {order.date} • {order.paymentMethod || 'Online Payment'}
            </p>
          </div>

          <button
            onClick={closeOrderDrawer}
            className="p-2 text-secondary hover:text-primary rounded-lg hover:bg-surface-highest transition-colors"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Customer Profile Card */}
          <div className="p-4 rounded-xl bg-surface-low border border-border-subtle flex items-start justify-between">
            <div className="flex gap-3.5">
              <div className="w-12 h-12 rounded-full bg-primary text-white font-serif text-[18px] flex items-center justify-center shrink-0 shadow-xs">
                {customerInitials}
              </div>
              <div>
                <div className="font-semibold text-[15px] text-primary">{customerName}</div>
                <div className="text-[11.5px] text-gold font-medium mt-0.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> {customerTierLabel}
                </div>
                <div className="text-[12px] text-secondary mt-1">{customerEmail}</div>
                {customerPhone && <div className="text-[11.5px] text-tertiary mt-0.5">{customerPhone}</div>}
              </div>
            </div>
          </div>

          {/* Shipping Details */}
          <div>
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-secondary" /> Shipping Address & Courier
            </h4>
            <div className="border border-border-subtle rounded-xl p-3.5 bg-surface-lowest text-[13px] text-secondary space-y-1">
              <div className="font-medium text-primary">{customerName}</div>
              {addressStreet && <div>{addressStreet}</div>}
              <div>
                {addressCity}{addressPostcode ? `, ${addressPostcode}` : ''}
              </div>
              {addressCountry && (
                <div className="font-medium text-tertiary">
                  {addressCountry}
                </div>
              )}
              <div className="pt-2 mt-2 border-t border-border-subtle flex items-center justify-between text-[12px]">
                <span className="font-semibold text-primary">{order.shippingMethod || 'Standard Delivery'}</span>
                {order.trackingNumber && (
                  <span className="text-secondary font-mono bg-white px-2 py-0.5 rounded border border-border-subtle">
                    {order.trackingNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ordered Garments & Items */}
          <div>
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2">
              Order Items ({order.items.length})
            </h4>
            <div className="space-y-3">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="border border-border-subtle rounded-xl p-4 bg-white flex gap-4 hover:border-border-medium transition-colors"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.title || item.name}
                      className="w-16 h-20 object-cover rounded-lg bg-surface-low shrink-0 border border-border-subtle"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[14.5px] text-primary truncate">
                      {item.title || item.name}
                    </div>
                    <div className="text-[12.5px] text-secondary mt-0.5">
                      Color: <span className="font-medium text-primary">{item.color || 'Standard'}</span> • Size: <span className="font-medium text-primary">{item.size || 'Standard'}</span>
                    </div>
                    {item.sku && (
                      <div className="text-[11.5px] text-tertiary mt-1 font-mono">
                        SKU: {item.sku}
                      </div>
                    )}
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="text-[12px] text-tertiary">Qty: {item.quantity}</span>
                      <span className="text-[14px] font-bold text-primary">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Notes */}
          {order.customerNotes && (
            <div>
              <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2">
                Customer Delivery Notes
              </h4>
              <div className="bg-surface-low border border-border-subtle rounded-xl p-3.5 text-[12.5px] text-primary leading-relaxed">
                {order.customerNotes}
              </div>
            </div>
          )}

          {/* Order Timeline */}
          <div>
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-secondary" /> Order History & Timeline
            </h4>
            <div className="border border-border-subtle rounded-xl p-4 bg-surface-low/50 space-y-3">
              {order.timeline?.map((step, sIdx) => (
                <div key={sIdx} className="flex items-start gap-3 text-[12.5px]">
                  <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                  <div className="flex-1">
                    <div className="text-primary font-medium">{step.event}</div>
                    <div className="text-[11px] text-tertiary">{step.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Financial Summary */}
          <div className="border-t border-border-subtle pt-4 space-y-2 text-[13px]">
            <div className="flex justify-between text-secondary">
              <span>Subtotal</span>
              <span>${(order.amount ?? order.total).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-secondary">
              <span>Estimated Sales Tax</span>
              <span>${(order.tax ?? 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-secondary">
              <span>Shipping Fee</span>
              <span>{(order.shippingFee ?? 0) === 0 ? 'Free Shipping' : `$${(order.shippingFee ?? 0).toFixed(2)}`}</span>
            </div>
            <div className="flex justify-between text-[15px] font-bold text-primary pt-2 border-t border-border-subtle">
              <span>Order Total</span>
              <span>${Number(order.total || 0).toFixed(2)}</span>
            </div>
            {(order.refundedAmount ?? 0) > 0 && (
              <div className="flex justify-between text-[13px] font-semibold text-purple-700">
                <span>Refunded Amount</span>
                <span>-${Number(order.refundedAmount || 0).toFixed(2)}</span>
              </div>
            )}
            <div className="text-[11.5px] text-tertiary pt-1 flex items-center justify-between">
              <span>
                Payment Status: <span className="font-semibold text-primary">{order.paymentStatus}</span>
              </span>
              {isPaidOrPartial && refundableBalance > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRefundAmount(refundableBalance.toFixed(2));
                    setShowRefundForm((v) => !v);
                  }}
                  className="text-[11.5px] font-semibold text-accent-crimson hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Issue Refund
                </button>
              )}
            </div>
          </div>

          {/* Issue Refund Form */}
          {showRefundForm && isPaidOrPartial && refundableBalance > 0 && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = parseFloat(refundAmount);
                if (!amt || amt <= 0 || amt > refundableBalance || !refundReason.trim()) {
                  triggerToast(`Enter an amount up to $${refundableBalance.toFixed(2)} and a reason.`, 'error');
                  return;
                }
                setIsBusy(true);
                const res = await issueOrderRefund(order.id, {
                  amount: amt,
                  reason: refundReason.trim(),
                });
                setIsBusy(false);
                if (res.ok) {
                  setShowRefundForm(false);
                  setRefundReason('');
                }
              }}
              className="p-3.5 rounded-xl border border-accent-crimson/30 bg-accent-crimson-bg/20 space-y-2.5 text-[12.5px]"
            >
              <div className="font-semibold text-primary flex items-center justify-between">
                <span>Issue Gateway Refund</span>
                <span className="text-[11px] text-secondary">Max: ${refundableBalance.toFixed(2)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={refundableBalance}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  placeholder="Amount"
                  className="col-span-1 border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white text-primary"
                  required
                />
                <input
                  type="text"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Refund reason (e.g. Defective item)"
                  className="col-span-2 border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white text-primary"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRefundForm(false)}
                  className="px-3 py-1 rounded border border-border-subtle bg-white text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-3 py-1 rounded bg-accent-crimson text-white font-semibold disabled:opacity-60"
                >
                  {isBusy ? 'Processing...' : 'Confirm Refund'}
                </button>
              </div>
            </form>
          )}

          {/* Payment Attempts & Refunds History */}
          {((order.payments && order.payments.length > 0) || (order.refunds && order.refunds.length > 0)) && (
            <div className="space-y-3">
              {order.payments && order.payments.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-secondary" /> Payment Attempts ({order.payments.length})
                  </h4>
                  <div className="space-y-2">
                    {order.payments.map((pay) => (
                      <div key={pay.id} className="border border-border-subtle rounded-xl p-3 bg-surface-lowest text-[12px] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-primary">{pay.paymentReference}</div>
                          <div className="text-[11px] text-tertiary">
                            {pay.provider.toUpperCase()} {pay.transactionId ? `• ${pay.transactionId}` : ''}
                          </div>
                          {pay.failureReason && (
                            <div className="text-[11px] text-accent-crimson mt-0.5">{pay.failureReason}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-primary">${Number(pay.amount).toFixed(2)}</div>
                          <span className="text-[10.5px] uppercase font-bold text-secondary">{pay.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {order.refunds && order.refunds.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 text-secondary" /> Refunds ({order.refunds.length})
                  </h4>
                  <div className="space-y-2">
                    {order.refunds.map((ref) => (
                      <div key={ref.id} className="border border-border-subtle rounded-xl p-3 bg-purple-50/40 text-[12px] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-primary">{ref.refundReference}</div>
                          <div className="text-[11px] text-secondary">{ref.reason}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-purple-700">-${Number(ref.amount).toFixed(2)}</div>
                          <span className="text-[10.5px] uppercase font-bold text-secondary">{ref.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Shipments & Fulfillment */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-secondary" /> Shipments ({order.shipments?.length || 0})
              </h4>
              {(isPaidOrPartial || order.paymentMethod === 'cod') &&
                !['Cancelled', 'Failed', 'Refunded', 'Delivered'].includes(order.status) && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setIsBusy(true);
                      const res = await createShipment({
                        order_id: displayOrderRef,
                        shipping_method_code: order.shippingMethod || undefined,
                        idempotency_key: `ord_shp_${displayOrderRef}_${Date.now()}`,
                      });
                      setIsBusy(false);
                      if (res.ok && res.shipment) {
                        openShipmentModal(String(res.shipment.id));
                      }
                    }}
                    className="text-[11.5px] font-semibold text-primary underline hover:text-gold disabled:opacity-50"
                  >
                    + Create Shipment
                  </button>
                )}
            </div>
            {order.shipments && order.shipments.length > 0 ? (
              <div className="space-y-2">
                {order.shipments.map((shp) => (
                  <div
                    key={shp.id}
                    className="border border-border-subtle rounded-xl p-3 bg-surface-lowest text-[12px] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-mono font-semibold text-primary">
                        {shp.shipmentReference} {shp.trackingNumber ? `• ${shp.trackingNumber}` : ''}
                      </div>
                      <div className="text-[11px] text-tertiary">
                        {shp.carrier} • {shp.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openShipmentModal(String(shp.id))}
                      className="text-[11.5px] font-semibold text-primary underline hover:text-gold shrink-0"
                    >
                      Manage
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-tertiary">No shipments prepared for this order yet.</p>
            )}
          </div>

          {/* Internal Staff Notes */}
          <div>
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <StickyNote className="w-3.5 h-3.5 text-secondary" /> Internal Notes
            </h4>
            {order.internalNotes && order.internalNotes.length > 0 && (
              <div className="space-y-1.5 mb-2.5">
                {order.internalNotes.map((n, idx) => (
                  <div key={idx} className="bg-amber-50/60 border border-amber-200/70 rounded-lg px-3 py-2 text-[12px] text-primary">
                    <div>{n.note}</div>
                    <div className="text-[10.5px] text-tertiary mt-0.5">{n.authorName || 'Staff'} • {n.createdAt}</div>
                  </div>
                ))}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!noteInput.trim()) return;
                setIsBusy(true);
                const res = await addOrderNote(order.id, noteInput.trim());
                setIsBusy(false);
                if (res.ok) setNoteInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add internal fulfillment note..."
                className="flex-1 text-[12px] border border-border-subtle rounded-lg px-3 py-1.5 bg-surface-low focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isBusy || !noteInput.trim()}
                className="px-3 py-1.5 rounded-lg border border-border-subtle bg-white hover:bg-surface-low text-[12px] font-semibold text-primary disabled:opacity-50"
              >
                Save Note
              </button>
            </form>
          </div>
        </div>

        {/* Drawer Action Footer */}
        <div className="p-4 border-t border-border-subtle bg-surface-low space-y-2.5">
          {nextStatus === 'Shipped' && (
            <input
              type="text"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="Courier tracking # (optional when marking Shipped)"
              className="w-full text-[12px] border border-border-subtle rounded-lg px-3 py-1.5 bg-white focus:outline-none"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              onClick={handlePrintInvoice}
              className="flex-1 min-w-[120px] px-3.5 py-2.5 rounded-lg border border-border-subtle bg-white hover:bg-surface-highest text-[12.5px] font-semibold text-primary flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
            >
              <Printer className="w-4 h-4 text-secondary" />
              <span>Print Invoice</span>
            </button>

            {nextStatus && (
              <button
                disabled={isBusy}
                onClick={async () => {
                  setIsBusy(true);
                  await updateOrderStatus(
                    order.id,
                    nextStatus,
                    undefined,
                    nextStatus === 'Shipped' && trackingInput.trim() ? trackingInput.trim() : undefined
                  );
                  setIsBusy(false);
                }}
                className="flex-1 min-w-[150px] px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-60"
              >
                <CheckCircle className="w-4 h-4 text-gold" />
                <span>Mark as {nextStatus}</span>
              </button>
            )}

            {canCancel && (
              <button
                disabled={isBusy}
                onClick={async () => {
                  if (window.confirm(`Are you sure you want to cancel order #${displayOrderRef}?`)) {
                    setIsBusy(true);
                    await cancelOrder(order.id, 'Cancelled by administrator');
                    setIsBusy(false);
                  }
                }}
                className="px-3 py-2.5 rounded-lg text-[12px] font-semibold text-accent-crimson hover:bg-accent-crimson-bg transition-colors disabled:opacity-60"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
