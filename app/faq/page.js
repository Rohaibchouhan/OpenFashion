'use client';

import { useState } from 'react';
import { ChevronDown, HelpCircle, Search } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState(0);
  const [searchFilter, setSearchFilter] = useState('');

  const faqs = [
    {
      category: 'Tailoring & Sizing',
      items: [
        {
          q: 'How do VELORA garments fit in comparison to standard European sizes?',
          a: 'Our silhouettes reflect modern architectural cuts. Suiting and outerwear follow tailored European sizing (e.g. EU 48 corresponds to a slim US 38R). We recommend consulting our interactive Size Guide on each product page or contacting our concierge for bespoke shoulder-to-wrist measurements.',
        },
        {
          q: 'What fabric mills do you collaborate with?',
          a: 'We work exclusively with certified Tier-1 mills, including 100% Biella virgin wools from Italy, combed Todd & Duncan cashmere from Scotland, and certified French linen from Normandy.',
        },
        {
          q: 'Are custom alterations supported?',
          a: 'All our tailored trousers are shipped with generous unfinished hems and interior split waistbands, allowing your local master tailor to achieve a bespoke break and cuff.',
        },
      ],
    },
    {
      category: 'Shipping & Delivery',
      items: [
        {
          q: 'What are your complimentary delivery thresholds?',
          a: 'We provide complimentary carbon-neutral courier delivery worldwide on all orders exceeding $100. For orders below this threshold, a flat $15 logistics fee applies.',
        },
        {
          q: 'Which carriers handle international consignments?',
          a: 'All international consignments are dispatched via DHL Express Luxury Freight or FedEx Priority with end-to-end milestone tracking and signature required upon delivery.',
        },
        {
          q: 'How quickly are orders fulfilled?',
          a: 'Orders placed before 2:00 PM EST on business days are processed and dispatched from our atelier within 24 hours.',
        },
      ],
    },
    {
      category: 'Returns & Exchanges',
      items: [
        {
          q: 'What is the VELORA return window?',
          a: 'We extend a 30-day complimentary return window from the date of package delivery. Garments must remain in unworn condition with all fabric labels and security seals intact.',
        },
        {
          q: 'How do I arrange doorstep courier pickup for returns?',
          a: 'Simply visit our Returns Portal or contact private concierge with your order reference (e.g. VEL-89421). A prepaid digital DHL return waybill will be issued with same-day doorstep pickup options.',
        },
      ],
    },
    {
      category: 'Garment Care & Longevity',
      items: [
        {
          q: 'How should I care for Grade 6A mulberry silk?',
          a: 'We recommend gentle hand washing in cool water with specialized pH-neutral silk detergent, or dry cleaning by a luxury fabric specialist. Never tumble dry or wring pure silk.',
        },
        {
          q: 'What care is recommended for Italian nappa footwear?',
          a: 'Insert cedar shoe trees immediately following wear to absorb moisture and maintain shoe geometry. Clean with a damp microfiber cloth and apply high-grade neutral beeswax cream twice annually.',
        },
      ],
    },
  ];

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Client Concierge & FAQ' }]} />

        {/* Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Knowledge Salon
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Essential guidelines regarding our tailoring standards, global freight, and garment preservation.
          </p>
        </div>

        {/* FAQ Categories & Accordions */}
        <div className="space-y-10 mb-16">
          {faqs.map((cat, catIdx) => (
            <div key={cat.category} className="space-y-4">
              <h2 className="font-serif text-xl font-medium text-on-surface border-b border-surface-variant pb-2">
                {cat.category}
              </h2>

              <div className="divide-y divide-surface-variant/60 border border-surface-variant/50 rounded-lg bg-white overflow-hidden shadow-xs">
                {cat.items.map((item, itemIdx) => {
                  const uniqueKey = `${catIdx}-${itemIdx}`;
                  const isOpen = openIndex === uniqueKey;
                  return (
                    <div key={item.q} className="transition-colors">
                      <button
                        onClick={() => setOpenIndex(isOpen ? null : uniqueKey)}
                        className="w-full p-5 text-left flex items-center justify-between gap-4 text-xs sm:text-sm font-medium text-on-surface hover:text-black focus:outline-none"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-secondary shrink-0 transition-transform duration-300 ${
                            isOpen ? 'rotate-180 text-black' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 text-xs text-secondary font-light leading-relaxed border-t border-surface-variant/30 pt-3 bg-surface-container-low/40">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
