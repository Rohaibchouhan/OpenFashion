import Image from 'next/image';
import { Star } from 'lucide-react';

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
  location: string;
  image: string;
  rating: number;
  purchasedItem: string;
}

const TESTIMONIALS: TestimonialItem[] = [
  {
    quote:
      'The Structured Double-Breasted Wool Coat is genuinely comparable to Savile Row bespoke tailoring. The shoulder structure and weight of the Biella wool exceeded every expectation.',
    author: 'Julian Sterling',
    role: 'Architectural Director',
    location: 'London, UK',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDEkp0-mnIgZyXZjnNYCMqOwZqD1De16bpaKJEPblFSNGwqWp_BUfXBFq7ytz5iaPt2TRuoGl2ld_HuZLJpnu7kS4zEU8cEt3CCRq_5veNl7nqtyBi61vTfgG0ryTHdCR6RJT8NCnK3apHCXSH-r0VUlMyU2ofsFUXoQD-6hq53I2PM9bmsNMM1seY9jadstIoWEP2iNpaW__G0fz7_ZnlkkjhYIimK7Fmp2BgqWbdr',
    rating: 5,
    purchasedItem: 'Structured Wool Coat in Camel',
  },
  {
    quote:
      'The mulberry silk blouse feels like liquid light against the skin. The drape is effortless, the French cuffs are exquisite, and the concierge advised me on sizing with remarkable precision.',
    author: 'Camille Laurent',
    role: 'Creative Director',
    location: 'Paris, France',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAgHQ5NL0MrejrSeQxcJZYw-Nkh1_moifbdLxplj5B92PksW6jhvMioPeczbmXogiBWZjbRRRoPD-PJk1_mUWHj6eYu7Uzw-X26yDsnUSaWDw73YyDjjTSJPWh3yG075xpNfxueWon4M52YnWvilPKKT0fKHgHhtRhlbnKX8yrf_bXA6yJrq6kVc78bDp8bVmmchKl82Iop26nyFxq0CSxNDRpuIIHHbQMn1D_-vNUr',
    rating: 5,
    purchasedItem: 'Pleated Mulberry Silk Blouse in Ivory',
  },
  {
    quote:
      'Unboxing our VELORA pieces was an elevated experience in itself. From the linen garment bags to the Italian nappa sneakers, the understated craftsmanship is utterly world-class.',
    author: 'Marcus & Sophia Vance',
    role: 'Private Collectors',
    location: 'New York, USA',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDAzLGJb6NOXArKx-62VaoDlSDyN8YMUGqw1GGO3e8fpuX0F74dVfjJPEbBGvnGbcQZdTHbLb_cihPzAWC2GXbXeNCVPGF8iMJ2eyT_Wt11qhs0IS1VP2QGgs5Algo_l50jIExl8rq0sog2UgzCfAz-kLOlS0ha5lsR6Ws83nkcf8ahe2Jj2vuT08k1rNbEY8aVaCPM7FqM8wW6KcJrVr-2usj4OLtZ6wVLlYePfi0-',
    rating: 5,
    purchasedItem: 'Italian Nappa Sneakers & Cashmere Scarf',
  },
];

export default function TestimonialsSection() {
  return (
    <section className="w-full bg-surface py-20 lg:py-28 border-b border-surface-variant/60 relative">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Section Header */}
        <div className="text-center max-w-xl mx-auto mb-16">
          <div className="inline-flex items-center space-x-2 text-xs uppercase tracking-[0.25em] text-secondary font-medium mb-3">
            <span className="w-6 h-px bg-secondary" />
            <span>Client Acclaim</span>
            <span className="w-6 h-px bg-secondary" />
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight">
            What Our Customers Say
          </h2>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 leading-relaxed">
            Honored by discerning patrons in over 45 countries who choose quality over ephemeral trends.
          </p>
        </div>

        {/* Testimonials 3 Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TESTIMONIALS.map((t, i) => (
            <div
              key={i}
              className="bg-white p-8 rounded border border-surface-variant/50 flex flex-col justify-between shadow-xs relative"
            >
              <div>
                {/* Rating stars */}
                <div className="flex items-center gap-1 text-amber-500 mb-4">
                  {[...Array(t.rating)].map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>

                {/* Quote */}
                <p className="text-xs sm:text-sm text-on-surface font-light leading-relaxed mb-6 italic">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>

              {/* Author footer */}
              <div className="pt-4 border-t border-surface-variant/40 flex items-center gap-3.5">
                <div className="relative w-11 h-11 rounded-full overflow-hidden border border-surface-variant/70 shrink-0">
                  <Image src={t.image} alt={t.author} fill className="object-cover" />
                </div>
                <div>
                  <h4 className="font-serif text-sm font-medium text-on-surface">{t.author}</h4>
                  <p className="text-[11px] text-secondary font-light">
                    {t.role} • {t.location}
                  </p>
                  <p className="text-[10px] text-emerald-800 font-medium mt-0.5">
                    Verified Purchase: {t.purchasedItem}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
