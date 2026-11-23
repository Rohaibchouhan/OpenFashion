import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Tag } from 'lucide-react';

export default function SeasonalPromoSection() {
  return (
    <section className="w-full px-5 md:px-10 lg:px-16 py-16 lg:py-24 bg-surface">
      <div className="relative overflow-hidden rounded bg-[#1c1b1b] text-[#FAF8F5] border border-surface-variant/30">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
          {/* Left Text Content */}
          <div className="lg:col-span-7 p-8 sm:p-12 lg:p-16 flex flex-col justify-between z-10">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-xs text-amber-200 text-[11px] uppercase tracking-widest font-semibold px-3 py-1.5 rounded mb-6">
                <Tag className="w-3.5 h-3.5" />
                <span>Private Mid-Season Archive</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal leading-tight tracking-tight mb-4">
                Seasonal Sale — <br />
                <span className="italic font-light text-amber-100">Up to 50% Off Selected Styles.</span>
              </h2>

              <p className="text-sm sm:text-base text-white/75 font-light leading-relaxed max-w-lg mb-8">
                Indulge in tailored outerwear, pure cashmere sweaters, and handcrafted footwear at archive-exclusive rates. Enter promotional code <strong className="text-white font-mono bg-white/10 px-2 py-0.5 rounded">VELORA15</strong> at checkout for an additional 15% discount.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/shop?filter=sale"
                className="group inline-flex items-center gap-2 bg-white text-black hover:bg-[#FAF8F5] px-7 py-3.5 text-xs font-semibold uppercase tracking-widest rounded transition-colors shadow-md"
              >
                <span>Shop Private Sale</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/shop"
                className="text-xs uppercase tracking-widest text-white/80 hover:text-white border-b border-white/40 pb-0.5 transition-colors"
              >
                Browse All Garments
              </Link>
            </div>
          </div>

          {/* Right Editorial Image */}
          <div className="lg:col-span-5 relative min-h-[300px] lg:min-h-full">
            <Image
              src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop"
              alt="Seasonal Fashion Editorial"
              fill
              className="object-cover object-center"
              sizes="(max-width: 1024px) 100vw, 40vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#1c1b1b] via-[#1c1b1b]/30 to-transparent" />
          </div>
        </div>
      </div>
    </section>
  );
}
