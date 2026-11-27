'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Star,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trash2,
  Clock,
  Package,
  Mail,
} from 'lucide-react';
import { useAdminStore } from '@/store/admin-store';
import { AdminReviewStatus } from '@/types';

const STATUS_STYLES: Record<string, string> = {
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Hidden: 'bg-surface-highest text-secondary border-border-default',
};

export default function ReviewDrawer() {
  const {
    isReviewDrawerOpen,
    selectedReviewId,
    closeReviewDrawer,
    reviews,
    updateReviewStatus,
    deleteReview,
  } = useAdminStore();

  const [confirmAction, setConfirmAction] = useState<'reject' | 'delete' | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  useEffect(() => {
    setConfirmAction(null);
    setRejectionNote('');
    setInlineNotice(null);
  }, [selectedReviewId, isReviewDrawerOpen]);

  if (!isReviewDrawerOpen || !selectedReviewId) return null;

  const review = reviews.find((r) => String(r.id) === String(selectedReviewId));
  if (!review) return null;

  const initials = review.customerName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleApprove = async () => {
    const res = await updateReviewStatus(review.id, 'Published');
    setConfirmAction(null);
    if (!res || res.ok !== false) {
      setInlineNotice('Review approved and published.');
    }
  };

  const handleHide = async () => {
    await updateReviewStatus(review.id, 'Hidden', 'Hidden from storefront by moderator');
    setConfirmAction(null);
    setInlineNotice('Review hidden from public storefront.');
  };

  const handleConfirmReject = async () => {
    await updateReviewStatus(review.id, 'Rejected', rejectionNote.trim() || undefined);
    setConfirmAction(null);
    setRejectionNote('');
    setInlineNotice('Review marked as rejected.');
  };

  const handleRestore = async () => {
    await updateReviewStatus(review.id, 'Pending');
    setConfirmAction(null);
    setInlineNotice('Review restored to pending queue.');
  };

  const handleConfirmDelete = async () => {
    await deleteReview(review.id);
    setConfirmAction(null);
  };

  return (
    <div
      id="review-drawer-backdrop"
      onClick={closeReviewDrawer}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex justify-end animate-in fade-in duration-200"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-border-default flex flex-col overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-border-default flex items-center justify-between bg-surface-subtle/50">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono uppercase tracking-wider text-text-secondary">
                {review.id}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[review.status]}`}
              >
                {review.status}
              </span>
              {review.isVerifiedPurchase && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Purchase
                </span>
              )}
            </div>
            <h2 className="text-lg font-semibold text-primary mt-1">
              Review Details &amp; Moderation
            </h2>
          </div>

          <button
            type="button"
            onClick={closeReviewDrawer}
            aria-label="Close review details"
            className="p-2 rounded-lg text-text-secondary hover:text-primary hover:bg-surface-subtle transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {inlineNotice && (
            <div className="px-4 py-3 rounded-lg bg-surface-subtle border border-border-default text-sm text-primary flex items-center justify-between">
              <span>{inlineNotice}</span>
              <button
                type="button"
                onClick={() => setInlineNotice(null)}
                className="text-xs text-text-secondary hover:text-primary"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Customer Info */}
          <section className="p-4 rounded-xl border border-border-default bg-surface-subtle/30">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">
              Customer
            </h3>
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-primary text-white flex items-center justify-center text-sm font-semibold shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-primary truncate">
                  {review.customerName}
                </p>
                {review.customerEmail && (
                  <p className="text-xs text-text-secondary flex items-center gap-1.5 mt-0.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    {review.customerEmail}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Product Info */}
          <section className="p-4 rounded-xl border border-border-default">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-3">
              Product
            </h3>
            <div className="flex items-center gap-4">
              {review.productImage ? (
                <img
                  src={review.productImage}
                  alt={review.productName}
                  className="w-16 h-20 object-cover rounded-lg border border-border-default bg-surface-subtle shrink-0"
                />
              ) : (
                <div className="w-16 h-20 rounded-lg border border-border-default bg-surface-subtle flex items-center justify-center text-text-secondary shrink-0">
                  <Package className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-primary">
                  {review.productName}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
                  {review.productSku && (
                    <span className="font-mono">SKU: {review.productSku}</span>
                  )}
                  {review.productCategory && (
                    <span>{review.productCategory}</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Rating & Review Content */}
          <section className="p-4 rounded-xl border border-border-default space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5" aria-label={`Rated ${review.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= review.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-gray-200 fill-gray-200'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-sm font-semibold text-primary">
                  {review.rating}.0 / 5.0
                </span>
              </div>
              <span className="text-xs text-text-secondary">
                Submitted {new Date(review.date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>

            <div>
              <h4 className="text-base font-semibold text-primary">
                {review.title}
              </h4>
              <p className="text-sm text-text-secondary leading-relaxed mt-2 whitespace-pre-line">
                {review.content}
              </p>
            </div>
          </section>

          {/* Inline Confirmation Panels */}
          {confirmAction === 'reject' && (
            <section className="p-4 rounded-xl border border-red-200 bg-red-50/70 space-y-3">
              <p className="text-sm font-semibold text-red-900">
                Confirm Review Rejection
              </p>
              <p className="text-xs text-red-800">
                This review will be hidden from the storefront and moved to Rejected.
              </p>
              <textarea
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                placeholder="Optional moderation note (e.g., off-topic, promotional link, guideline violation)..."
                rows={2}
                className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-red-300"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction(null);
                    setRejectionNote('');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border-default bg-white text-primary hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700"
                >
                  Confirm Reject
                </button>
              </div>
            </section>
          )}

          {confirmAction === 'delete' && (
            <section className="p-4 rounded-xl border border-red-200 bg-red-50/70 space-y-3">
              <p className="text-sm font-semibold text-red-900">
                Permanently Delete Review?
              </p>
              <p className="text-xs text-red-800">
                This action cannot be undone. The review record will be removed from the moderation list.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border-default bg-white text-primary hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700"
                >
                  Delete Permanently
                </button>
              </div>
            </section>
          )}

          {/* Moderation History */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Moderation History
            </h3>
            {review.moderationHistory && review.moderationHistory.length > 0 ? (
              <ul className="space-y-2">
                {review.moderationHistory.map((entry, idx) => (
                  <li
                    key={`${entry.timestamp}-${idx}`}
                    className="p-3 rounded-lg border border-border-default bg-surface-subtle/40 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-primary">{entry.action}</span>
                      <span className="text-text-secondary">{entry.timestamp}</span>
                    </div>
                    {entry.note && (
                      <p className="text-text-secondary mt-1">Note: {entry.note}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-secondary italic">
                No moderation actions recorded yet.
              </p>
            )}
          </section>
        </div>

        {/* Drawer Footer Actions */}
        <div className="px-6 py-4 border-t border-border-default bg-surface-subtle/40 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setConfirmAction('delete')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>

          <div className="flex items-center gap-2">
            {review.status === 'Rejected' && (
              <button
                type="button"
                onClick={handleRestore}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-border-default bg-white text-primary hover:bg-surface-subtle transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restore to Pending
              </button>
            )}

            {review.status !== 'Rejected' && (
              <button
                type="button"
                onClick={() => setConfirmAction('reject')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-red-200 bg-white text-red-700 hover:bg-red-50 transition-colors"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            )}

            {review.status !== 'Hidden' && (
              <button
                type="button"
                onClick={handleHide}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-border-default bg-white text-secondary hover:bg-surface-subtle transition-colors"
              >
                Hide
              </button>
            )}

            {review.status !== 'Published' && (
              <button
                type="button"
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-primary text-white hover:bg-primary/90 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve &amp; Publish
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
