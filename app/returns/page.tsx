'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { checkoutApi } from '@/lib/api/checkout';
import { serviceApi } from '@/lib/api/service';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function ReturnsPage() {
  const [formData, setFormData] = useState({
    orderNumber: '',
    email: '',
    itemName: '',
    quantity: 1,
    requestedAction: 'Refund' as 'Refund' | 'Exchange' | 'Store Credit',
    reason: 'wrong_size',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [createdReturnId, setCreatedReturnId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.orderNumber.trim()) errs.orderNumber = 'Order reference is required';
    if (!formData.email.trim() || !formData.email.includes('@')) errs.email = 'Valid email is required';
    if (!formData.itemName.trim()) errs.itemName = 'Item name is required';
    setErrors(errs);
    if (Object.keys(errs).length > 0 || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const orderNumber = formData.orderNumber.trim();
      let matchedOrderItemId: number | undefined;
      let matchedSku: string | undefined;

      // Resolve authoritative order item ID / SKU when order is accessible
      try {
        const ordRes = await checkoutApi.getOrder(orderNumber, { email: formData.email.trim() });
        const orderItems = (ordRes?.data?.order as unknown as {
          items?: Array<{ id?: number | string; name?: string; sku?: string }>;
        })?.items;
        if (Array.isArray(orderItems) && orderItems.length > 0) {
          const needle = formData.itemName.trim().toLowerCase();
          const match =
            orderItems.find(
              (it) =>
                it.name?.toLowerCase().includes(needle) ||
                it.sku?.toLowerCase() === needle
            ) || (orderItems.length === 1 ? orderItems[0] : undefined);
          if (match) {
            if (match.id && !Number.isNaN(Number(match.id))) {
              matchedOrderItemId = Number(match.id);
            }
            if (match.sku) {
              matchedSku = match.sku;
            }
          }
        }
      } catch {
        // Proceed cleanly to v1 return endpoint validation
      }

      const res = await serviceApi.createReturn({
        order_number: orderNumber,
        ...(matchedOrderItemId ? { order_item_id: matchedOrderItemId } : {}),
        ...(matchedSku ? { sku: matchedSku } : {}),
        quantity: Math.max(1, Number(formData.quantity) || 1),
        requested_action: formData.requestedAction,
        reason: formData.reason,
        customer_explanation: formData.notes.trim()
          ? `${formData.itemName.trim()} — ${formData.notes.trim()}`
          : formData.itemName.trim(),
        idempotency_key: `ret_${orderNumber}_${matchedOrderItemId || 'item'}_${Date.now()}`,
      });
      if (res && res.success === false) {
        setSubmitError(res.message || 'Unable to submit return request.');
        return;
      }
      setCreatedReturnId(res?.data?.return?.id || null);
      setSubmitted(true);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        setSubmitError('Please sign in to your VELORA account to initiate an authenticated return request.');
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to submit return request right now.';
        setSubmitError(msg || 'Unable to submit return request right now.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    {
      num: '01',
      title: 'Submit Digital Request',
      description: 'Enter your order reference in your account portal to initiate returns or specify a replacement size.',
    },
    {
      num: '02',
      title: 'Affix Prepaid Courier Waybill',
      description: 'Download the prepaid DHL return label provided instantly by our concierge or request a paper waybill to be delivered.',
    },
    {
      num: '03',
      title: 'Complimentary Doorstep Pickup',
      description: 'Schedule a tailored courier pickup directly at your home or office, or deposit the sealed box at any authorized DHL drop-point.',
    },
    {
      num: '04',
      title: 'Prompt Reimbursement',
      description: 'Upon arrival at our atelier, your return is inspected within 48 hours and reimbursement or replacement shipment is released.',
    },
  ];

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Complimentary Returns & Exchanges' }]} />

        {/* Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Peace of Mind
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            30-Day Returns & Exchanges
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            We invite you to experience our garments with total confidence. Complimentary doorstep collection arranged worldwide.
          </p>
        </div>

        {/* 4 Steps Section */}
        <div className="mb-14">
          <h2 className="font-serif text-2xl font-normal text-on-surface mb-8 text-center">
            The 4-Step Concierge Return Process
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <div
                key={s.num}
                className="bg-white p-6 rounded border border-surface-variant/50 shadow-xs space-y-3 relative flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono text-2xl font-semibold text-secondary/40 block mb-2">{s.num}</span>
                  <h3 className="font-serif text-base font-medium text-on-surface">{s.title}</h3>
                  <p className="text-xs text-secondary font-light leading-relaxed mt-2">{s.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Eligibility Conditions */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-8 shadow-xs space-y-6 text-xs sm:text-sm text-secondary font-light leading-relaxed mb-12">
          <h3 className="font-serif text-xl font-medium text-on-surface border-b border-surface-variant/60 pb-3">
            Eligibility Standards
          </h3>
          <ul className="space-y-3 list-disc pl-5">
            <li>
              <strong>Unworn & Unaltered:</strong> Garments must not exhibit signs of wear, laundering, perfume scents, or tailoring alterations.
            </li>
            <li>
              <strong>Atelier Security Tags:</strong> The black silk security ribbon attached to outerwear and dresses must remain uncut and undamaged.
            </li>
            <li>
              <strong>Footwear Trial Guidance:</strong> All footwear must be tried on carpeted or soft surfaces only to prevent marking delicate leather soles.
            </li>
            <li>
              <strong>Original Packaging:</strong> Please return garments inside their original linen garment covers, boxes, and cedar dust bags.
            </li>
          </ul>
        </div>

        {/* Return Request Form */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-8 shadow-xs mb-12">
          <h2 className="font-serif text-2xl font-normal text-on-surface mb-2">
            Submit a Return Request
          </h2>
          <p className="text-xs text-secondary font-light mb-6">
            Provide your order reference and item details to initiate a return or size exchange.
          </p>

          {submitted ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <h3 className="font-serif text-lg text-on-surface">Return Request Received</h3>
              <p className="text-xs text-secondary max-w-md mx-auto">
                Your return request for order <span className="font-mono text-on-surface">{formData.orderNumber}</span> has been submitted.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setCreatedReturnId(null);
                  setFormData({
                    orderNumber: '',
                    email: '',
                    itemName: '',
                    quantity: 1,
                    requestedAction: 'Refund',
                    reason: 'wrong_size',
                    notes: '',
                  });
                }}
                className="text-xs uppercase tracking-wider font-semibold underline text-primary"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {submitError && (
                <div className="p-3 rounded border border-rose-200 bg-rose-50 text-rose-700">
                  {submitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Order Reference *
                  </label>
                  <input
                    type="text"
                    value={formData.orderNumber}
                    onChange={(e) => setFormData((prev) => ({ ...prev, orderNumber: e.target.value }))}
                    placeholder="Your order number"
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black font-mono"
                  />
                  {errors.orderNumber && <p className="text-rose-600 mt-1">{errors.orderNumber}</p>}
                </div>

                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="name@domain.com"
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                  />
                  {errors.email && <p className="text-rose-600 mt-1">{errors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    value={formData.itemName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, itemName: e.target.value }))}
                    placeholder="Product name"
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                  />
                  {errors.itemName && <p className="text-rose-600 mt-1">{errors.itemName}</p>}
                </div>

                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Reason
                  </label>
                  <select
                    value={formData.reason}
                    onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="wrong_size">Size / Fit Exchange</option>
                    <option value="damaged">Damaged or Defective</option>
                    <option value="not_as_described">Not as Expected</option>
                    <option value="wrong_product">Wrong Item Delivered</option>
                    <option value="changed_mind">Changed Mind</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Requested Resolution
                  </label>
                  <select
                    value={formData.requestedAction}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        requestedAction: e.target.value as 'Refund' | 'Exchange' | 'Store Credit',
                      }))
                    }
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="Refund">Refund to Original Payment Method</option>
                    <option value="Exchange">Exchange for Another Variant</option>
                    <option value="Store Credit">Store Credit</option>
                  </select>
                </div>
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                  />
                </div>
              </div>

              {createdReturnId && (
                <p className="text-xs text-emerald-700 font-medium">
                  Created return reference: {createdReturnId}
                </p>
              )}

              <div>
                <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Additional Details
                </label>
                <textarea
                  rows={3}
                  value={formData.notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Optional details about your return or preferred exchange size"
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-primary hover:bg-[#252525] text-white px-6 py-3 rounded uppercase tracking-widest font-semibold transition-colors disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting Request...' : 'Submit Return Request'}
              </button>
            </form>
          )}
        </div>

        {/* Contact CTA */}
        <div className="text-center bg-surface-container-low p-8 rounded-lg border border-surface-variant/60 mb-16">
          <h3 className="font-serif text-xl text-on-surface font-medium mb-2">Need Concierge Assistance?</h3>
          <p className="text-xs text-secondary mb-6 font-light">
            Our sartorial consultants are happy to expedite size exchanges before your return arrives.
          </p>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 bg-primary text-white text-xs uppercase tracking-widest font-semibold px-6 py-3 rounded hover:bg-[#252525] transition-colors"
          >
            <span>Contact Private Concierge</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
