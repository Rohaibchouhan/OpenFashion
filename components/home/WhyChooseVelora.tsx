import { ShieldCheck, Truck, RotateCcw, Clock } from 'lucide-react';

export default function WhyChooseVelora() {
  const benefits = [
    {
      icon: ShieldCheck,
      title: 'Bespoke Craftsmanship',
      description:
        'Sourced from historic Biella and Scottish mills. Handcrafted with full-canvas construction and Grade 6A natural silks.',
    },
    {
      icon: Truck,
      title: 'Carbon-Neutral Courier',
      description:
        'Complimentary expedited global delivery on all orders over $100, delivered in 100% biodegradable FSC-certified packaging.',
    },
    {
      icon: RotateCcw,
      title: 'Complimentary Returns',
      description:
        'Enjoy 30 days to experience your garments with seamless doorstep courier collection and dedicated exchange support.',
    },
    {
      icon: Clock,
      title: 'Private Styling Concierge',
      description:
        'Personal sartorial consultants available six days a week to advise on bespoke measurements, gift wrapping, and wardrobe curation.',
    },
  ];

  return (
    <section className="w-full bg-surface-container-low py-20 lg:py-28 border-b border-surface-variant/70">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Header */}
        <div className="text-center max-w-xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 text-xs uppercase tracking-[0.25em] text-secondary font-medium mb-3">
            <span className="w-6 h-px bg-secondary" />
            <span>The VELORA Promise</span>
            <span className="w-6 h-px bg-secondary" />
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight">
            Why Choose VELORA
          </h2>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 leading-relaxed">
            Elevating modern e-commerce with artisanal integrity, sustainable practices, and attentive personal care.
          </p>
        </div>

        {/* 4 Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {benefits.map((b, i) => {
            const Icon = b.icon;
            return (
              <div
                key={i}
                className="bg-white p-8 rounded border border-surface-variant/40 flex flex-col items-center text-center shadow-xs hover:shadow-md transition-shadow duration-300"
              >
                <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-primary mb-6">
                  <Icon className="w-6 h-6 stroke-[1.5]" />
                </div>
                <h3 className="font-serif text-lg font-medium text-on-surface mb-2.5">
                  {b.title}
                </h3>
                <p className="text-xs text-secondary font-light leading-relaxed">
                  {b.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
