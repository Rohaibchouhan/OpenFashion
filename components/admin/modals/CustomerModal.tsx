'use client';

import { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import {
  X,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Edit3,
  Check,
  Tag,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

export default function CustomerModal() {
  const {
    isCustomerModalOpen,
    selectedCustomerId,
    closeCustomerModal,
    customers,
    updateCustomerNotes,
    triggerToast,
    fetchDashboardData,
  } = useAdminStore();

  const fallbackCustomer = customers.find((c) => String(c.id) === String(selectedCustomerId)) || customers[0];
  const [detail, setDetail] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const customer = detail || fallbackCustomer;

  const [notes, setNotes] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  useEffect(() => {
    if (!isCustomerModalOpen || !selectedCustomerId) return;
    setDetail(null);
    setIsEditingNotes(false);
    setLoadingDetail(true);
    adminApi
      .getCustomer(selectedCustomerId)
      .then((res) => {
        if (res?.data?.customer) {
          setDetail(res.data.customer);
          setNotes(res.data.customer.notes || '');
        }
      })
      .catch(() => {
        setNotes(fallbackCustomer?.notes || '');
      })
      .finally(() => setLoadingDetail(false));
  }, [isCustomerModalOpen, selectedCustomerId]);

  if (!isCustomerModalOpen || !customer) return null;

  const handleSaveNotes = async () => {
    await updateCustomerNotes(String(customer.id), notes);
    setDetail((prev: any) => (prev ? { ...prev, notes } : prev));
    setIsEditingNotes(false);
  };

  const handleToggleStatus = async () => {
    const currentStatus = customer.status || 'Active';
    const nextStatus = currentStatus === 'Active' ? 'Suspended' : 'Active';
    setUpdatingStatus(true);
    try {
      const res = await adminApi.updateCustomerStatus(customer.id, nextStatus);
      const updated = res?.data?.customer;
      setDetail((prev: any) => (prev ? { ...prev, status: nextStatus, ...(updated || {}) } : prev));
      triggerToast(`Customer status updated to ${nextStatus}.`);
      fetchDashboardData();
    } catch (err: any) {
      triggerToast(err?.message || 'Unable to update customer status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const lifetimeSpendRaw = (customer as unknown as { lifetimeSpendRaw?: number }).lifetimeSpendRaw || 0;
  const avgOrderValue = Math.round(lifetimeSpendRaw / Math.max(1, customer.ordersCount || 0));
  const customerStatus = customer.status || 'Active';

  return (
    <div
      onClick={closeCustomerModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex justify-end animate-in fade-in duration-200"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-xl bg-white shadow-2xl z-50 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300 border-l border-border-subtle"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-[22px] font-medium text-primary">
                Customer Profile
              </span>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                  customer.tier === 'VIP'
                    ? 'bg-gold-light text-gold border border-gold-border'
                    : 'bg-surface-highest text-secondary'
                }`}
              >
                {customer.tier}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  customerStatus === 'Active'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {customerStatus}
              </span>
            </div>
            <p className="text-[12.5px] text-tertiary mt-0.5">
              Customer ID: {customer.id} • Registered {customer.registeredDate || '—'}
            </p>
          </div>
          <button
            onClick={closeCustomerModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {loadingDetail && (
            <div className="text-[12px] text-tertiary">Refreshing customer profile...</div>
          )}

          {/* Identity Card */}
          <div className="p-4 rounded-xl bg-surface-low border border-border-subtle flex items-start justify-between gap-3">
            <div className="flex gap-4">
              <div className="w-14 h-14 rounded-full bg-primary text-white font-serif text-[20px] flex items-center justify-center shrink-0 shadow-sm">
                {customer.initials}
              </div>
              <div>
                <h3 className="font-serif text-[19px] font-medium text-primary">
                  {customer.name}
                </h3>
                <div className="text-[12px] text-gold font-medium mt-0.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> {customer.tierLabel || 'Valued Customer'}
                </div>
                <div className="text-[12.5px] text-secondary mt-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-tertiary" /> {customer.email}
                </div>
                <div className="text-[12px] text-tertiary mt-0.5 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-tertiary" /> {customer.phone || 'No phone on file'}
                </div>
              </div>
            </div>

            <button
              onClick={handleToggleStatus}
              disabled={updatingStatus}
              className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold flex items-center gap-1.5 border transition-colors ${
                customerStatus === 'Active'
                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              {customerStatus === 'Active' ? (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{updatingStatus ? 'Updating...' : 'Suspend'}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{updatingStatus ? 'Updating...' : 'Activate'}</span>
                </>
              )}
            </button>
          </div>

          {/* Commerce Metrics Bar */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl border border-border-subtle bg-white text-center">
              <div className="text-[11px] font-medium text-tertiary uppercase tracking-wider">
                Lifetime Spend
              </div>
              <div className="text-[18px] font-bold text-primary mt-1">
                {customer.lifetimeSpend}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-white text-center">
              <div className="text-[11px] font-medium text-tertiary uppercase tracking-wider">
                Total Orders
              </div>
              <div className="text-[18px] font-bold text-primary mt-1">
                {customer.ordersCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-border-subtle bg-white text-center">
              <div className="text-[11px] font-medium text-tertiary uppercase tracking-wider">
                Avg Order Value
              </div>
              <div className="text-[18px] font-bold text-primary mt-1">
                ${avgOrderValue}
              </div>
            </div>
          </div>

          {/* Addresses */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-secondary" /> Customer Addresses
            </h4>
            {customer.shippingAddress ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                <div className="p-3 rounded-xl border border-border-subtle bg-surface-lowest">
                  <span className="font-semibold text-primary block mb-1">Default Shipping</span>
                  <p className="text-secondary">{customer.shippingAddress?.street}</p>
                  <p className="text-secondary">
                    {customer.shippingAddress?.city}, {customer.shippingAddress?.postcode}
                  </p>
                  <p className="text-tertiary font-medium">{customer.shippingAddress?.country}</p>
                </div>
                <div className="p-3 rounded-xl border border-border-subtle bg-surface-lowest">
                  <span className="font-semibold text-primary block mb-1">Billing Address</span>
                  <p className="text-secondary">{customer.billingAddress?.street || customer.shippingAddress?.street}</p>
                  <p className="text-secondary">
                    {customer.billingAddress?.city || customer.shippingAddress?.city},{' '}
                    {customer.billingAddress?.postcode || customer.shippingAddress?.postcode}
                  </p>
                  <p className="text-tertiary font-medium">{customer.billingAddress?.country || customer.shippingAddress?.country}</p>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-border-subtle bg-surface-lowest text-[12.5px] text-tertiary">
                No saved addresses on file.
              </div>
            )}
          </div>

          {/* Recent Orders */}
          {Array.isArray(customer.orders) && customer.orders.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-secondary" /> Recent Orders ({customer.orders.length})
              </h4>
              <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl overflow-hidden text-[12.5px]">
                {customer.orders.slice(0, 5).map((ord: any) => (
                  <div key={ord.id} className="p-3 flex items-center justify-between bg-surface-lowest">
                    <div>
                      <div className="font-semibold text-primary">{ord.orderNumber || ord.id}</div>
                      <div className="text-[11px] text-tertiary">{ord.date || ord.createdAt}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-primary">${Number(ord.total ?? ord.totalAmount ?? 0).toFixed(2)}</div>
                      <div className="text-[11px] text-secondary">{ord.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Internal Admin Notes */}
          <div className="space-y-2 pt-2 border-t border-border-subtle">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
                Customer Service Notes
              </h4>
              {!isEditingNotes ? (
                <button
                  onClick={() => setIsEditingNotes(true)}
                  className="text-[11.5px] font-semibold text-primary hover:text-gold flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
              ) : (
                <button
                  onClick={handleSaveNotes}
                  className="text-[11.5px] font-semibold text-emerald-700 flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> Save Notes
                </button>
              )}
            </div>

            {isEditingNotes ? (
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add styling preferences, VIP notes, or delivery instructions..."
                className="w-full p-2.5 text-[12.5px] border border-border-subtle rounded-xl bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
            ) : (
              <div className="p-3 rounded-xl border border-border-subtle bg-surface-lowest text-[12.5px] text-secondary">
                {notes || 'No customer notes recorded yet.'}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
