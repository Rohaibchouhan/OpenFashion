'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { STORE_CONFIG } from '@/lib/config/store-config';
import {
  Check,
  ShieldCheck,
  CreditCard,
  Banknote,
  ArrowRight,
  ArrowLeft,
  Lock,
} from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { authApi } from '@/lib/api';
import { api } from '@/lib/api/client';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, discountAmount, appliedPromo, clearCart } = useCart();

  const [currentStep, setCurrentStep] = useState(1);
  const [submitError, setSubmitError] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    country: 'United States',
    city: '',
    street: '',
    postalCode: '',
    shippingMethod: 'standard', // 'standard' or 'express'
    paymentMethod: 'card', // 'card' or 'cod'
    cardName: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
  });

  useEffect(() => {
    if (!api.getToken()) return;
    authApi
      .getMe()
      .then((res) => {
        if (!res?.user) return;
        const u = res.user;
        const defaultAddr = (u.addresses as Array<{
          isDefault?: boolean;
          phone?: string;
          country?: string;
          city?: string;
          street?: string;
          postalCode?: string;
        }> | undefined)?.find((a) => a.isDefault) || (u.addresses?.[0] as {
          phone?: string;
          country?: string;
          city?: string;
          street?: string;
          postalCode?: string;
        } | undefined);
        setFormData((prev) => ({
          ...prev,
          fullName: prev.fullName || u.name || '',
          email: prev.email || u.email || '',
          phone: prev.phone || u.phone || defaultAddr?.phone || '',
          country: defaultAddr?.country || prev.country,
          city: prev.city || defaultAddr?.city || '',
          street: prev.street || defaultAddr?.street || '',
          postalCode: prev.postalCode || defaultAddr?.postalCode || '',
        }));
      })
      .catch(() => {
        // Ignore unauthenticated errors
      });
  }, []);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const shippingCost = formData.shippingMethod === 'express' ? 25 : subtotal >= 100 ? 0 : 15;
  const grandTotal = Math.max(0, subtotal - discountAmount + shippingCost);

  // Form validation per step
  const validateStep = (step: number) => {
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (!formData.fullName.trim()) errs.fullName = 'Full name is required';
      if (!formData.email.trim() || !formData.email.includes('@')) errs.email = 'Valid email is required';
      if (!formData.phone.trim()) errs.phone = 'Phone number is required';
    } else if (step === 2) {
      if (!formData.country.trim()) errs.country = 'Country is required';
      if (!formData.city.trim()) errs.city = 'City is required';
      if (!formData.street.trim()) errs.street = 'Street address is required';
      if (!formData.postalCode.trim()) errs.postalCode = 'Postal code is required';
    } else if (step === 4) {
      if (formData.paymentMethod === 'card') {
        if (!formData.cardName.trim()) errs.cardName = 'Name on card is required';
        if (!formData.cardNumber.trim()) errs.cardNumber = 'Card number is required';
        if (!formData.cardExpiry.trim()) errs.cardExpiry = 'Expiry is required';
        if (!formData.cardCvc.trim()) errs.cardCvc = 'CVC is required';
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 150, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 150, behavior: 'smooth' });
  };

  const handlePlaceOrder = () => {
    if (isSubmitting || items.length === 0) return;
    if (!validateStep(1) || !validateStep(2) || !validateStep(4)) {
      setSubmitError('Please review and complete all required checkout fields.');
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);
    try {
      const orderNumber = 'VEL-' + Math.floor(10000 + Math.random() * 90000);
      const orderRecord = {
        orderNumber,
        orderDate: new Date().toISOString(),
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          slug: i.slug,
          price: i.price,
          quantity: i.quantity,
          color: i.color,
          size: i.size,
          image: i.image,
        })),
        customer: {
          fullName: formData.fullName,
          email: formData.email,
          phone: formData.phone,
        },
        shippingAddress: {
          street: formData.street,
          city: formData.city,
          country: formData.country,
          postalCode: formData.postalCode,
        },
        shippingMethod: formData.shippingMethod === 'express' ? 'DHL Express Courier ($25)' : 'Standard Priority Delivery',
        paymentMethod: formData.paymentMethod === 'card' ? 'Credit / Debit Card' : 'Cash on Delivery',
        subtotal,
        discount: discountAmount,
        shipping: shippingCost,
        total: grandTotal,
        status: 'Confirmed — Awaiting Consignment',
      };

      localStorage.setItem('velora_last_order', JSON.stringify(orderRecord));
      const existingOrders = JSON.parse(localStorage.getItem('velora_orders') || '[]');
      localStorage.setItem('velora_orders', JSON.stringify([orderRecord, ...existingOrders]));

      clearCart();
      router.push('/order-confirmation');
    } catch {
      setIsSubmitting(false);
      setSubmitError('Unable to complete order. Please try again.');
    }
  };

  if (items.length === 0 && currentStep === 1) {
    return (
      <div className="w-full bg-surface min-h-[60vh] flex flex-col items-center justify-center py-20 px-4 text-center">
        <h2 className="font-serif text-2xl text-on-surface font-medium mb-2">No items to checkout</h2>
        <p className="text-xs text-secondary max-w-sm mb-6">
          Please add items to your shopping bag before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="bg-primary text-white text-xs uppercase tracking-widest font-semibold px-6 py-3 rounded"
        >
          Browse Collections
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs
          items={[
            { label: 'Shopping Bag', href: '/cart' },
            { label: 'Secure Checkout' },
          ]}
        />

        {/* Steps Progress Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10">
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between relative">
              <div className="absolute top-1/2 left-0 w-full h-0.5 bg-surface-variant -translate-y-1/2 z-0" />
              {[
                { step: 1, label: 'Customer' },
                { step: 2, label: 'Shipping' },
                { step: 3, label: 'Delivery' },
                { step: 4, label: 'Payment' },
                { step: 5, label: 'Review' },
              ].map((s) => {
                const isPassed = currentStep > s.step;
                const isCurrent = currentStep === s.step;
                return (
                  <div key={s.step} className="relative z-10 flex flex-col items-center">
                    <button
                      onClick={() => s.step < currentStep && setCurrentStep(s.step)}
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                        isPassed
                          ? 'bg-black text-white'
                          : isCurrent
                          ? 'bg-primary text-white ring-4 ring-black/10'
                          : 'bg-surface-container text-secondary border border-surface-variant'
                      }`}
                    >
                      {isPassed ? <Check className="w-4 h-4" /> : s.step}
                    </button>
                    <span
                      className={`text-[10px] uppercase tracking-wider mt-1.5 hidden sm:inline ${
                        isCurrent ? 'font-semibold text-black' : 'text-secondary'
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2-Column Checkout Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start max-w-6xl mx-auto">
          {/* Main Form (7 cols) */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/50 shadow-xs">
            {/* STEP 1: Customer Information */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs uppercase tracking-widest text-secondary font-medium">Step 1 of 5</span>
                  <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">Customer Details</h2>
                  <p className="text-xs text-secondary font-light mt-1">We will send tracking updates and receipts to this email.</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="Your full name"
                      className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>}
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="name@domain.com"
                      className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Phone Number (For Courier Coordination)
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Your phone number"
                      className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Shipping Address */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs uppercase tracking-widest text-secondary font-medium">Step 2 of 5</span>
                  <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">Shipping Address</h2>
                  <p className="text-xs text-secondary font-light mt-1">Doorstep delivery handled by our white-glove logistics partner.</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Country / Region
                    </label>
                    <select
                      value={formData.country}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                      className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black cursor-pointer"
                    >
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="France">France</option>
                      <option value="Italy">Italy</option>
                      <option value="Germany">Germany</option>
                      <option value="Canada">Canada</option>
                      <option value="Australia">Australia</option>
                      <option value="Japan">Japan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Street Address & Apartment
                    </label>
                    <input
                      type="text"
                      value={formData.street}
                      onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                      placeholder="Street address"
                      className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {errors.street && <p className="text-xs text-rose-600 mt-1">{errors.street}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        City
                      </label>
                      <input
                        type="text"
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        placeholder="City"
                        className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                      />
                      {errors.city && <p className="text-xs text-rose-600 mt-1">{errors.city}</p>}
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        Postal Code
                      </label>
                      <input
                        type="text"
                        value={formData.postalCode}
                        onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        placeholder="Postal code"
                        className="w-full text-xs border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                      />
                      {errors.postalCode && <p className="text-xs text-rose-600 mt-1">{errors.postalCode}</p>}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Shipping Method */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs uppercase tracking-widest text-secondary font-medium">Step 3 of 5</span>
                  <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">Shipping Standard</h2>
                  <p className="text-xs text-secondary font-light mt-1">Select your preferred courier priority.</p>
                </div>

                <div className="space-y-3">
                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: 'standard' })}
                    className={`flex items-start justify-between p-4 rounded border cursor-pointer transition-colors ${
                      formData.shippingMethod === 'standard'
                        ? 'border-black bg-surface-container-low'
                        : 'border-surface-variant bg-white'
                    }`}
                  >
                    <div className="flex gap-3">
                      <input
                        type="radio"
                        checked={formData.shippingMethod === 'standard'}
                        onChange={() => {}}
                        className="mt-0.5 accent-black"
                      />
                      <div>
                        <p className="text-xs font-semibold text-on-surface">Standard Priority Delivery</p>
                        <p className="text-[11px] text-secondary">3–5 business days • Carbon-neutral courier</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-on-surface">
                      {subtotal >= STORE_CONFIG.freeShippingThreshold ? 'Complimentary' : `$${STORE_CONFIG.standardShippingFee}`}
                    </span>
                  </label>

                  <label
                    onClick={() => setFormData({ ...formData, shippingMethod: 'express' })}
                    className={`flex items-start justify-between p-4 rounded border cursor-pointer transition-colors ${
                      formData.shippingMethod === 'express'
                        ? 'border-black bg-surface-container-low'
                        : 'border-surface-variant bg-white'
                    }`}
                  >
                    <div className="flex gap-3">
                      <input
                        type="radio"
                        checked={formData.shippingMethod === 'express'}
                        onChange={() => {}}
                        className="mt-0.5 accent-black"
                      />
                      <div>
                        <p className="text-xs font-semibold text-on-surface">DHL Express Luxury Freight</p>
                        <p className="text-[11px] text-secondary">1–2 business days • Dedicated atelier dispatch</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-on-surface">$25</span>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 4: Payment Selection */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs uppercase tracking-widest text-secondary font-medium">Step 4 of 5</span>
                  <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">Payment Method</h2>
                  <p className="text-xs text-secondary font-light mt-1">
                    Select your preferred payment method.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Card Option */}
                  <label
                    onClick={() => setFormData({ ...formData, paymentMethod: 'card' })}
                    className={`flex items-start justify-between p-4 rounded border cursor-pointer transition-colors ${
                      formData.paymentMethod === 'card'
                        ? 'border-black bg-surface-container-low'
                        : 'border-surface-variant bg-white'
                    }`}
                  >
                    <div className="flex gap-3">
                      <input
                        type="radio"
                        checked={formData.paymentMethod === 'card'}
                        onChange={() => {}}
                        className="mt-0.5 accent-black"
                      />
                      <div>
                        <p className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Credit / Debit Card</span>
                        </p>
                        <p className="text-[11px] text-secondary">Visa, Mastercard, American Express</p>
                      </div>
                    </div>
                  </label>

                  {/* Card Fields */}
                  {formData.paymentMethod === 'card' && (
                    <div className="p-4 bg-surface-container-low rounded border border-surface-variant space-y-3 mt-2">
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-secondary mb-1">
                          Name on Card *
                        </label>
                        <input
                          type="text"
                          value={formData.cardName}
                          onChange={(e) => setFormData({ ...formData, cardName: e.target.value })}
                          className="w-full text-xs border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {errors.cardName && <p className="text-xs text-rose-600 mt-1">{errors.cardName}</p>}
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-secondary mb-1">
                          Card Number *
                        </label>
                        <input
                          type="text"
                          value={formData.cardNumber}
                          onChange={(e) => setFormData({ ...formData, cardNumber: e.target.value })}
                          className="w-full text-xs border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black font-mono"
                        />
                        {errors.cardNumber && <p className="text-xs text-rose-600 mt-1">{errors.cardNumber}</p>}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] uppercase tracking-wider font-semibold text-secondary mb-1">
                            Expiry (MM/YY) *
                          </label>
                          <input
                            type="text"
                            value={formData.cardExpiry}
                            onChange={(e) => setFormData({ ...formData, cardExpiry: e.target.value })}
                            className="w-full text-xs border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                          />
                          {errors.cardExpiry && <p className="text-xs text-rose-600 mt-1">{errors.cardExpiry}</p>}
                        </div>
                        <div>
                          <label className="block text-[11px] uppercase tracking-wider font-semibold text-secondary mb-1">
                            Security CVC *
                          </label>
                          <input
                            type="text"
                            value={formData.cardCvc}
                            onChange={(e) => setFormData({ ...formData, cardCvc: e.target.value })}
                            className="w-full text-xs border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                          />
                          {errors.cardCvc && <p className="text-xs text-rose-600 mt-1">{errors.cardCvc}</p>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* COD Option */}
                  <label
                    onClick={() => setFormData({ ...formData, paymentMethod: 'cod' })}
                    className={`flex items-start justify-between p-4 rounded border cursor-pointer transition-colors ${
                      formData.paymentMethod === 'cod'
                        ? 'border-black bg-surface-container-low'
                        : 'border-surface-variant bg-white'
                    }`}
                  >
                    <div className="flex gap-3">
                      <input
                        type="radio"
                        checked={formData.paymentMethod === 'cod'}
                        onChange={() => {}}
                        className="mt-0.5 accent-black"
                      />
                      <div>
                        <p className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
                          <Banknote className="w-3.5 h-3.5" />
                          <span>Cash on Delivery (COD)</span>
                        </p>
                        <p className="text-[11px] text-secondary">Pay securely upon delivery receipt</p>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 5: Order Review */}
            {currentStep === 5 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs uppercase tracking-widest text-secondary font-medium">Step 5 of 5</span>
                  <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">Review & Confirm Order</h2>
                  <p className="text-xs text-secondary font-light mt-1">
                    Please review your shipping and order specifications before placing.
                  </p>
                </div>

                <div className="bg-surface-container-low rounded-lg p-5 border border-surface-variant/40 space-y-4 text-xs">
                  <div>
                    <h4 className="uppercase tracking-wider font-semibold text-secondary mb-1">Recipient & Delivery</h4>
                    <p className="font-medium text-on-surface">{formData.fullName} ({formData.phone})</p>
                    <p className="text-secondary">{formData.street}, {formData.city}, {formData.postalCode}, {formData.country}</p>
                  </div>
                  <div className="border-t border-surface-variant/40 pt-3">
                    <h4 className="uppercase tracking-wider font-semibold text-secondary mb-1">Shipping Method</h4>
                    <p className="text-on-surface font-medium">
                      {formData.shippingMethod === 'express' ? 'DHL Express Luxury Freight ($25)' : 'Standard Priority Delivery (Complimentary)'}
                    </p>
                  </div>
                  <div className="border-t border-surface-variant/40 pt-3">
                    <h4 className="uppercase tracking-wider font-semibold text-secondary mb-1">Payment Method</h4>
                    <p className="text-on-surface font-medium">
                      {formData.paymentMethod === 'card' ? 'Credit / Debit Card' : 'Cash on Delivery'}
                    </p>
                  </div>
                </div>

                <div className="border border-surface-variant rounded divide-y divide-surface-variant/40 p-4 bg-white">
                  <h4 className="text-xs uppercase tracking-wider font-semibold text-secondary mb-3">Order Items ({items.length})</h4>
                  {items.map((item) => (
                    <div key={item.itemKey} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-serif font-medium text-on-surface">{item.name}</span>
                        <div className="text-[11px] text-secondary">
                          Qty: {item.quantity} {item.color ? `• ${item.color}` : ''} {item.size ? `• ${item.size}` : ''}
                        </div>
                      </div>
                      <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {submitError && (
              <div className="mt-6 p-3.5 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700">
                {submitError}
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="pt-8 mt-8 border-t border-surface-variant flex items-center justify-between">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-secondary hover:text-black transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              ) : (
                <Link
                  href="/cart"
                  className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-secondary hover:text-black transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Return to Bag</span>
                </Link>
              )}

              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-2 bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handlePlaceOrder}
                  className="inline-flex items-center gap-2 bg-black hover:bg-[#202020] text-white px-8 py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Lock className="w-4 h-4" />
                  <span>{isSubmitting ? 'Processing Order...' : `Complete Order (${formatCurrency(grandTotal)})`}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Summary Sidebar (5 cols) */}
          <div className="lg:col-span-5 bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/50 shadow-xs space-y-6">
            <h3 className="font-serif text-lg font-medium text-on-surface border-b border-surface-variant/60 pb-3">
              Order Summary
            </h3>

            {/* Mini items list */}
            <div className="space-y-3 max-h-60 overflow-y-auto divide-y divide-surface-variant/30 pr-1">
              {items.map((item) => (
                <div key={item.itemKey} className="flex gap-3 pt-3 first:pt-0">
                  <div className="relative w-14 h-16 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/40">
                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between text-xs">
                    <div>
                      <p className="font-serif font-medium text-on-surface line-clamp-1">{item.name}</p>
                      <p className="text-[11px] text-secondary">
                        Qty: {item.quantity} {item.size ? `• ${item.size}` : ''}
                      </p>
                    </div>
                    <p className="font-medium">{formatCurrency(item.price * item.quantity)}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Cost Breakdown */}
            <div className="border-t border-surface-variant/60 pt-4 space-y-2 text-xs text-secondary font-light">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-medium text-on-surface">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedPromo?.code})</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-medium text-on-surface">
                  {shippingCost === 0 ? 'Complimentary' : formatCurrency(shippingCost)}
                </span>
              </div>
              <div className="flex justify-between text-base font-serif font-medium text-on-surface pt-3 border-t border-surface-variant/60">
                <span>Total Due</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            {/* Security note */}
            <div className="pt-2 flex items-center gap-2 text-[11px] text-secondary">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Encrypted checkout</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
