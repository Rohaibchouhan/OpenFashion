import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function TermsPage() {
  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Terms & Conditions' }]} />

        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Maison Terms
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Terms & Conditions
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Effective Date: November 2026 • Governing Digital Boutique Access
          </p>
        </div>

        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-10 shadow-xs space-y-8 text-xs sm:text-sm text-secondary font-light leading-relaxed mb-16">
          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">1. General Provisions</h2>
            <p>
              By accessing the VELORA website or placing an acquisition through our digital terminal, you agree to abide by these Terms and Conditions. These terms govern the relationship between VELORA and you, the client.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">2. Garment Availability & Sizing</h2>
            <p>
              All pieces offered are subject to limited atelier batch quotas. While we make every endeavor to portray accurate color tones and natural textile drape, organic variations in hand-dyed silks and vegetable-tanned leathers are celebrated markers of artisanal provenance.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">3. Pricing & Currency</h2>
            <p>
              Prices are displayed in United States Dollars (USD) or your selected local equivalent. VELORA reserves the right to adjust archival catalog pricing based on raw fiber market fluctuations prior to order confirmation.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">4. Intellectual Property</h2>
            <p>
              All designs, visual assets, photography, styling lookbooks, and trademarks appearing on VELORA are the exclusive intellectual property of VELORA Inc. Reproduction or commercial redistribution without prior written consent is strictly prohibited.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">5. Governing Law</h2>
            <p>
              These Terms shall be interpreted and governed in accordance with international commercial laws and the laws of the State of New York and the Republic of Italy.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
