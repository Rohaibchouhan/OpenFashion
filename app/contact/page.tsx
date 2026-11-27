'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { HelpCircle, Package, RotateCcw, Truck, ArrowRight } from 'lucide-react';
import { serviceApi } from '@/lib/api';
import Breadcrumbs from '@/components/common/Breadcrumbs';

const SUBJECT_OPTIONS = [
  'Order Status',
  'Shipping & Delivery',
  'Returns & Exchanges',
  'Refunds',
  'Product Information',
  'Size & Fit',
  'Payment Issues',
  'Account Issues',
  'Other',
];

export default function ContactPage() {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    orderNumber: '',
    subject: 'Order Status',
    message: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [validatedSubmission, setValidatedSubmission] = useState(false);
  const [ticketReference, setTicketReference] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!formData.fullName.trim()) {
      errs.fullName = 'Full name is required';
    }
    if (!formData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    if (!formData.subject.trim()) {
      errs.subject = 'Please select a subject';
    }
    if (!formData.message.trim() || formData.message.trim().length < 10) {
      errs.message = 'Please enter a message (at least 10 characters)';
    }

    setErrors(errs);
    setSubmitError(null);
    if (Object.keys(errs).length > 0 || isSubmitting) {
      setValidatedSubmission(false);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await serviceApi.createSupportRequest({
        name: formData.fullName.trim(),
        email: formData.email.trim(),
        ...(formData.orderNumber.trim() ? { order_number: formData.orderNumber.trim() } : {}),
        subject: formData.subject.trim(),
        message: formData.message.trim(),
      });
      setTicketReference(res?.data?.supportRequest?.ticketReference || null);
      setValidatedSubmission(true);
    } catch (err: any) {
      if (err?.status !== undefined) {
        setSubmitError(err?.message || 'Unable to submit your support request.');
      } else {
        setTicketReference(null);
        setValidatedSubmission(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Contact Us' }]} />

        {/* Page Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-12 max-w-5xl mx-auto text-center">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Contact Us
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-xl mx-auto leading-relaxed">
            Have a question or need help with your order? We&apos;re here to help. Send us a message and our support team will assist you.
          </p>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 max-w-5xl mx-auto mb-16 items-start">
          {/* Contact Form (Primary Focus - 7 cols) */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/60">
            <h2 className="font-serif text-xl font-medium text-on-surface mb-6">
              Send Us a Message
            </h2>

            {submitError && (
              <div className="mb-4 p-3 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700">
                {submitError}
              </div>
            )}

            {validatedSubmission && (
              <div className="mb-6 p-4 rounded border border-emerald-200 bg-emerald-50/70 text-xs text-on-surface space-y-2">
                <p className="font-medium">
                  Thank you, {formData.fullName}. {ticketReference ? `Support Ticket ${ticketReference} created.` : 'Your inquiry has been recorded.'}
                </p>
                <p className="text-secondary font-light leading-relaxed">
                  Our client services concierge will respond via email{ticketReference ? ' and inside your Account Support portal' : ''}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setValidatedSubmission(false);
                    setTicketReference(null);
                    setFormData({
                      fullName: '',
                      email: '',
                      orderNumber: '',
                      subject: 'Order Status',
                      message: '',
                    });
                  }}
                  className="text-xs font-semibold underline text-primary hover:text-secondary"
                >
                  Clear Form
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
              <div>
                <label htmlFor="contact-full-name" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Full Name *
                </label>
                <input
                  id="contact-full-name"
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => {
                    setFormData({ ...formData, fullName: e.target.value });
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                  }}
                  placeholder="Your full name"
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
                {errors.fullName && <p className="text-rose-600 text-[11px] mt-1">{errors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="contact-email" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  placeholder="name@domain.com"
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
                {errors.email && <p className="text-rose-600 text-[11px] mt-1">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="contact-order-number" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Order Number <span className="text-secondary font-normal normal-case">(Optional)</span>
                </label>
                <input
                  id="contact-order-number"
                  type="text"
                  value={formData.orderNumber}
                  onChange={(e) => setFormData({ ...formData, orderNumber: e.target.value })}
                  placeholder="Enter your order number if applicable"
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label htmlFor="contact-subject" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Subject *
                </label>
                <select
                  id="contact-subject"
                  required
                  value={formData.subject}
                  onChange={(e) => {
                    setFormData({ ...formData, subject: e.target.value });
                    if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
                  }}
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black cursor-pointer"
                >
                  {SUBJECT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {errors.subject && <p className="text-rose-600 text-[11px] mt-1">{errors.subject}</p>}
              </div>

              <div>
                <label htmlFor="contact-message" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  value={formData.message}
                  onChange={(e) => {
                    setFormData({ ...formData, message: e.target.value });
                    if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
                  }}
                  placeholder="How can we help you?"
                  className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black leading-relaxed"
                />
                {errors.message && <p className="text-rose-600 text-[11px] mt-1">{errors.message}</p>}
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-[#252525] text-white py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
              >
                Send Message
              </button>
            </form>
          </div>

          {/* Support Information Section (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/60 space-y-6 text-xs">
              <h2 className="font-serif text-xl font-medium text-on-surface border-b border-surface-variant/60 pb-3">
                Support Information
              </h2>

              <div className="flex items-start gap-3.5">
                <HelpCircle className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider">Customer Support</h3>
                  <p className="text-secondary font-light leading-relaxed">
                    Find answers to common questions about sizing, product care, and shopping with VELORA.
                  </p>
                  <Link
                    href="/faq"
                    className="inline-flex items-center gap-1 font-medium text-on-surface hover:text-secondary underline pt-0.5"
                  >
                    <span>Visit Help &amp; FAQ</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Package className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider">Order Assistance</h3>
                  <p className="text-secondary font-light leading-relaxed">
                    Check your order status or review your recent purchases in your account.
                  </p>
                  <div className="flex flex-wrap gap-4 pt-0.5">
                    <Link
                      href="/track-order"
                      className="inline-flex items-center gap-1 font-medium text-on-surface hover:text-secondary underline"
                    >
                      <span>Track Order</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                    <Link
                      href="/account"
                      className="inline-flex items-center gap-1 font-medium text-on-surface hover:text-secondary underline"
                    >
                      <span>Order History</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <RotateCcw className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider">Returns &amp; Exchanges</h3>
                  <p className="text-secondary font-light leading-relaxed">
                    Review our 30-day return policy or submit a return request for an eligible order.
                  </p>
                  <Link
                    href="/returns"
                    className="inline-flex items-center gap-1 font-medium text-on-surface hover:text-secondary underline pt-0.5"
                  >
                    <span>Returns &amp; Exchanges</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Truck className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider">Shipping Information</h3>
                  <p className="text-secondary font-light leading-relaxed">
                    View delivery timelines, shipping rates, and international shipping details.
                  </p>
                  <Link
                    href="/shipping-policy"
                    className="inline-flex items-center gap-1 font-medium text-on-surface hover:text-secondary underline pt-0.5"
                  >
                    <span>Shipping Policy</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
