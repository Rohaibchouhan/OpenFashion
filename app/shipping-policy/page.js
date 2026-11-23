import Breadcrumbs from '@/components/common/Breadcrumbs';
import { Truck, ShieldCheck, Globe, Clock } from 'lucide-react';

export default function ShippingPolicyPage() {
  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Complimentary Shipping Standards' }]} />

        {/* Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Global Logistics Charter
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Shipping & Consignment Standards
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Delivering artisanal luxury with carbon-neutral transit, bespoke packaging, and white-glove security.
          </p>
        </div>

        {/* Delivery Tiers Table */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-8 shadow-xs mb-10 space-y-6">
          <h2 className="font-serif text-xl font-medium text-on-surface">Service Tiers & Transit Windows</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-surface-variant bg-surface-container-low text-on-surface font-semibold uppercase tracking-wider">
                  <th className="p-3">Courier Service</th>
                  <th className="p-3">Transit Time</th>
                  <th className="p-3">Domestic (US/EU)</th>
                  <th className="p-3">Global International</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-variant/50 text-secondary font-light">
                <tr>
                  <td className="p-3 font-medium text-on-surface">Standard Priority Freight</td>
                  <td className="p-3">3–5 Business Days</td>
                  <td className="p-3 text-emerald-700 font-medium">Complimentary over $100 ($15 otherwise)</td>
                  <td className="p-3 text-emerald-700 font-medium">Complimentary over $250 ($25 otherwise)</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-on-surface">DHL Express Luxury Courier</td>
                  <td className="p-3">1–2 Business Days</td>
                  <td className="p-3 font-medium text-black">$25</td>
                  <td className="p-3 font-medium text-black">$45</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium text-on-surface">Atelier White-Glove (Selected Cities)</td>
                  <td className="p-3">Same Day / Scheduled Window</td>
                  <td className="p-3 font-medium text-black">$50 (NY, London, Milan)</td>
                  <td className="p-3 text-secondary">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Policies Content */}
        <div className="space-y-8 text-xs sm:text-sm text-secondary font-light leading-relaxed mb-16">
          <div className="bg-white p-6 rounded-lg border border-surface-variant/40 space-y-3">
            <h3 className="font-serif text-lg font-medium text-on-surface">Atelier Dispatch Protocols</h3>
            <p>
              Every garment undergoes a multi-point sartorial inspection before sealing. Outwear and tailoring are suspended on contoured aromatic cedar hangers inside breathable cotton garment covers. Footwear includes aromatic cedar dust bags and natural beeswax polish.
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg border border-surface-variant/40 space-y-3">
            <h3 className="font-serif text-lg font-medium text-on-surface">Duties, Tariffs & Customs Clearances</h3>
            <p>
              All international shipments are dispatched on a DDP (Delivery Duty Paid) basis for patrons in North America, the European Union, the United Kingdom, Switzerland, and Japan. Applicable import duties and local taxes are pre-settled by VELORA, eliminating surprise customs charges at your door.
            </p>
          </div>

          <div className="bg-white p-6 rounded-lg border border-surface-variant/40 space-y-3">
            <h3 className="font-serif text-lg font-medium text-on-surface">Signature Security Requirement</h3>
            <p>
              To ensure safety for high-value tailoring, an adult signature is mandated upon delivery for all orders exceeding $300. In the event you are unavailable, carrier partners will attempt up to three re-deliveries or securely hold the parcel at a local private facility.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
