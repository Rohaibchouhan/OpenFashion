'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, Tag, Check } from 'lucide-react';

export default function NewDiscountModal() {
  const {
    isNewDiscountModalOpen,
    editingDiscount,
    closeNewDiscountModal,
    saveDiscount,
    discounts,
    categories,
  } = useAdminStore();

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [value, setValue] = useState('20');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2027-01-31');
  const [minSpend, setMinSpend] = useState('0');
  const [usageLimit, setUsageLimit] = useState('250');
  const [scope, setScope] = useState('All Products');
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (editingDiscount) {
      const isFixed =
        editingDiscount.discountType === 'fixed' ||
        String(editingDiscount.type || '').toLowerCase().includes('fixed');
      const numericVal = String(editingDiscount.value || '').replace(/[^0-9.]/g, '');
      const numericMin =
        editingDiscount.minSpend !== undefined
          ? String(editingDiscount.minSpend)
          : String(editingDiscount.minOrder || '0').replace(/[^0-9.]/g, '');

      setTitle(editingDiscount.title || '');
      setCode(editingDiscount.code || '');
      setDescription(editingDiscount.description || '');
      setDiscountType(isFixed ? 'fixed' : 'percentage');
      setValue(numericVal || '10');
      setStartDate(editingDiscount.startDate || '2026-11-01');
      setEndDate(editingDiscount.endDate || editingDiscount.validUntil || '2027-01-31');
      setMinSpend(numericMin || '0');
      setUsageLimit(String(editingDiscount.usageLimit ?? 100));
      setScope(editingDiscount.scope || 'All Products');
      setStatus(editingDiscount.status === 'Inactive' ? 'Inactive' : 'Active');
      setErrors({});
    } else {
      setTitle('');
      setCode('');
      setDescription('');
      setDiscountType('percentage');
      setValue('20');
      setStartDate('2026-11-01');
      setEndDate('2027-01-31');
      setMinSpend('0');
      setUsageLimit('250');
      setScope('All Products');
      setStatus('Active');
      setErrors({});
    }
  }, [editingDiscount, isNewDiscountModalOpen]);

  if (!isNewDiscountModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    const normalizedCode = code.trim().toUpperCase();
    const numValue = Number(value);
    const numMinSpend = Number(minSpend);
    const numUsageLimit = Number(usageLimit);

    if (!trimmedTitle) {
      nextErrors.title = 'Discount name is required.';
    }
    if (!normalizedCode) {
      nextErrors.code = 'Coupon code is required.';
    } else if (
      discounts.some(
        (d) => d.code.toUpperCase() === normalizedCode && d.id !== editingDiscount?.id
      )
    ) {
      nextErrors.code = 'A discount with this coupon code already exists.';
    }

    if (Number.isNaN(numValue) || numValue <= 0) {
      nextErrors.value = 'Discount value must be greater than 0.';
    } else if (discountType === 'percentage' && numValue > 100) {
      nextErrors.value = 'Percentage discount cannot exceed 100%.';
    }

    if (Number.isNaN(numMinSpend) || numMinSpend < 0) {
      nextErrors.minSpend = 'Minimum order amount must be 0 or greater.';
    }

    if (Number.isNaN(numUsageLimit) || numUsageLimit < 1 || !Number.isInteger(numUsageLimit)) {
      nextErrors.usageLimit = 'Usage limit must be a whole number of at least 1.';
    }

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      nextErrors.endDate = 'Expiration date cannot be earlier than start date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    saveDiscount({
      id: editingDiscount?.id || `DSC-${Date.now().toString().slice(-4)}`,
      code: normalizedCode,
      title: trimmedTitle,
      description: description.trim() || undefined,
      type: discountType === 'percentage' ? 'Percentage' : 'Fixed Amount',
      discountType,
      value: discountType === 'percentage' ? `${numValue}%` : `$${numValue}`,
      minSpend: numMinSpend,
      minOrder: `$${numMinSpend}`,
      usageLimit: numUsageLimit,
      timesUsed: editingDiscount?.timesUsed ?? 0,
      startDate,
      endDate,
      validUntil: endDate,
      createdAt: editingDiscount?.createdAt || new Date().toISOString().split('T')[0],
      status,
      scope,
    });
  };

  return (
    <div
      onClick={closeNewDiscountModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div className="flex items-center gap-2.5">
            <Tag className="w-5 h-5 text-gold" />
            <div>
              <h3 className="font-serif text-[19px] font-medium text-primary">
                {editingDiscount ? `Edit Discount: ${editingDiscount.code}` : 'Create Discount Code'}
              </h3>
              <p className="text-[12px] text-tertiary">
                Configure promo codes, percentage or fixed amounts, dates, and targeting.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeNewDiscountModal}
            className="p-1 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Discount Name <span className="text-accent-crimson">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g. Winter Archive Sale"
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none ${
                  errors.title ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.title && <p className="text-[11px] text-accent-crimson mt-1">{errors.title}</p>}
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Coupon Code <span className="text-accent-crimson">*</span>
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setErrors((prev) => ({ ...prev, code: '' }));
                }}
                placeholder="e.g. VELORA20"
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low font-mono font-bold uppercase focus:bg-white focus:outline-none ${
                  errors.code ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.code && <p className="text-[11px] text-accent-crimson mt-1">{errors.code}</p>}
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description of eligible items or campaign terms..."
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Discount Type
              </label>
              <select
                value={discountType}
                onChange={(e) => {
                  setDiscountType(e.target.value as 'percentage' | 'fixed');
                  setErrors((prev) => ({ ...prev, value: '' }));
                }}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                {discountType === 'percentage' ? 'Percentage (%)' : 'Fixed Amount ($)'}{' '}
                <span className="text-accent-crimson">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setErrors((prev) => ({ ...prev, value: '' }));
                }}
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low font-bold ${
                  errors.value ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.value && <p className="text-[11px] text-accent-crimson mt-1">{errors.value}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setErrors((prev) => ({ ...prev, endDate: '' }));
                }}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Expiration Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setErrors((prev) => ({ ...prev, endDate: '' }));
                }}
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low ${
                  errors.endDate ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.endDate && <p className="text-[11px] text-accent-crimson mt-1">{errors.endDate}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Minimum Order ($)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={minSpend}
                onChange={(e) => {
                  setMinSpend(e.target.value);
                  setErrors((prev) => ({ ...prev, minSpend: '' }));
                }}
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low ${
                  errors.minSpend ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.minSpend && <p className="text-[11px] text-accent-crimson mt-1">{errors.minSpend}</p>}
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Usage Limit
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={usageLimit}
                onChange={(e) => {
                  setUsageLimit(e.target.value);
                  setErrors((prev) => ({ ...prev, usageLimit: '' }));
                }}
                className={`mt-1 w-full text-[13px] border rounded-lg px-3 py-2 bg-surface-low ${
                  errors.usageLimit ? 'border-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {errors.usageLimit && <p className="text-[11px] text-accent-crimson mt-1">{errors.usageLimit}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Product / Category Targeting
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
              >
                <option value="All Products">All Products</option>
                <option value="Footwear & Accessories">Footwear &amp; Accessories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeNewDiscountModal}
              className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>{editingDiscount ? 'Save Changes' : 'Create Discount'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
