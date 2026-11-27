'use client';

import { useMemo, useState } from 'react';
import {
  Star,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Trash2,
  RotateCcw,
  ShieldCheck,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Package,
  AlertTriangle,
} from 'lucide-react';
import { useAdminStore } from '@/store/admin-store';
import { AdminReview, AdminReviewStatus } from '@/types';

type TabFilter = 'All' | AdminReviewStatus;
type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

const PAGE_SIZE = 5;

const STATUS_BADGE_MAP: Record<string, string> = {
  Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Hidden: 'bg-surface-highest text-secondary border-border-default',
};

export default function AdminReviewsPage() {
  const { reviews, openReviewDrawer, updateReviewStatus, deleteReview } = useAdminStore();

  const [activeTab, setActiveTab] = useState<TabFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [inlineFeedback, setInlineFeedback] = useState<string | null>(null);
  const [pendingDialog, setPendingDialog] = useState<{
    type: 'reject' | 'delete';
    review: AdminReview;
  } | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  // Overview metrics
  const stats = useMemo(() => {
    const total = reviews.length;
    const published = reviews.filter((r) => r.status === 'Published').length;
    const pending = reviews.filter((r) => r.status === 'Pending').length;
    const rejected = reviews.filter((r) => r.status === 'Rejected').length;
    const avgRating =
      total > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / total).toFixed(1)
        : '0.0';

    return { total, published, pending, rejected, avgRating };
  }, [reviews]);

  // Unique products for product filter dropdown
  const productOptions = useMemo(() => {
    const map = new Map<string, string>();
    reviews.forEach((r) => {
      if (!map.has(r.productId)) {
        map.set(r.productId, r.productName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [reviews]);

  // Filtered and sorted reviews
  const filteredReviews = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = reviews.filter((review) => {
      if (activeTab !== 'All' && review.status !== activeTab) return false;
      if (statusFilter !== 'all' && review.status !== statusFilter) return false;
      if (ratingFilter !== 'all' && review.rating !== Number(ratingFilter)) return false;
      if (productFilter !== 'all' && review.productId !== productFilter) return false;

      if (query) {
        const haystack = [
          String(review.id),
          review.customerName,
          review.customerEmail || '',
          review.productName,
          review.productSku || '',
          review.title,
          review.content,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      }
      if (sortBy === 'highest') {
        return b.rating - a.rating || new Date(b.date).getTime() - new Date(a.date).getTime();
      }
      return a.rating - b.rating || new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [reviews, activeTab, statusFilter, ratingFilter, productFilter, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedReviews = filteredReviews.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    ratingFilter !== 'all' ||
    productFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setRatingFilter('all');
    setProductFilter('all');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const handleTabChange = (tab: TabFilter) => {
    setActiveTab(tab);
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const handleApprove = (review: AdminReview) => {
    updateReviewStatus(review.id, 'Published');
    setInlineFeedback(`Review ${review.id} for "${review.productName}" has been approved and published.`);
  };

  const handleRestore = (review: AdminReview) => {
    updateReviewStatus(review.id, 'Pending');
    setInlineFeedback(`Review ${review.id} has been restored to Pending.`);
  };

  const handleConfirmDialog = () => {
    if (!pendingDialog) return;
    if (pendingDialog.type === 'reject') {
      updateReviewStatus(
        pendingDialog.review.id,
        'Rejected',
        rejectionNote.trim() || undefined
      );
      setInlineFeedback(`Review ${pendingDialog.review.id} has been rejected.`);
    } else {
      deleteReview(pendingDialog.review.id);
      setInlineFeedback(`Review ${pendingDialog.review.id} has been permanently deleted.`);
    }
    setPendingDialog(null);
    setRejectionNote('');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Reviews &amp; Ratings
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Inspect, moderate, and manage customer product reviews across the VELORA catalog.
          </p>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {inlineFeedback && (
        <div className="px-4 py-3 rounded-xl bg-white border border-border-default shadow-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-primary">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{inlineFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setInlineFeedback(null)}
            className="text-xs font-medium text-text-secondary hover:text-primary"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Overview Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-border-default p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
              Total Reviews
            </span>
            <MessageSquare className="w-4 h-4 text-text-secondary" />
          </div>
          <p className="text-2xl font-bold text-primary mt-2">{stats.total}</p>
          <p className="text-xs text-text-secondary mt-1">All submitted feedback</p>
        </div>

        <div className="bg-white rounded-xl border border-border-default p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
              Published
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-2">{stats.published}</p>
          <p className="text-xs text-text-secondary mt-1">Visible on storefront</p>
        </div>

        <div className="bg-white rounded-xl border border-border-default p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
              Pending
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-2">{stats.pending}</p>
          <p className="text-xs text-text-secondary mt-1">Awaiting moderation</p>
        </div>

        <div className="bg-white rounded-xl border border-border-default p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
              Rejected
            </span>
            <XCircle className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-2xl font-bold text-red-700 mt-2">{stats.rejected}</p>
          <p className="text-xs text-text-secondary mt-1">Hidden from catalog</p>
        </div>

        <div className="bg-white rounded-xl border border-border-default p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
              Avg. Rating
            </span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-2">
            <p className="text-2xl font-bold text-primary">{stats.avgRating}</p>
            <span className="text-xs text-text-secondary">/ 5.0</span>
          </div>
          <p className="text-xs text-text-secondary mt-1">Across all products</p>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-xl border border-border-default shadow-xs overflow-hidden">
        {/* Status Tabs */}
        <div className="px-5 pt-4 border-b border-border-default flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'All', label: 'All Reviews', count: stats.total },
              { key: 'Pending', label: 'Pending', count: stats.pending },
              { key: 'Published', label: 'Published', count: stats.published },
              { key: 'Rejected', label: 'Rejected', count: stats.rejected },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`px-3.5 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-text-secondary hover:text-primary'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs ${
                    isActive
                      ? 'bg-primary text-white'
                      : 'bg-surface-subtle text-text-secondary'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="p-4 border-b border-border-default bg-surface-subtle/30 flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by customer, product, SKU, title, or review ID..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-border-default rounded-lg text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by rating"
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-border-default rounded-lg text-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              <option value="all">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>

            <select
              aria-label="Filter by product"
              value={productFilter}
              onChange={(e) => {
                setProductFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-border-default rounded-lg text-primary max-w-[200px] focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              <option value="all">All Products</option>
              {productOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-border-default rounded-lg text-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Published">Published</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              aria-label="Sort reviews"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-border-default rounded-lg text-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
            </select>
          </div>
        </div>

        {/* Table or Empty State */}
        {reviews.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <MessageSquare className="w-10 h-10 text-text-secondary/50 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-primary">No reviews yet</h3>
            <p className="text-sm text-text-secondary mt-1">
              Customer product reviews will appear here once submitted.
            </p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <MessageSquare className="w-10 h-10 text-text-secondary/50 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-primary">
              {hasActiveFilters
                ? 'No reviews match your filters'
                : `No ${activeTab.toLowerCase()} reviews`}
            </h3>
            <p className="text-sm text-text-secondary mt-1">
              {hasActiveFilters
                ? 'Try adjusting your search query, rating, product, or status filters.'
                : `There are currently no reviews with status "${activeTab}".`}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 rounded-lg text-sm font-medium border border-border-default bg-white text-primary hover:bg-surface-subtle transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle/40 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Rating</th>
                  <th className="py-3.5 px-4">Review</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default text-sm">
                {paginatedReviews.map((review) => (
                  <tr
                    key={review.id}
                    className="hover:bg-surface-subtle/30 transition-colors"
                  >
                    <td className="py-4 px-4 align-top">
                      <div className="space-y-1">
                        <p className="font-medium text-primary">{review.customerName}</p>
                        {review.customerEmail && (
                          <p className="text-xs text-text-secondary">{review.customerEmail}</p>
                        )}
                        {review.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200">
                            <ShieldCheck className="w-3 h-3" />
                            Verified Purchase
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 align-top">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {review.productImage ? (
                          <img
                            src={review.productImage}
                            alt={review.productName}
                            className="w-10 h-12 object-cover rounded-md border border-border-default bg-surface-subtle shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-12 rounded-md border border-border-default bg-surface-subtle flex items-center justify-center text-text-secondary shrink-0">
                            <Package className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-primary truncate max-w-[180px]">
                            {review.productName}
                          </p>
                          {review.productSku && (
                            <p className="text-xs font-mono text-text-secondary">
                              {review.productSku}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4 align-top whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= review.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-gray-200 fill-gray-200'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-text-secondary mt-1">
                        {review.rating}.0 / 5
                      </p>
                    </td>

                    <td className="py-4 px-4 align-top max-w-xs">
                      <p className="font-medium text-primary line-clamp-1">
                        {review.title}
                      </p>
                      <p className="text-xs text-text-secondary line-clamp-2 mt-0.5">
                        {review.content}
                      </p>
                    </td>

                    <td className="py-4 px-4 align-top whitespace-nowrap text-xs text-text-secondary">
                      {new Date(review.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-4 px-4 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE_MAP[review.status]}`}
                      >
                        {review.status}
                      </span>
                    </td>

                    <td className="py-4 px-4 align-top whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openReviewDrawer(String(review.id))}
                          title="View Review Details"
                          className="p-1.5 rounded-lg text-text-secondary hover:text-primary hover:bg-surface-subtle transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {review.status !== 'Published' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(review)}
                            title="Approve Review"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}

                        {review.status !== 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectionNote('');
                              setPendingDialog({ type: 'reject', review });
                            }}
                            title="Reject Review"
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}

                        {review.status === 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => handleRestore(review)}
                            title="Restore to Pending"
                            className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 transition-colors"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPendingDialog({ type: 'delete', review })}
                          title="Delete Review"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredReviews.length > 0 && (
          <div className="px-5 py-3.5 border-t border-border-default bg-surface-subtle/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-text-secondary">
            <span>
              Showing{' '}
              <strong className="text-primary">
                {(safePage - 1) * PAGE_SIZE + 1}
              </strong>
              –
              <strong className="text-primary">
                {Math.min(safePage * PAGE_SIZE, filteredReviews.length)}
              </strong>{' '}
              of <strong className="text-primary">{filteredReviews.length}</strong>{' '}
              reviews
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-default bg-white text-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-subtle transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="px-2.5 font-medium text-primary">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-default bg-white text-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-subtle transition-colors"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Reject & Delete */}
      {pendingDialog && (
        <div
          onClick={() => {
            setPendingDialog(null);
            setRejectionNote('');
          }}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-border-default shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-primary">
                  {pendingDialog.type === 'reject'
                    ? 'Reject Customer Review'
                    : 'Delete Customer Review'}
                </h3>
                <p className="text-xs text-text-secondary mt-1">
                  {pendingDialog.type === 'reject'
                    ? `Rejecting review ${pendingDialog.review.id} by ${pendingDialog.review.customerName} will hide it from the storefront.`
                    : `Are you sure you want to permanently delete review ${pendingDialog.review.id} by ${pendingDialog.review.customerName}? This cannot be undone.`}
                </p>
              </div>
            </div>

            {pendingDialog.type === 'reject' && (
              <div>
                <label className="block text-xs font-medium text-primary mb-1.5">
                  Moderation Note (Optional)
                </label>
                <textarea
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                  rows={3}
                  placeholder="Reason for rejecting this review..."
                  className="w-full rounded-lg border border-border-default px-3 py-2 text-xs text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingDialog(null);
                  setRejectionNote('');
                }}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-border-default bg-white text-primary hover:bg-surface-subtle transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDialog}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                {pendingDialog.type === 'reject' ? 'Confirm Reject' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
