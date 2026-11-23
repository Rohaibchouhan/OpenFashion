/**
 * VELORA Admin Shipping Module
 * Initialized to empty. Backed dynamically by live MySQL REST API shipments.
 */
export const INITIAL_SHIPMENTS = [];

export const CARRIER_STATS = [
  { name: 'DHL Express Worldwide', activeDeliveries: 3, onTimeRate: '98.6%', avgHours: 36.4 },
  { name: 'FedEx Priority Air', activeDeliveries: 2, onTimeRate: '97.9%', avgHours: 42.1 },
  { name: 'UPS Worldwide Saver', activeDeliveries: 1, onTimeRate: '99.1%', avgHours: 28.0 },
];
