import { ReturnRequest } from '@/types';

/**
 * Standalone frontend mock return requests for VELORA.
 */
export const INITIAL_RETURNS: ReturnRequest[] = [
  {
    id: 'RET-301',
    orderId: 'ORD-2026-104',
    customerName: 'Noah Patel',
    customerEmail: 'noah.patel@example.com',
    productName: 'Pure Cashmere Crewneck Sweater',
    product: {
      name: 'Pure Cashmere Crewneck Sweater',
      sku: 'VEL-MK-004-M',
      size: 'M',
      color: 'Oatmeal',
      originalPrice: 340,
      finalPrice: 340,
      image: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?q=80&w=400&auto=format&fit=crop',
    },
    reason: 'Size Exchange Requested (M to L)',
    status: 'Pending Review',
    requestDate: '2026-11-21',
    refundAmount: 340,
    returnInfo: {
      requestedAction: 'Exchange for Size L',
      returnMethod: 'Prepaid Courier Pickup',
      customerExplanation: 'Sleeves run slightly short on me; would love to exchange for a size L.',
    },
    timeline: [
      { id: 'tl-1', title: 'Return Requested', description: 'Customer submitted exchange request online.', date: 'Nov 21, 2026', completed: true },
    ],
    inspection: {
      status: 'Pending Review',
      productCondition: 'Unworn (Reported)',
      tagsAndPackaging: 'Original tags attached',
    },
    financial: {
      refundAmount: 340,
      method: 'Exchange / Store Credit',
      processingStatus: 'Awaiting Warehouse Inspection',
    },
  },
  {
    id: 'RET-302',
    orderId: 'ORD-2026-105',
    customerName: 'Chloe Moreau',
    customerEmail: 'chloe.moreau@example.com',
    productName: 'Structured Calfskin Tote Bag',
    product: {
      name: 'Structured Calfskin Tote Bag',
      sku: 'VEL-AC-005-OS',
      size: 'One Size',
      color: 'Espresso',
      originalPrice: 590,
      finalPrice: 590,
      image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?q=80&w=400&auto=format&fit=crop',
    },
    reason: 'Color Preference',
    status: 'Inspection Passed',
    requestDate: '2026-11-17',
    refundAmount: 590,
    returnInfo: {
      requestedAction: 'Full Refund',
      returnMethod: 'DHL Return Drop-off',
      customerExplanation: 'Decided to wait for the Black colorway restock.',
    },
    timeline: [
      { id: 'tl-2', title: 'Return Requested', description: 'Customer initiated return.', date: 'Nov 17, 2026', completed: true },
      { id: 'tl-3', title: 'Inspection Passed', description: 'Dust bag, box, and leather verified pristine.', date: 'Nov 19, 2026', completed: true },
    ],
    inspection: {
      status: 'Inspection Passed',
      inspectorName: 'Hannah Park',
      inspectionDate: '2026-11-19',
      productCondition: 'Mint / Unworn',
      tagsAndPackaging: 'Complete with dust bag',
    },
    financial: {
      refundAmount: 590,
      method: 'Original Payment Method',
      processingStatus: 'Ready for Refund Approval',
    },
  },
  {
    id: 'RET-303',
    orderId: 'ORD-2026-103',
    customerName: 'Maya Lin',
    customerEmail: 'maya.lin@example.com',
    productName: 'Minimalist Italian Nappa Sneakers',
    product: {
      name: 'Minimalist Italian Nappa Sneakers',
      sku: 'VEL-FW-003-41',
      size: '41',
      color: 'Off-White',
      originalPrice: 279,
      finalPrice: 279,
      image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?q=80&w=400&auto=format&fit=crop',
    },
    reason: 'Sizing Issue',
    status: 'Approved & Refunded',
    requestDate: '2026-11-12',
    refundAmount: 279,
    returnInfo: {
      requestedAction: 'Full Refund',
      returnMethod: 'FedEx Prepaid Label',
    },
    timeline: [
      { id: 'tl-4', title: 'Approved & Refunded', description: 'Full refund issued to PayPal.', date: 'Nov 15, 2026', completed: true },
    ],
    inspection: {
      status: 'Inspection Passed',
      productCondition: 'Mint / Unworn',
    },
    financial: {
      refundAmount: 279,
      method: 'PayPal',
      processingStatus: 'Completed — Full Refund Authorized & Settled',
    },
  },
];
