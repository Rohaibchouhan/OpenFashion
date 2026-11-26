import { AdminKPIMetrics } from '@/types';

/**
 * VELORA Admin Performance & KPI Constants (Frontend Mock Estimates)
 */
export const ADMIN_KPIS: Record<string, AdminKPIMetrics> = {
  '30d': {
    totalRevenue: '$1,982.46',
    netRevenue: '$1,790.00',
    revenueGrowth: '+14.2%',
    totalOrders: 5,
    ordersCount: 5,
    ordersGrowth: '+11.5%',
    aov: '$396.49',
    averageOrderValue: 396.49,
    profitMargin: '64.2%',
    totalCustomers: 5,
    vipCustomers: 2,
    conversionRate: '3.4%',
    chartData: [
      { date: 'Nov 01', revenue: 320, profit: 205, orders: 1 },
      { date: 'Nov 05', revenue: 480, profit: 308, orders: 1 },
      { date: 'Nov 10', revenue: 590, profit: 378, orders: 1 },
      { date: 'Nov 14', revenue: 370, profit: 237, orders: 1 },
      { date: 'Nov 18', revenue: 304, profit: 195, orders: 1 },
      { date: 'Nov 22', revenue: 289, profit: 185, orders: 1 },
    ],
  },
  quarter: {
    totalRevenue: '$18,420.00',
    netRevenue: '$16,940.00',
    revenueGrowth: '+18.4%',
    totalOrders: 46,
    ordersCount: 46,
    ordersGrowth: '+15.2%',
    aov: '$400.43',
    averageOrderValue: 400.43,
    profitMargin: '65.0%',
    totalCustomers: 38,
    vipCustomers: 9,
    conversionRate: '3.6%',
    chartData: [
      { date: 'Sep', revenue: 5400, profit: 3510, orders: 14 },
      { date: 'Oct', revenue: 6820, profit: 4433, orders: 17 },
      { date: 'Nov', revenue: 6200, profit: 4030, orders: 15 },
    ],
  },
  ytd: {
    totalRevenue: '$72,650.00',
    netRevenue: '$66,840.00',
    revenueGrowth: '+22.1%',
    totalOrders: 182,
    ordersCount: 182,
    ordersGrowth: '+19.8%',
    aov: '$399.18',
    averageOrderValue: 399.18,
    profitMargin: '64.8%',
    totalCustomers: 124,
    vipCustomers: 24,
    conversionRate: '3.5%',
    chartData: [
      { date: 'Q1', revenue: 15200, profit: 9880, orders: 38 },
      { date: 'Q2', revenue: 18900, profit: 12285, orders: 47 },
      { date: 'Q3', revenue: 20130, profit: 13084, orders: 51 },
      { date: 'Q4', revenue: 18420, profit: 11973, orders: 46 },
    ],
  },
};

export const CATEGORY_SALES = [
  { name: "Men's Tailoring & Knitwear", percentage: 38, amount: '$27,607', color: '#121212' },
  { name: "Women's Silk & Outerwear", percentage: 26, amount: '$18,889', color: '#635F59' },
  { name: 'Unisex Essentials', percentage: 18, amount: '$13,077', color: '#967540' },
  { name: 'Footwear', percentage: 11, amount: '$7,991', color: '#8A847C' },
  { name: 'Fashion Accessories', percentage: 7, amount: '$5,086', color: '#D8D3CC' },
];

export const REGIONAL_SALES = [
  { id: 'na', name: 'North America (US & Canada)', revenue: '$38,500', orders: 96, growth: '+21.4%' },
  { id: 'eu', name: 'Europe (UK, FR, IT, DE)', revenue: '$21,800', orders: 55, growth: '+18.2%' },
  { id: 'apac', name: 'Asia-Pacific (JP, HK, AU)', revenue: '$8,900', orders: 22, growth: '+25.0%' },
  { id: 'me_row', name: 'Middle East & Rest of World', revenue: '$3,450', orders: 9, growth: '+12.1%' },
];

export const PAYMENT_METHODS = [
  { name: 'Credit & Debit Cards (Visa/Mastercard/Amex)', percentage: 54, amount: '$39,231', count: 98 },
  { name: 'Apple Pay & Google Pay', percentage: 28, amount: '$20,342', count: 51 },
  { name: 'PayPal Express Checkout', percentage: 14, amount: '$10,171', count: 25 },
  { name: 'Klarna Pay Later', percentage: 4, amount: '$2,906', count: 8 },
];
