'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

export interface HeroSlide {
  id: number;
  badge: string;
  titleLine1: string;
  titleLine2: string;
  subtitle: string;
  image: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string } | null;
}

const SLIDES: HeroSlide[] = [
  {
    id: 1,
    badge: 'New Season 2026',
    titleLine1: 'Elevate Your',
    titleLine2: 'Style.',
    subtitle:
      'Discover timeless fashion designed for every moment. Meticulous architectural tailoring rendered in breathable flax, pure cashmere, and sculptural wools.',
    image:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=90&w=2560&auto=format&fit=crop',
    primaryCta: { label: 'Shop Women', href: '/categories/women' },
    secondaryCta: { label: 'Shop Men', href: '/categories/men' },
  },
  {
    id: 2,
    badge: "The Men's Edit",
    titleLine1: 'Redefine Your',
    titleLine2: 'Everyday.',
    subtitle:
      'Discover modern essentials and timeless menswear. Architectural suiting, Italian linen overshirts, and understated luxury craftsmanship.',
    image:
      'https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?q=90&w=2560&auto=format&fit=crop',
    primaryCta: { label: "Explore Men's Collection", href: '/categories/men' },
    secondaryCta: null,
  },
  {
    id: 3,
    badge: "The Women's Edit",
    titleLine1: 'Elegance in',
    titleLine2: 'Every Detail.',
    subtitle:
      'Discover pieces that express your individuality. Sculptural silk slips, double-faced cashmere coats, and fluid tailoring crafted for timeless grace.',
    image:
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?q=90&w=2560&auto=format&fit=crop',
    primaryCta: { label: "Explore Women's Collection", href: '/categories/women' },
    secondaryCta: null,
  },
];

export default function HeroCarousel() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  // Auto-advance slide every 5 seconds (paused on hover)
  useEffect(() => {
    if (isHovered) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isHovered]);

  const handlePrev = () => {
    setCurrentSlide((prev) => (prev === 0 ? SLIDES.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentSlide((prev) => (prev + 1) % SLIDES.length);
  };

  // Touch Swipe Handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current - touchEndX.current > 60) {
      handleNext();
    }
    if (touchStartX.current - touchEndX.current < -60) {
      handlePrev();
    }
  };

  return (
    <section
      aria-label="Editorial Hero Showcase"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[620px] sm:h-[680px] lg:h-[740px] bg-surface-container-high overflow-hidden select-none"
    >
      {/* Slides */}
      {SLIDES.map((slide, index) => {
        const isActive = index === currentSlide;
        return (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? 'opacity-100 z-10 pointer-events-auto' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {/* Background Image */}
            <div className="absolute inset-0 overflow-hidden">
              <Image
                src={slide.image}
                alt={slide.titleLine1 + ' ' + slide.titleLine2}
                fill
                priority={index <= 1}
                quality={90}
                className={`object-cover object-center transition-transform duration-[1400ms] ease-out ${
                  isActive ? 'scale-100' : 'scale-105'
                }`}
                sizes="100vw"
              />
            </div>

            {/* Subtle Editorial Gradients for Legibility */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10 pointer-events-none" />

            {/* Slide Content */}
            <div className="relative h-full w-full px-5 md:px-10 lg:px-16 flex items-center">
              <div className="max-w-xl text-[#FAF8F5] space-y-6">
                {/* Badge */}
                <div
                  className={`flex items-center space-x-3 transition-all duration-700 delay-100 transform ${
                    isActive ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
                  }`}
                >
                  <span className="w-8 h-px bg-[#FAF8F5]" />
                  <span className="text-xs uppercase tracking-[0.25em] text-[#FAF8F5]/90 font-medium">
                    {slide.badge}
                  </span>
                </div>

                {/* Heading */}
                <h1
                  className={`font-serif text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.08] drop-shadow-sm transition-all duration-700 delay-200 transform ${
                    isActive ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                  }`}
                >
                  {slide.titleLine1} <br />
                  <span className="italic font-normal">{slide.titleLine2}</span>
                </h1>

                {/* Subtitle */}
                <p
                  className={`text-sm sm:text-base text-[#FAF8F5]/85 font-light leading-relaxed max-w-md transition-all duration-700 delay-300 transform ${
                    isActive ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                  }`}
                >
                  {slide.subtitle}
                </p>

                {/* Calls to Action */}
                <div
                  className={`pt-2 flex flex-wrap items-center gap-4 transition-all duration-700 delay-400 transform ${
                    isActive ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
                  }`}
                >
                  <Link
                    href={slide.primaryCta.href}
                    className="group inline-flex items-center space-x-3 bg-white text-black hover:bg-[#FAF8F5] px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] rounded transition-all duration-200 shadow-md"
                  >
                    <span>{slide.primaryCta.label}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>

                  {slide.secondaryCta && (
                    <Link
                      href={slide.secondaryCta.href}
                      className="inline-flex items-center px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#FAF8F5] border border-white/50 hover:border-white hover:bg-white/10 rounded backdrop-blur-xs transition-colors duration-200"
                    >
                      {slide.secondaryCta.label}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Prev / Next Controls */}
      <div className="absolute bottom-10 right-5 md:right-10 lg:right-16 z-20 flex items-center space-x-3">
        <button
          onClick={handlePrev}
          aria-label="Previous slide"
          className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md flex items-center justify-center transition-colors border border-white/15 focus:outline-none"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={handleNext}
          aria-label="Next slide"
          className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md flex items-center justify-center transition-colors border border-white/15 focus:outline-none"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Pagination Indicators */}
      <div className="absolute bottom-10 left-5 md:left-10 lg:left-16 z-20 flex items-center space-x-2.5">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentSlide(i)}
            aria-label={`Go to slide ${i + 1}`}
            className={`h-1.5 transition-all duration-300 rounded-full ${
              currentSlide === i ? 'w-8 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
