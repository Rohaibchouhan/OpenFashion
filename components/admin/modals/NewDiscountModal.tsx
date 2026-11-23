'use client';

import { useState, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, Tag, Check } from 'lucide-react';

export default function NewDiscountModal() {
  const { isNewDiscountModalOpen, closeNewDiscountModal, addNewDiscount } = useAdminStore();

  const [code, setCode] = useState('VELORA20');
  const [title, setTitle] = useState('Winter Collection Promotion');
  const [type, setType] = useState('Percentage');
  const [value, setValue] = useState('20%');
  const [minOrder, setMinOrder] = useState('$250');
  const [usageLimit, setUsageLimit] = useState<number | string>(250);
  const [validUntil, setValidUntil] = useState('2027-01-31');
  const [scope, setScope] = useState('All Products');

  if (!isNewDiscountModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const newDsc = {
      id: `DSC-${Date.now().toString().slice(-4)}`,
      code: code.toUpperCase().trim(),
      title,
      type,
      value,
      minOrder,
      usageLimit: typeof usageLimit === 'number' ? usageLimit : parseInt(usageLimit, 10) || 100,
      timesUsed: 0,
      validUntil,
      status: 'Active' as const,
      scope
    };
    addNewDiscount(newDsc);
    closeNewDiscountModal();
  };

  return (
    <div
      onClick={closeNewDiscountModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low">
          <div className="flex items-center gap-2.5">
            <Tag className="w-5 h-5 text-gold" />
            <div>
              <h3 className="font-serif text-[19px] font-medium text-primary">
                Create Discount Code
              </h3>
              <p className="text-[12px] text-tertiary">
                Configure store promo codes, percentage or fixed discounts, and usage limits.
              </p>
            </div>
          </div>
          <button
            onClick={closeNewDiscountModal}
            className="p-1 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Discount Code
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono font-bold uppercase"
              />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Discount Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
              >
                <option value="Percentage">Percentage (%)</option>
                <option value="Fixed Amount">Fixed Amount ($)</option>
                <option value="Free Shipping">Free Shipping</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Campaign Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Winter Holiday Special"
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Discount Value
              </label>
              <input
                type="text"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="20% or $50"
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-semibold"
              />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Min. Order Spend
              </label>
              <input
                type="text"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="$100"
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Redemption Limit
              </label>
              <input
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Expiration Date
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Product Scope
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low cursor-pointer"
            >
              <option value="All Products">All Catalog Products</option>
              <option value="Outerwear & Coats">Outerwear & Coats</option>
              <option value="Dresses & Eveningwear">Dresses & Eveningwear</option>
              <option value="Knitwear">Knitwear</option>
              <option value="VIP Customers Only">VIP Customers Only</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={closeNewDiscountModal}
              className="px-4 py-2 text-[13px] rounded-lg border border-border-subtle hover:bg-surface-low text-secondary font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-[13px] rounded-lg bg-primary hover:bg-primary-soft text-white font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>Create Discount</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
