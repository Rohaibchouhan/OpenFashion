import HeroCarousel from '@/components/home/HeroCarousel';
import CollectionsSection from '@/components/home/CollectionsSection';
import ProductShowcase from '@/components/home/ProductShowcase';
import SeasonalPromoSection from '@/components/home/SeasonalPromoSection';
import GenderCampaignsSection from '@/components/home/GenderCampaignsSection';
import WhyChooseVelora from '@/components/home/WhyChooseVelora';
import TestimonialsSection from '@/components/home/TestimonialsSection';
import NewsletterSection from '@/components/home/NewsletterSection';

export default function HomePage() {
  return (
    <div className="w-full flex flex-col">
      {/* 1. Interactive Hero Slider */}
      <HeroCarousel />

      {/* 2. Shop By Collection */}
      <CollectionsSection />

      {/* 3. Featured & Latest Products Showcase */}
      <ProductShowcase />

      {/* 4. Seasonal Promotional Section */}
      <SeasonalPromoSection />

      {/* 5. Gender-Based Editorial Campaigns (50/50 Split) */}
      <GenderCampaignsSection />

      {/* 6. Why Choose VELORA Service Benefits */}
      <WhyChooseVelora />

      {/* 7. Client Testimonials */}
      <TestimonialsSection />

      {/* 8. Newsletter Subscription Banner */}
      <NewsletterSection />
    </div>
  );
}
