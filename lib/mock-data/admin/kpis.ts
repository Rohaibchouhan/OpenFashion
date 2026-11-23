/**
 * VELORA Admin Performance & KPI Constants
 * Core metrics are computed dynamically from live MySQL REST API (/api/admin/overview).
 */
export const ADMIN_KPIS: Record<string, any> = {};

export const CATEGORY_SALES = [
  { name: 'Architectural Tailoring & Suiting', percentage: 38, amount: '$162,900', color: '#121212' },
  { name: 'Pure Cashmere & Knitwear', percentage: 26, amount: '$111,500', color: '#635F59' },
  { name: 'Mulberry Silks & Eveningwear', percentage: 18, amount: '$77,200', color: '#967540' },
  { name: 'Artisanal Footwear', percentage: 11, amount: '$47,150', color: '#8A847C' },
  { name: 'Fine Leather Goods & Bags', percentage: 7, amount: '$30,200', color: '#D8D3CC' },
];

export const REGIONAL_SALES = [
  { id: 'na', name: 'North America (US & Canada)', revenue: '$178,200', orders: 512, growth: '+21.4%' },
  { id: 'eu', name: 'Europe (UK, FR, IT, DE)', revenue: '$146,800', orders: 425, growth: '+18.2%' },
  { id: 'apac', name: 'Asia-Pacific (JP, HK, AU)', revenue: '$74,450', orders: 215, growth: '+25.0%' },
  { id: 'me_row', name: 'Middle East & Rest of World', revenue: '$29,500', orders: 96, growth: '+12.1%' },
];

export const STORE_PERFORMANCE = REGIONAL_SALES;

export const PAYMENT_METHODS = [
  { name: 'Credit & Debit Cards (Visa/Mastercard/Amex)', percentage: 54, amount: '$231,630', count: 674 },
  { name: 'Apple Pay & Google Pay', percentage: 28, amount: '$120,100', count: 350 },
  { name: 'PayPal Express Checkout', percentage: 14, amount: '$60,050', count: 175 },
  { name: 'Klarna Pay Later', percentage: 4, amount: '$17,170', count: 49 },
];

export const TOP_SELLING_PRODUCTS: any[] = [];
