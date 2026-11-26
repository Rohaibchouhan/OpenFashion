import { AdminNotification } from '@/types';

/**
 * Standalone frontend mock notifications for VELORA Admin.
 */
export const INITIAL_NOTIFICATIONS: AdminNotification[] = [
  {
    id: 'notif-1',
    title: 'Low Stock Alert: Minimalist Italian Nappa Sneakers',
    message: 'Available stock (6 units) is at or below the reorder threshold (8 units).',
    timestamp: '18 mins ago',
    unread: true,
    type: 'inventory',
    link: '/admin/inventory',
  },
  {
    id: 'notif-2',
    title: 'New Order #ORD-2026-101',
    message: 'Sophia Laurent placed an order for Pleated Mulberry Silk Blouse ($288.52).',
    timestamp: '1 hour ago',
    unread: true,
    type: 'order',
    link: '/admin/orders',
  },
  {
    id: 'notif-3',
    title: 'Return Request #RET-301',
    message: 'Noah Patel requested a size exchange for Pure Cashmere Crewneck Sweater.',
    timestamp: '3 hours ago',
    unread: false,
    type: 'system',
    link: '/admin/returns',
  },
];
