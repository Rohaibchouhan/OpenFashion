import { AdminShipment } from '@/types';

export interface CarrierStat {
  name: string;
  activeDeliveries: number;
  onTimeRate: string;
  avgHours: number;
}

export const CARRIER_STATS: CarrierStat[] = [
  { name: 'DHL Express Worldwide', activeDeliveries: 2, onTimeRate: '98.6%', avgHours: 36.4 },
  { name: 'FedEx Priority Air', activeDeliveries: 1, onTimeRate: '97.9%', avgHours: 42.1 },
  { name: 'UPS Worldwide Saver', activeDeliveries: 2, onTimeRate: '99.1%', avgHours: 28.0 },
];

/**
 * Standalone frontend mock shipments for VELORA (demo dataset).
 */
export const INITIAL_SHIPMENTS: AdminShipment[] = [
  {
    id: 'SHP-501',
    orderId: 'ORD-2026-101',
    customerName: 'Sophia Laurent',
    customerAddress: '415 Mercer St, Apt 4B, New York, NY 10013, US',
    carrier: 'UPS Worldwide Saver',
    service: 'Next-Day Air',
    trackingNumber: '1Z999AA10199283711',
    dispatchOrigin: 'New York Fulfillment Hub',
    destination: 'New York, NY, United States',
    shippedDate: '2026-11-22',
    estimatedDelivery: '2026-11-25',
    status: 'Packed',
    milestones: [
      { id: 'ms-1', status: 'Pending', location: 'New York Fulfillment Hub', timestamp: 'Nov 22, 2026 • 10:30 AM', note: 'Shipping label generated' },
      { id: 'ms-2', status: 'Packed', location: 'New York Fulfillment Hub', timestamp: 'Nov 22, 2026 • 02:15 PM', note: 'Garment boxed and awaiting UPS pickup' },
    ],
  },
  {
    id: 'SHP-502',
    orderId: 'ORD-2026-102',
    customerName: 'Liam Thorne',
    customerAddress: '28 Marylebone High St, London, W1U 4PL, UK',
    carrier: 'DHL Express Worldwide',
    service: 'Express International',
    trackingNumber: 'DHL-8841209312',
    dispatchOrigin: 'New York Fulfillment Hub',
    destination: 'London, United Kingdom',
    shippedDate: '2026-11-21',
    estimatedDelivery: '2026-11-24',
    status: 'In Transit',
    milestones: [
      { id: 'ms-3', status: 'Shipped', location: 'JFK International Gateway', timestamp: 'Nov 21, 2026 • 06:40 PM', note: 'Departed US export facility' },
      { id: 'ms-4', status: 'In Transit', location: 'London Heathrow Hub', timestamp: 'Nov 22, 2026 • 08:10 AM', note: 'Customs clearance completed' },
    ],
  },
  {
    id: 'SHP-503',
    orderId: 'ORD-2026-103',
    customerName: 'Maya Lin',
    customerAddress: '742 Valencia St, San Francisco, CA 94110, US',
    carrier: 'FedEx Priority Air',
    service: '2-Day Priority',
    trackingNumber: 'FDX-7729104855',
    dispatchOrigin: 'New York Fulfillment Hub',
    destination: 'San Francisco, CA, United States',
    shippedDate: '2026-11-19',
    estimatedDelivery: '2026-11-21',
    status: 'Out for Delivery',
    milestones: [
      { id: 'ms-5', status: 'Shipped', location: 'Newark FedEx Hub', timestamp: 'Nov 19, 2026 • 11:20 AM' },
      { id: 'ms-6', status: 'Out for Delivery', location: 'San Francisco Local Facility', timestamp: 'Nov 21, 2026 • 07:45 AM', note: 'On FedEx vehicle for delivery' },
    ],
  },
  {
    id: 'SHP-504',
    orderId: 'ORD-2026-104',
    customerName: 'Noah Patel',
    customerAddress: '900 N Michigan Ave, Chicago, IL 60611, US',
    carrier: 'UPS Worldwide Saver',
    service: '2-Day Air',
    trackingNumber: '1Z999AA10123456784',
    dispatchOrigin: 'New York Fulfillment Hub',
    destination: 'Chicago, IL, United States',
    shippedDate: '2026-11-14',
    estimatedDelivery: '2026-11-16',
    status: 'Delivered',
    milestones: [
      { id: 'ms-7', status: 'Shipped', location: 'New York Fulfillment Hub', timestamp: 'Nov 14, 2026 • 04:00 PM' },
      { id: 'ms-8', status: 'Delivered', location: 'Chicago, IL', timestamp: 'Nov 16, 2026 • 01:45 PM', note: 'Signed by recipient' },
    ],
  },
  {
    id: 'SHP-505',
    orderId: 'ORD-2026-105',
    customerName: 'Chloe Moreau',
    customerAddress: '14 Rue Saint-Honoré, Paris, 75001, FR',
    carrier: 'DHL Express Worldwide',
    service: 'Express International',
    trackingNumber: 'DHL-5521908411',
    dispatchOrigin: 'Milan Logistics Hub',
    destination: 'Paris, France',
    shippedDate: '2026-11-11',
    estimatedDelivery: '2026-11-13',
    status: 'Delivered',
    milestones: [
      { id: 'ms-9', status: 'Shipped', location: 'Milan Logistics Hub', timestamp: 'Nov 11, 2026 • 09:15 AM' },
      { id: 'ms-10', status: 'Delivered', location: 'Paris, France', timestamp: 'Nov 13, 2026 • 03:20 PM', note: 'Left with concierge' },
    ],
  },
];
