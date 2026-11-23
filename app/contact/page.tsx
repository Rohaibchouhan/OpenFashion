'use client';

import { useState, FormEvent } from 'react';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from 'lucide-react';
import { useToastStore } from '@/store/toast-store';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function ContactPage() {
  const { addToast } = useToastStore();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    subject: 'Bespoke Sizing Consultation',
    message: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!formData.fullName.trim()) errs.fullName = 'Please enter your full name';
    if (!formData.email.trim() || !formData.email.includes('@')) errs.email = 'Valid email is required';
    if (!formData.message.trim() || formData.message.length < 10) errs.message = 'Message must be at least 10 characters';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitted(true);
    addToast('Your inquiry has been relayed to the private styling concierge.', 'success');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Client Concierge & Contact' }]} />

        {/* Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-12 max-w-4xl mx-auto text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Private Client Relations
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Contact Atelier Concierge
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Whether inquiring about tailored bespoke fittings, archive availability, or shipping logistics, our advisors are at your service.
          </p>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 max-w-5xl mx-auto mb-16 items-start">
          {/* Contact Details (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/50 shadow-xs space-y-6 text-xs">
              <h3 className="font-serif text-lg font-medium text-on-surface border-b border-surface-variant/60 pb-3">
                Concierge Desks
              </h3>

              <div className="flex items-start gap-3.5">
                <Mail className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-on-surface uppercase tracking-wider">Electronic Inquiries</p>
                  <p className="text-secondary font-light">concierge@velora-couture.com</p>
                  <p className="text-secondary font-light">patronage@velora-couture.com</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Phone className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-on-surface uppercase tracking-wider">Direct Hotline</p>
                  <p className="text-secondary font-light">+1 (800) 835-6721 (North America)</p>
                  <p className="text-secondary font-light">+44 20 7946 0912 (Europe & Global)</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-on-surface uppercase tracking-wider">Operating Hours</p>
                  <p className="text-secondary font-light">Monday – Friday: 8:00 AM – 9:00 PM EST</p>
                  <p className="text-secondary font-light">Saturday: 10:00 AM – 6:00 PM EST</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-on-surface uppercase tracking-wider">Flagship Salons</p>
                  <p className="text-secondary font-light">Via Montenapoleone 18, Milan</p>
                  <p className="text-secondary font-light">742 Madison Avenue, New York</p>
                  <p className="text-secondary font-light">14 Bond Street, London</p>
                </div>
              </div>
            </div>
          </div>

          {/* Form (7 cols) */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-lg border border-surface-variant/50 shadow-xs">
            {submitted ? (
              <div className="text-center py-12 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="font-serif text-2xl text-on-surface font-medium">Inquiry Received</h3>
                <p className="text-xs text-secondary max-w-sm mx-auto font-light leading-relaxed">
                  Thank you, <strong>{formData.fullName}</strong>. A dedicated sartorial advisor will respond within 4 business hours.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setFormData({ fullName: '', email: '', subject: 'General Inquiry', message: '' });
                  }}
                  className="bg-primary text-white text-xs uppercase tracking-wider px-6 py-2.5 rounded font-medium"
                >
                  Submit Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Your Full Name
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="e.g. Elena Vance"
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                  />
                  {errors.fullName && <p className="text-rose-600 text-[11px] mt-1">{errors.fullName}</p>}
                </div>

                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="elena.vance@example.com"
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                  />
                  {errors.email && <p className="text-rose-600 text-[11px] mt-1">{errors.email}</p>}
                </div>

                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Inquiry Topic
                  </label>
                  <select
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="Bespoke Sizing Consultation">Bespoke Sizing & Fit Consultation</option>
                    <option value="Consignment & Tracking Inquiry">Consignment & Tracking Inquiry</option>
                    <option value="Returns & Exchanges Assistance">Returns & Exchanges Assistance</option>
                    <option value="Private Salon Appointment">Private Salon Appointment Booking</option>
                    <option value="Corporate & VIP Gifting">Corporate & VIP Gifting</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                    Your Message
                  </label>
                  <textarea
                    rows={5}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Please provide specifics regarding garment SKU, sizing questions, or order reference..."
                    className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black leading-relaxed"
                  />
                  {errors.message && <p className="text-rose-600 text-[11px] mt-1">{errors.message}</p>}
                </div>

                <button
                  type="submit"
                  className="w-full bg-primary hover:bg-[#252525] text-white py-3.5 rounded uppercase tracking-widest font-semibold transition-colors shadow-sm flex items-center justify-center gap-2 mt-4"
                >
                  <Send className="w-4 h-4" />
                  <span>Transmit Inquiry to Concierge</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
