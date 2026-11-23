import './globals.css';
import StoreLayoutWrapper from '@/components/layout/StoreLayoutWrapper';

export const metadata = {
  title: 'VELORA — Fashion for Everyone | Modern Luxury E-Commerce & Atelier Operations',
  description:
    'Experience VELORA: Architectural tailoring, pure cashmere knitwear, Grade 6A mulberry silks, and handcrafted Italian footwear designed for effortless elegance.',
  keywords: 'fashion, luxury, menswear, womenswear, footwear, cashmere, silk, bespoke tailoring, atelier',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-background text-on-background antialiased flex flex-col min-h-screen">
        <StoreLayoutWrapper>{children}</StoreLayoutWrapper>
      </body>
    </html>
  );
}
