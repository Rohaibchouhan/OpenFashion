import Link from 'next/link';
import { RotateCcw, PackageCheck, Sparkles, ArrowRight, ShieldAlert } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function ReturnsPage() {
  const steps = [
    {
      num: '01',
      title: 'Submit Digital Request',
      description: 'Enter your order reference (e.g. VEL-89421) in your account portal to initiate returns or specify a replacement size.',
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
