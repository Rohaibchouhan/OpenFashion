import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function GenderCampaignsSection() {
  return (
    <section className="w-full bg-surface py-20 lg:py-28 border-b border-surface-variant/60">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* For Him Card */}
          <div className="group relative overflow-hidden rounded bg-surface-container-low border border-surface-variant/40 flex flex-col justify-end min-h-[520px] sm:min-h-[580px] p-8 sm:p-12">
            <Image
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuATKxHPuXsdrN_73kAYZys7qHyH3cnfIGV48Zt6z6PONooByBi34gD1n8BUserW6-FL0oU-nC4lVBa2ThRZl2l2PwtvwK-CPRHMMKIWlBis63W3RPlo-BrIkcK04G37xb_oVHSkee6ZOCRBRTQzwgwXpG4iEEsg86pi3rA6axKZhllpfGDMuo6pdJCKwyCfkE4LB7l939LTIezijsIuhQEW3P0oeTZOCkkGG5tP2csm"
              alt="Editorial menswear for VELORA"
              fill
              className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

            <div className="relative z-10 text-white space-y-4 max-w-md">
              <span className="text-xs uppercase tracking-[0.25em] text-white/80 font-medium block">
                Atelier Menswear
              </span>
              <h3 className="font-serif text-3xl sm:text-4xl font-normal leading-tight">
                For Him — <br />
                <span className="italic font-light">Architectural Precision.</span>
              </h3>
              <p className="text-xs sm:text-sm text-white/75 font-light leading-relaxed">
                Deconstructed tailoring, relaxed Italian blazers, and luxury essentials cut for effortless modern poise.
              </p>
              <div className="pt-2">
                <Link
                  href="/categories/men"
                  className="group/btn inline-flex items-center gap-2 bg-white text-black hover:bg-[#FAF8F5] px-6 py-3 text-xs uppercase tracking-widest font-semibold rounded transition-colors shadow-md"
                >
                  <span>Explore For Him</span>
                  <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          </div>

          {/* For Her Card */}
          <div className="group relative overflow-hidden rounded bg-surface-container-low border border-surface-variant/40 flex flex-col justify-end min-h-[520px] sm:min-h-[580px] p-8 sm:p-12">
            <Image
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuAQuI_VBZfxX0A3ORdtWVtiGaLGne9IicoNNVXLEzLDbc5YmAhTbHtx7opMCTMPgE4nW_ck1JEct31uRSLNeqKdm8cb_XPWjkmiJxfHF4IHcLNeSxOru3ZmVxDYrrYbCjz95ZlmVwrLQ_nM7mXccqPSAMGAl8JkLbzuCsVMZr4tph5tY8th5-0GsMPZ6D5Ez8xu6crJTOkAYbbDWlsdaLuc7tLnlql8hW1VtECESppT"
              alt="Editorial womenswear for VELORA"
              fill
              className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

            <div className="relative z-10 text-white space-y-4 max-w-md">
              <span className="text-xs uppercase tracking-[0.25em] text-white/80 font-medium block">
                Atelier Womenswear
              </span>
              <h3 className="font-serif text-3xl sm:text-4xl font-normal leading-tight">
                For Her — <br />
                <span className="italic font-light">Grace in Motion.</span>
              </h3>
              <p className="text-xs sm:text-sm text-white/75 font-light leading-relaxed">
                Fluid mulberry silk blouses, double-faced wool coats, and evening wear that commands quiet attention.
              </p>
              <div className="pt-2">
                <Link
                  href="/categories/women"
                  className="group/btn inline-flex items-center gap-2 bg-white text-black hover:bg-[#FAF8F5] px-6 py-3 text-xs uppercase tracking-widest font-semibold rounded transition-colors shadow-md"
                >
                  <span>Explore For Her</span>
                  <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
