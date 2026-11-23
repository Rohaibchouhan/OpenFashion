import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function PrivacyPage() {
  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Privacy Policy' }]} />

        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Client Confidentiality
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Privacy & Data Charter
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Effective Date: November 2026 • Version 2.4
          </p>
        </div>

        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-10 shadow-xs space-y-8 text-xs sm:text-sm text-secondary font-light leading-relaxed mb-16">
          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">1. Introduction & Scope</h2>
            <p>
              VELORA (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;) respects the discretion and privacy of our global clientele. This Privacy Charter delineates the methodologies by which we handle and protect information collected through our digital boutique, private lookbooks, and concierge desks.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">2. Information We Collect</h2>
            <p>We collect information you explicitly provide during your interactions with VELORA, including:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Contact coordinates: Legal name, electronic mail address, telephone number, and postal address.</li>
              <li>Sartorial preferences: Sizing choices, saved lookbook items, and order consignment records.</li>
              <li>Technical telemetries: Browser attributes, IP regional locale, and cookie session identifiers.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">3. Purpose of Processing</h2>
            <p>Information processed by VELORA serves strictly necessary functions:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Processing, authenticating, and dispatching bespoke fashion consignments.</li>
              <li>Delivering milestone courier telemetry notifications via email or SMS.</li>
              <li>Providing dedicated sizing guidance via private styling concierge.</li>
              <li>Preventing unauthorized digital fraud and safeguarding transactions.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">4. Data Sharing & Third Parties</h2>
            <p>
              VELORA does not sell, trade, or rent client information to any third party. Data is shared exclusively with accredited partners vital to fulfillment: white-glove courier partners (DHL, FedEx) and PCI-DSS Tier 1 payment processors.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-lg font-medium text-on-surface">5. Patron Rights & Inquiries</h2>
            <p>
              Under global standards (including GDPR and CCPA), you preserve the perpetual right to request access, rectification, or deletion of your salon data. For inquiries, reach our data protection officer at <strong>privacy@velora-couture.com</strong>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
