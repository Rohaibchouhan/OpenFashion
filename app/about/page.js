import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Sparkles, Shield, Leaf, HeartHandshake } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function AboutPage() {
  const values = [
    {
      icon: Sparkles,
      title: 'Architectural Sensibility',
      description:
        'Every silhouette is informed by geometric discipline and ergonomic ease, ensuring garments that flow with the body rather than constricting it.',
    },
    {
      icon: Shield,
      title: 'Artisanal Preservation',
      description:
        'We partner directly with fourth-generation family-owned workshops in Biella, Florence, and Northamptonshire to preserve vanishing craftsmanship traditions.',
    },
    {
      icon: Leaf,
      title: 'Conscious Sustainability',
      description:
        'From Grade-A Mongolian cashmere to organic Normandy flax, we choose 100% renewable, certified natural fibers packaged in biodegradable materials.',
    },
    {
      icon: HeartHandshake,
      title: 'Fashion for Everyone',
      description:
        'Democratizing couture-grade tailoring through direct-to-patron transparency, eliminating retail middlemen markups.',
    },
  ];

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Maison Story' }]} />

        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded bg-[#1c1b1b] text-white my-8 border border-surface-variant/40">
          <div className="relative min-h-[380px] sm:min-h-[460px] flex items-center p-8 sm:p-14 lg:p-20 z-10">
            <div className="max-w-2xl space-y-5">
              <span className="text-xs uppercase tracking-[0.25em] text-white/80 font-medium block">
                The VELORA Manifesto
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal leading-tight text-[#FAF8F5]">
                Tailoring as an <br />
                <span className="italic font-light">Art Form.</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/75 font-light leading-relaxed max-w-lg">
                Born between Milanese precision and contemporary global ease, VELORA creates modern heirlooms designed to be worn, lived in, and passed down.
              </p>
            </div>
          </div>
          <div className="absolute inset-0 z-0">
            <Image
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1400&auto=format&fit=crop"
              alt="VELORA Atelier"
              fill
              className="object-cover opacity-35"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent" />
          </div>
        </div>

        {/* Brand Narrative Section */}
        <section className="py-16 max-w-4xl mx-auto space-y-8 text-on-surface">
          <div className="text-center max-w-xl mx-auto space-y-3">
            <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block">
              Our Genesis
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal">
              Fashion for Everyone, Without Compromise
            </h2>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-secondary font-light leading-relaxed">
            <p>
              In an era dominated by hyper-fast trend cycles and disposable fabrics, VELORA was established as an architectural antidote. We began with a single coat: a structured double-breasted silhouette cut from Biella virgin wool with hand-stitched horn buttons and a full floating canvas interior.
            </p>
            <p>
              That foundational pursuit of sartorial permanence now defines our entire repertoire. We craft clothing, footwear, and leather goods for men and women who regard their daily wardrobe not merely as attire, but as deliberate personal architecture.
            </p>
          </div>
        </section>

        {/* Values Grid */}
        <section className="py-16 border-t border-surface-variant">
          <div className="text-center max-w-xl mx-auto mb-14">
            <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
              Core Principles
            </span>
            <h2 className="font-serif text-3xl text-on-surface font-normal">Our Atelier Pillars</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {values.map((v, i) => {
              const Icon = v.icon;
              return (
                <div key={i} className="bg-white p-8 rounded border border-surface-variant/40 space-y-4 shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-primary">
                    <Icon className="w-6 h-6 stroke-[1.5]" />
                  </div>
                  <h3 className="font-serif text-lg font-medium text-on-surface">{v.title}</h3>
                  <p className="text-xs text-secondary font-light leading-relaxed">{v.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Call to Explore */}
        <section className="py-16 my-8 text-center bg-surface-container-low rounded-lg border border-surface-variant/50 p-12">
          <h2 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mb-3">
            Experience the Atelier
          </h2>
          <p className="text-xs text-secondary max-w-md mx-auto mb-8 font-light">
            Browse our complete collection of bespoke menswear, womenswear, and handcrafted footwear.
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 bg-primary hover:bg-[#252525] text-white px-8 py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
          >
            <span>Explore The Collections</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
