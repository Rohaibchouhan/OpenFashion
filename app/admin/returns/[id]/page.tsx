'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import {
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  XCircle,
  User,
  Package,
  DollarSign,
  Scissors,
  Truck,
  Clock,
  Sparkles,
  Check,
  AlertTriangle,
} from 'lucide-react';

export default function ReturnDetailsPage() {
  const params = useParams();
  const returnId = params?.id as string | undefined;

  const { returns, updateReturnStatus, inspectReturn, refundReturn, refreshReturnDetail } = useAdminStore();

  useEffect(() => {
    if (returnId) {
      refreshReturnDetail(returnId);
    }
  }, [returnId, refreshReturnDetail]);

  const currentReturn = returns.find((r) => r.id === returnId) || returns[0];

  const [inspectionOutcome, setInspectionOutcome] = useState('Resellable');
  const [inspectionRestock, setInspectionRestock] = useState(true);
  const [inspectionNotesInput, setInspectionNotesInput] = useState('');
  const [showInspectPanel, setShowInspectPanel] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    action: string | null;
    targetStatus: string | null;
    title: string;
    message: string;
  }>({
    isOpen: false,
    action: null,
    targetStatus: null,
    title: '',
    message: '',
  });

  if (!currentReturn) {
    return (
      <div className="py-16 text-center space-y-4">
        <h2 className="font-serif text-[24px] text-primary">Return Record Not Found</h2>
        <p className="text-secondary text-[14px]">No return request matching ID #{returnId} was located.</p>
        <Link
          href="/admin/returns"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Returns
        </Link>
      </div>
    );
  }

  const {
    id,
    orderId,
    customerName,
    productName,
    refundAmount,
    status,
    date,
    customer,
    product,
    returnInfo,
    financial,
    inspection,
    timeline,
  } = currentReturn;

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'Accepted':
      case 'Approved & Refunded':
      case 'Store Credit Issued':
      case 'Completed':
        return 'bg-accent-green-bg text-accent-green border border-accent-green/20';
      case 'Approved':
      case 'Awaiting Shipment':
      case 'In Transit':
      case 'Received':
      case 'Inspection':
      case 'Refund Pending':
      case 'Inspection Passed':
      case 'Exchange Authorized':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'Rejected':
      case 'Declined After Inspection':
      case 'Inspection Failed':
      case 'Cancelled':
        return 'bg-accent-crimson-bg text-accent-crimson border border-accent-crimson/20';
      case 'Requested':
      case 'Under Review':
      case 'Pending Review':
      default:
        return 'bg-gold-light text-gold border border-gold-border';
    }
  };

  const openConfirmation = (action: string, targetStatus: string, title: string, message: string) => {
    setConfirmModal({
      isOpen: true,
      action,
      targetStatus,
      title,
      message,
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmModal.targetStatus) return;

    if (confirmModal.action === 'Process Gateway Refund') {
      await refundReturn(id, { reason: `Approved return ${id} settlement` });
    } else {
      await updateReturnStatus(
        id,
        confirmModal.targetStatus,
        `${confirmModal.title} confirmed by Store Operations.`
      );
    }

    setConfirmModal({ isOpen: false, action: null, targetStatus: null, title: '', message: '' });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div className="space-y-1">
          <Link
            href="/admin/returns"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-secondary hover:text-primary transition-colors mb-1 group"
          >
            <ArrowLeft className="w-4 h-4 text-tertiary group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Returns & Refunds</span>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-[26px] md:text-[32px] font-medium text-primary tracking-tight">
              Return Dossier #{id}
            </h1>
            <span
              className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider inline-flex items-center gap-1 ${getStatusBadge(
                status
              )}`}
            >
              {status}
            </span>
          </div>

          <p className="text-[12.5px] text-tertiary">
            Associated Order Commission: <strong className="text-primary font-serif">#{orderId}</strong> •
            Submitted on {date}
          </p>
        </div>

        {/* Functional Action Buttons in Header */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {/* Stage 1: Review & Approval */}
          {(status === 'Requested' || status === 'Under Review' || status === 'Pending Review') && (
            <>
              <button
                onClick={() =>
                  openConfirmation(
                    'Approve Return',
                    'Approved',
                    'Approve Return Request',
                    `Confirm approval of return request #${id} for ${customerName}? Return intake will be unlocked.`
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold shadow-sm transition-colors whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-gold shrink-0" />
                <span>Approve Return</span>
              </button>
              <button
                onClick={() =>
                  openConfirmation(
                    'Reject Return',
                    'Rejected',
                    'Reject Return Request',
                    `Are you sure you want to reject return #${id}?`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border-subtle bg-white hover:bg-accent-crimson-bg text-accent-crimson text-[12.5px] font-semibold transition-colors whitespace-nowrap"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Reject Return</span>
              </button>
            </>
          )}

          {/* Stage 2: Receive Package */}
          {(status === 'Approved' || status === 'Awaiting Shipment' || status === 'In Transit') && (
            <button
              onClick={() =>
                openConfirmation(
                  'Mark Received',
                  'Received',
                  'Confirm Return Receipt',
                  `Confirm the returned item(s) for #${id} have physically arrived at the warehouse?`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold shadow-sm transition-colors whitespace-nowrap"
            >
              <Package className="w-4 h-4 text-gold shrink-0" />
              <span>Mark Received</span>
            </button>
          )}

          {/* Stage 3: Quality & Garment Inspection */}
          {(status === 'Received' || status === 'Inspection' || status === 'Item Received' || status === 'Pending Inspection') && (
            <button
              type="button"
              onClick={() => setShowInspectPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold shadow-sm transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Record Inspection</span>
            </button>
          )}

          {/* Stage 4: Verified Refund Coordination */}
          {(status === 'Accepted' || status === 'Refund Pending' || status === 'Inspection Passed') && (
            <button
              onClick={() =>
                openConfirmation(
                  'Process Gateway Refund',
                  'Completed',
                  'Process Verified Gateway Refund',
                  `Initiate refund settlement of ${refundAmount} through the payment gateway for ${customerName}?`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold shadow-sm transition-colors whitespace-nowrap"
            >
              <DollarSign className="w-4 h-4 text-gold shrink-0" />
              <span>Process Refund ({refundAmount})</span>
            </button>
          )}

          {(status === 'Completed' || status === 'Rejected' || status === 'Declined After Inspection' || status === 'Cancelled') && (
            <span className="text-[12px] font-semibold text-tertiary px-3 py-1.5 rounded-lg bg-surface-low border border-border-subtle">
              Dossier Finalized
            </span>
          )}
        </div>
      </div>

      {showInspectPanel && (status === 'Received' || status === 'Inspection') && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await inspectReturn(id, {
              inspection_outcome: inspectionOutcome,
              inspection_notes: inspectionNotesInput.trim() || undefined,
              restock: inspectionOutcome === 'Resellable' ? inspectionRestock : false,
              accept_return: inspectionOutcome === 'Resellable',
            });
            if (res.ok) setShowInspectPanel(false);
          }}
          className="bg-white rounded-xl border border-border-subtle p-5 shadow-sm space-y-4 text-[13px]"
        >
          <h3 className="font-serif text-[18px] font-medium text-primary">Garment Inspection & Restocking Decision</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Inspection Outcome
              </label>
              <select
                value={inspectionOutcome}
                onChange={(e) => {
                  setInspectionOutcome(e.target.value);
                  if (e.target.value !== 'Resellable') setInspectionRestock(false);
                }}
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              >
                <option value="Resellable">Resellable (Eligible for Stock Restoration)</option>
                <option value="Damaged">Damaged (Do Not Restock)</option>
                <option value="Defective">Defective (Do Not Restock)</option>
                <option value="Incomplete">Incomplete (Missing Tags/Packaging)</option>
                <option value="Not Eligible">Not Eligible</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Inspection Notes
              </label>
              <input
                type="text"
                value={inspectionNotesInput}
                onChange={(e) => setInspectionNotesInput(e.target.value)}
                placeholder="Condition summary after physical inspection"
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>
          {inspectionOutcome === 'Resellable' && !currentReturn.isRestocked && (
            <label className="flex items-center gap-2 text-[12.5px] font-medium text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={inspectionRestock}
                onChange={(e) => setInspectionRestock(e.target.checked)}
              />
              <span>Restore returned quantity to sellable warehouse stock via Inventory Service</span>
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowInspectPanel(false)}
              className="px-4 py-1.5 rounded-lg border border-border-subtle text-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-primary text-white font-semibold">
              Save Inspection Outcome
            </button>
          </div>
        </form>
      )}

      {/* Main Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols wide) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product Information */}
          <div className="bg-white p-5 sm:p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
              <Package className="w-4 h-4 text-gold" />
              <h3 className="font-serif text-[18px] font-medium text-primary">
                Returned Garment & Acquisition Data
              </h3>
            </div>

            <div className="flex flex-col sm:flex-row gap-5 items-start">
              {product?.image && (
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-24 h-32 object-cover rounded-xl border border-border-subtle bg-surface-low shrink-0"
                />
              )}

              <div className="flex-1 space-y-2.5">
                <div>
                  <h4 className="font-serif text-[19px] font-medium text-primary leading-tight">
                    {product?.name}
                  </h4>
                  <div className="text-[12px] text-tertiary font-mono mt-0.5">
                    SKU: {product?.sku} • Collection: {product?.category}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border-subtle text-[12.5px]">
                  <div>
                    <span className="text-tertiary block text-[11px]">Size</span>
                    <span className="font-semibold text-primary">{product?.size}</span>
                  </div>
                  <div>
                    <span className="text-tertiary block text-[11px]">Colorway</span>
                    <span className="font-semibold text-primary">{product?.color}</span>
                  </div>
                  <div>
                    <span className="text-tertiary block text-[11px]">Quantity</span>
                    <span className="font-semibold text-primary">{product?.quantity}</span>
                  </div>
                  <div>
                    <span className="text-tertiary block text-[11px]">Original Price</span>
                    <span className="text-secondary line-through">${product?.originalPrice?.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-surface-low border border-border-subtle text-[13px]">
                  <span className="text-secondary font-medium">Final Purchase Price (Paid):</span>
                  <span className="font-serif font-bold text-primary text-[16px]">
                    ${product?.finalPrice?.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Return Information */}
          <div className="bg-white p-5 sm:p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
              <RotateCcw className="w-4 h-4 text-gold" />
              <h3 className="font-serif text-[18px] font-medium text-primary">
                Return Directive & Patron Justification
              </h3>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
                <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                  <span className="text-tertiary block text-[11px] uppercase tracking-wider font-semibold">
                    Return Reason
                  </span>
                  <span className="font-semibold text-primary mt-0.5 block">
                    {returnInfo?.reason}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                  <span className="text-tertiary block text-[11px] uppercase tracking-wider font-semibold">
                    Requested Action
                  </span>
                  <span className="font-bold text-gold mt-0.5 block">
                    {returnInfo?.requestedAction}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                  <span className="text-tertiary block text-[11px] uppercase tracking-wider font-semibold">
                    Return Method
                  </span>
                  <span className="font-semibold text-primary mt-0.5 block">
                    {returnInfo?.returnMethod}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[11.5px] font-bold text-tertiary uppercase tracking-wider block mb-1">
                  Patron's Written Explanation
                </span>
                <div className="bg-surface-low p-4 rounded-xl border border-border-subtle text-[13px] text-secondary leading-relaxed italic">
                  "{returnInfo?.customerExplanation}"
                </div>
              </div>

              {returnInfo?.customerNotes && (
                <div className="p-3 rounded-lg bg-gold-light/30 border border-gold-border text-[12px] text-primary">
                  <span className="font-bold text-gold block text-[11px] uppercase tracking-wider mb-0.5">
                    Handling Directives & Notes:
                  </span>
                  {returnInfo.customerNotes}
                </div>
              )}

              {/* Shipping Waybill Info */}
              <div className="p-3.5 rounded-xl border border-border-subtle bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]">
                <div className="flex items-center gap-2.5">
                  <Truck className="w-4 h-4 text-gold shrink-0" />
                  <div>
                    <span className="font-semibold text-primary">{returnInfo?.shippingInfo?.carrier}</span>
                    <span className="text-tertiary block text-[11.5px]">
                      Waybill: <span className="font-mono">{returnInfo?.shippingInfo?.trackingNumber}</span>
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-surface-highest text-primary">
                  {returnInfo?.shippingInfo?.status}
                </span>
              </div>
            </div>
          </div>

          {/* Product Inspection Section */}
          <div className="bg-white p-5 sm:p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
              <div className="flex items-center gap-2">
                <Scissors className="w-4 h-4 text-gold" />
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  Atelier Quality Inspection Report
                </h3>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  inspection?.status === 'Inspection Passed'
                    ? 'bg-accent-green-bg text-accent-green'
                    : inspection?.status === 'Inspection Failed'
                    ? 'bg-accent-crimson-bg text-accent-crimson'
                    : 'bg-gold-light text-gold border border-gold-border'
                }`}
              >
                {inspection?.status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
              <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                <span className="text-tertiary block text-[11px] uppercase font-semibold">
                  Garment Physical Condition
                </span>
                <span className="font-semibold text-primary mt-0.5 block">
                  {inspection?.productCondition}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                <span className="text-tertiary block text-[11px] uppercase font-semibold">
                  Tags & Tamper Packaging
                </span>
                <span className="font-semibold text-primary mt-0.5 block">
                  {inspection?.tagsAndPackaging}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                <span className="text-tertiary block text-[11px] uppercase font-semibold">
                  Signs of Wear or Alteration
                </span>
                <span
                  className={`font-semibold mt-0.5 block ${
                    inspection?.signsOfWear === 'None' || inspection?.signsOfWear === 'None observed'
                      ? 'text-primary'
                      : 'text-accent-crimson'
                  }`}
                >
                  {inspection?.signsOfWear}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-surface-low border border-border-subtle">
                <span className="text-tertiary block text-[11px] uppercase font-semibold">
                  Inspector Sign-Off
                </span>
                <span className="font-semibold text-primary mt-0.5 block">
                  {inspection?.inspectorName} ({inspection?.inspectionDate})
                </span>
              </div>
            </div>

            <div>
              <span className="text-[11.5px] font-bold text-tertiary uppercase tracking-wider block mb-1">
                Master Tailor Inspection Notes
              </span>
              <div className="bg-surface-low p-3.5 rounded-xl border border-border-subtle text-[12.5px] text-secondary leading-relaxed">
                {inspection?.notes}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col wide) */}
        <div className="space-y-6">
          {/* Customer Information Card */}
          <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gold" />
                <h3 className="font-serif text-[17px] font-medium text-primary">
                  Patron Dossier
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gold-light text-gold border border-gold-border">
                {customer?.type || 'VIP Patron'}
              </span>
            </div>

            <div className="space-y-2 text-[12.5px]">
              <div>
                <span className="text-tertiary block text-[11px]">Full Name</span>
                <span className="font-serif font-bold text-primary text-[15px]">
                  {customer?.name}
                </span>
              </div>

              <div className="pt-2 border-t border-border-subtle">
                <span className="text-tertiary block text-[11px]">Email Address</span>
                <span className="text-secondary font-medium">{customer?.email}</span>
              </div>

              <div>
                <span className="text-tertiary block text-[11px]">Direct Phone</span>
                <span className="text-secondary font-medium">{customer?.phone}</span>
              </div>

              <div>
                <span className="text-tertiary block text-[11px]">Patron ID</span>
                <span className="font-mono text-tertiary">{customer?.id}</span>
              </div>

              <div className="pt-2 border-t border-border-subtle">
                <span className="text-tertiary block text-[11px] mb-1">Residence & Shipping</span>
                <div className="bg-surface-low p-2.5 rounded-lg border border-border-subtle text-[12px] text-secondary">
                  <div>{customer?.shippingAddress?.street}</div>
                  <div>
                    {customer?.shippingAddress?.city}, {customer?.shippingAddress?.postalCode}
                  </div>
                  <div className="font-medium text-primary mt-0.5">
                    {customer?.shippingAddress?.country}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Information Card */}
          <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
              <DollarSign className="w-4 h-4 text-gold" />
              <h3 className="font-serif text-[17px] font-medium text-primary">
                Financial Settlement
              </h3>
            </div>

            <div className="space-y-2 text-[12.5px]">
              <div className="flex justify-between text-secondary">
                <span>Original Order Total</span>
                <span>${financial?.originalOrderAmount?.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Returned Garment Value</span>
                <span>${financial?.returnedProductAmount?.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Return Courier Logistics</span>
                <span className="text-emerald-700 font-medium">Complimentary</span>
              </div>
              <div className="flex justify-between text-secondary">
                <span>Applicable Deductions</span>
                <span>${financial?.applicableDeductions?.toFixed(2)}</span>
              </div>

              <div className="pt-2 border-t border-border-subtle flex justify-between text-[15px] font-bold text-primary font-serif">
                <span>Total Refund / Credit</span>
                <span className="text-gold text-[17px]">{refundAmount}</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-surface-low border border-border-subtle space-y-1 text-[11.5px] text-secondary">
              <div>
                <span className="text-tertiary block">Settlement Method:</span>
                <span className="font-semibold text-primary">{financial?.refundMethod}</span>
              </div>
              <div className="pt-1">
                <span className="text-tertiary block">Audit Transaction Ref:</span>
                <span className="font-mono text-tertiary">{financial?.transactionReference}</span>
              </div>
              <div className="pt-1">
                <span className="text-tertiary block">Ledger Status:</span>
                <span className="font-semibold text-primary">{financial?.processingStatus}</span>
              </div>
            </div>
          </div>

          {/* Return Chronological Timeline */}
          <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
              <Clock className="w-4 h-4 text-gold" />
              <h3 className="font-serif text-[17px] font-medium text-primary">
                Return Audit Timeline
              </h3>
            </div>

            <div className="space-y-3.5 relative pl-4 border-l-2 border-border-subtle ml-2">
              {timeline?.map((step, idx) => (
                <div key={step.id || idx} className="relative">
                  {/* Dot */}
                  <div
                    className={`absolute -left-[23px] top-1 w-3 h-3 rounded-full border-2 bg-white ${
                      step.completed ? 'border-gold bg-gold' : 'border-border-medium'
                    }`}
                  />
                  <div>
                    <span className="font-semibold text-[13px] text-primary block leading-tight">
                      {step.title}
                    </span>
                    <span className="text-[11px] text-tertiary block mt-0.5">{step.date}</span>
                    <p className="text-[12px] text-secondary mt-1 leading-snug">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div
          onClick={() => setConfirmModal({ ...confirmModal, isOpen: false })}
          className="fixed inset-0 bg-primary/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gold-light text-gold flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  {confirmModal.title}
                </h3>
                <p className="text-[12px] text-tertiary">Maison Action Confirmation</p>
              </div>
            </div>

            <p className="text-[13px] text-secondary leading-relaxed">
              {confirmModal.message}
            </p>

            <div className="pt-3 border-t border-border-subtle flex justify-end gap-2.5">
              <button
                onClick={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                className="px-4 py-2 rounded-lg border border-border-subtle text-[12.5px] font-semibold text-secondary hover:bg-surface-low transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={executeConfirmedAction}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold transition-colors shadow-sm"
              >
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
