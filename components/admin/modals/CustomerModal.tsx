'use client';

import { useState } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  X,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Edit3,
  Check,
  Tag
} from 'lucide-react';

export default function CustomerModal() {
  const {
    isCustomerModalOpen,
    selectedCustomerId,
    closeCustomerModal,
    customers,
    updateCustomerNotes
  } = useAdminStore();

  const customer =
    customers.find((c) => c.id === selectedCustomerId) || customers[0];

  const [notes, setNotes] = useState(customer?.notes || '');
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  if (!isCustomerModalOpen || !customer) return null;

  const handleSaveNotes = () => {
    updateCustomerNotes(customer.id, notes);
    setIsEditingNotes(false);
  };

  const lifetimeSpendRaw = (customer as unknown as { lifetimeSpendRaw?: number }).lifetimeSpendRaw || 0;
  const avgOrderValue = Math.round(lifetimeSpendRaw / Math.max(1, customer.ordersCount || 0));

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
            </div>
            <p className="text-[12.5px] text-tertiary mt-0.5">
              Customer ID: {customer.id} • Registered {customer.registeredDate || '2025'}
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
          {/* Identity Card */}
          <div className="p-4 rounded-xl bg-surface-low border border-border-subtle flex items-start justify-between">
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
                  <Phone className="w-3.5 h-3.5 text-tertiary" /> {customer.phone}
                </div>
              </div>
            </div>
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
          </div>

          {/* Fashion & Size Preferences */}
          <div>
            <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-secondary" /> Clothing & Size Preferences
            </h4>
            <div className="p-4 rounded-xl border border-border-subtle bg-surface-low/50 text-[13px] space-y-2">
              <div className="flex justify-between">
                <span className="text-secondary">Preferred Department:</span>
                <span className="font-medium text-primary">{customer.preferences?.preferredGender || "Women's Collection"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Saved Sizes:</span>
                <span className="font-medium text-primary">{customer.preferences?.preferredSizes || 'Tops: M, Shoes: 39 EU'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Email Marketing:</span>
                <span className={`font-semibold ${customer.preferences?.emailSubscribed ? 'text-accent-green' : 'text-tertiary'}`}>
                  {customer.preferences?.emailSubscribed ? 'Subscribed' : 'Not Subscribed'}
                </span>
              </div>
            </div>
          </div>

          {/* Customer Internal Notes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
                Internal Account Notes
              </h4>
              {!isEditingNotes ? (
                <button
                  onClick={() => setIsEditingNotes(true)}
                  className="text-[12px] font-medium text-gold hover:underline flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" /> Edit Notes
                </button>
              ) : (
                <button
                  onClick={handleSaveNotes}
                  className="text-[12px] font-medium text-accent-green hover:underline flex items-center gap-1"
                >
                  <Check className="w-3 h-3" /> Save Notes
                </button>
              )}
            </div>
            {isEditingNotes ? (
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full p-3 text-[13px] rounded-xl border border-border-medium bg-white focus:outline-none focus:border-primary text-primary"
                placeholder="Add internal notes about this customer..."
              />
            ) : (
              <div className="p-3.5 rounded-xl border border-border-subtle bg-surface-lowest text-[12.5px] text-secondary leading-relaxed">
                {customer.notes || 'No customer notes recorded.'}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border-subtle bg-surface-low flex justify-end gap-3">
          <button
            onClick={closeCustomerModal}
            className="px-4 py-2 rounded-lg border border-border-subtle bg-white hover:bg-surface-highest text-[13px] font-semibold text-primary transition-colors"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
