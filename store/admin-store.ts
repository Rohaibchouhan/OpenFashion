'use client';

import { create } from 'zustand';
import { adminApi } from '@/lib/api/admin';
import {
  AdminKPIPeriod,
  AdminKPIMetrics,
  Order,
  Product,
  ProductCategory,
  AdminInventoryItem,
  Customer,
  Promotion,
  ReturnRequest,
  User,
  AdminSettings,
  AdminNotification,
  InventoryValuation,
} from '@/types';

export interface AdminStoreToast {
  id: string;
  message: string;
  type: string;
}

export interface AdminStore {
  // Core filters & period
  activePeriod: AdminKPIPeriod;
  activeStore: string;
  setActivePeriod: (period: AdminKPIPeriod) => void;
  setActiveStore: (store: string) => void;

  // Shell Layout UI State
  isSidebarCollapsed: boolean;
  toggleSidebarCollapse: () => void;
  isMobileSidebarOpen: boolean;
  setMobileSidebarOpen: (isOpen: boolean) => void;

  // Command Palette
  isCmdPaletteOpen: boolean;
  openCmdPalette: () => void;
  closeCmdPalette: () => void;

  // Modals & Drawers
  isOrderDrawerOpen: boolean;
  selectedOrderId: string | null;
  openOrderDrawer: (orderId: string) => void;
  closeOrderDrawer: () => void;

  selectedCustomerId: string | null;
  isCustomerModalOpen: boolean;
  openCustomerModal: (customerId: string) => void;
  closeCustomerModal: () => void;

  isProductModalOpen: boolean;
  editingProduct: Product | null;
  openProductModal: (prod?: Product | null) => void;
  closeProductModal: () => void;

  isNewOrderModalOpen: boolean;
  openNewOrderModal: () => void;
  closeNewOrderModal: () => void;

  isNewDiscountModalOpen: boolean;
  openNewDiscountModal: () => void;
  closeNewDiscountModal: () => void;

  // User Management Modal
  isUserModalOpen: boolean;
  editingUser: User | null;
  openUserModal: (user?: User | null) => void;
  closeUserModal: () => void;

  // Deprecated modal state stubs
  isNewTransferModalOpen: boolean;
  openNewTransferModal: () => void;
  closeNewTransferModal: () => void;
  isNewAppointmentModalOpen: boolean;
  openNewAppointmentModal: () => void;
  closeNewAppointmentModal: () => void;

  // Toasts
  toasts: AdminStoreToast[];
  triggerToast: (message: string, type?: string) => void;
  removeToast: (id: string) => void;

  // Core Data States
  isLoading: boolean;
  isLoaded: boolean;
  kpis: Record<string, AdminKPIMetrics>;
  orders: Order[];
  products: Product[];
  categories: ProductCategory[];
  inventory: AdminInventoryItem[];
  inventoryValuation: InventoryValuation;
  customers: Customer[];
  discounts: Promotion[];
  returns: ReturnRequest[];
  shipments: any[];
  notifications: AdminNotification[];
  reviews: any[];
  campaigns: any[];
  settings: AdminSettings;
  users: User[];

  fetchDashboardData: () => Promise<void>;

  // Legacy stubs
  fabricBolts: any[];
  stockTransfers: any[];
  suppliers: any[];
  purchaseOrders: any[];
  staff: any[];
  stores: any[];

  // Actions
  updateOrderStatus: (orderId: string, newStatus: string) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  addNewOrder: (newOrder: Order) => void;

  saveProduct: (productData: Partial<Product> & { title?: string }) => void;
  toggleProductStatus: (productId: string) => void;
  deleteProduct: (productId: string) => void;

  adjustProductStock: (productId: string, variantSize?: string, deltaQty?: number, reason?: string) => void;
  adjustBoltQuantity: (boltId: string, deltaMeters: number, reason?: string) => void;
  addNewTransfer: (transfer?: unknown) => void;

  toggleDiscountStatus: (discountId: string) => void;
  addNewDiscount: (discount: Promotion) => void;

  updateReturnStatus: (returnId: string, newStatus: string, actionNote?: string) => void;
  updateCustomerNotes: (customerId: string, notes: string) => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  updateSettings: (newSettings: Partial<AdminSettings>) => void;

  addUser: (userData: any) => void;
  updateUser: (userId: string, updatedData: any) => void;
  toggleUserStatus: (userId: string) => void;
  deleteUser: (userId: string) => void;
}

export const useAdminStore = create<AdminStore>((set, get) => ({
  // Core filters & period
  activePeriod: '30d',
  activeStore: 'global',
  setActivePeriod: (period) => {
    set({ activePeriod: period });
    get().triggerToast(
      `Analytics updated for period: ${
        period === '30d' ? 'Last 30 Days' : period === 'quarter' ? 'This Quarter' : 'Year to Date'
      }`
    );
  },
  setActiveStore: (store) => {
    set({ activeStore: store });
  },

  // Shell Layout UI State
  isSidebarCollapsed: false,
  toggleSidebarCollapse: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  isMobileSidebarOpen: false,
  setMobileSidebarOpen: (isOpen) => set({ isMobileSidebarOpen: isOpen }),

  // Command Palette
  isCmdPaletteOpen: false,
  openCmdPalette: () => set({ isCmdPaletteOpen: true }),
  closeCmdPalette: () => set({ isCmdPaletteOpen: false }),

  // Modals & Drawers
  isOrderDrawerOpen: false,
  selectedOrderId: null,
  openOrderDrawer: (orderId) => set({ isOrderDrawerOpen: true, selectedOrderId: orderId }),
  closeOrderDrawer: () => set({ isOrderDrawerOpen: false, selectedOrderId: null }),

  selectedCustomerId: null,
  isCustomerModalOpen: false,
  openCustomerModal: (customerId) => set({ isCustomerModalOpen: true, selectedCustomerId: customerId }),
  closeCustomerModal: () => set({ isCustomerModalOpen: false, selectedCustomerId: null }),

  isProductModalOpen: false,
  editingProduct: null,
  openProductModal: (prod = null) => set({ isProductModalOpen: true, editingProduct: prod }),
  closeProductModal: () => set({ isProductModalOpen: false, editingProduct: null }),

  isNewOrderModalOpen: false,
  openNewOrderModal: () => set({ isNewOrderModalOpen: true }),
  closeNewOrderModal: () => set({ isNewOrderModalOpen: false }),

  isNewDiscountModalOpen: false,
  openNewDiscountModal: () => set({ isNewDiscountModalOpen: true }),
  closeNewDiscountModal: () => set({ isNewDiscountModalOpen: false }),

  // User Management Modal
  isUserModalOpen: false,
  editingUser: null,
  openUserModal: (user = null) => set({ isUserModalOpen: true, editingUser: user }),
  closeUserModal: () => set({ isUserModalOpen: false, editingUser: null }),

  // Deprecated modal state retained as no-op stubs for safety
  isNewTransferModalOpen: false,
  openNewTransferModal: () => {},
  closeNewTransferModal: () => {},
  isNewAppointmentModalOpen: false,
  openNewAppointmentModal: () => {},
  closeNewAppointmentModal: () => {},

  // Toasts
  toasts: [],
  triggerToast: (message, type = 'info') => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    const newToast: AdminStoreToast = { id, message, type };
    set((state) => ({ toasts: [...state.toasts, newToast] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3500);
  },
  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  // E-COMMERCE CORE DATA STATES
  isLoading: false,
  isLoaded: false,
  kpis: {
    '30d': { totalRevenue: 10871.3, ordersCount: 9, newClients: 2, averageOrderValue: 1207.92, returnRate: '1.2%' },
    quarter: { totalRevenue: 28450.0, ordersCount: 24, newClients: 12, averageOrderValue: 1185.4, returnRate: '1.1%' },
    ytd: { totalRevenue: 84200.0, ordersCount: 72, newClients: 45, averageOrderValue: 1169.44, returnRate: '1.0%' },
  },
  orders: [],
  products: [],
  categories: [],
  inventory: [],
  inventoryValuation: { totalValue: 94720.0, totalUnits: 153, lowStockCount: 4, outOfStockCount: 0 },
  customers: [],
  discounts: [],
  returns: [],
  shipments: [],
  notifications: [],
  reviews: [],
  campaigns: [],
  settings: {
    general: {
      storeName: 'VELORA Atelier',
      legalEntity: 'VELORA Luxury Fashion Ltd.',
      contactEmail: 'concierge@velorafashion.com',
      supportPhone: '+1 (800) 555-VELORA',
      primaryCurrency: 'USD ($)',
      timeZone: 'UTC-5 (Eastern Time)',
    },
    tax: {
      standardTaxRate: 8.875,
      euVatRate: 20.0,
      ukVatRate: 20.0,
      chargeTaxOnShipping: true,
    },
    logistics: {
      freeShippingThreshold: 500,
      expressShippingRate: 25.0,
      internationalShippingRate: 45.0,
      defaultPackaging: 'Signature VELORA Monogrammed Box & Archival Garment Bag',
    },
    notifications: {
      emailOnNewOrder: true,
      emailOnLowStock: true,
      emailOnReturnRequest: true,
      dailyDigest: false,
    },
  },
  users: [],

  // Live Data Fetching
  fetchDashboardData: async () => {
    set({ isLoading: true });
    try {
      const [
        overviewRes,
        ordersRes,
        productsRes,
        inventoryRes,
        returnsRes,
        usersRes,
        promosRes,
        customersRes,
        categoriesRes,
      ] = await Promise.allSettled([
        adminApi.getOverview(),
        adminApi.getOrders(),
        adminApi.getProducts(),
        adminApi.getInventory(),
        adminApi.getReturns(),
        adminApi.getUsers(),
        adminApi.getPromotions(),
        adminApi.getCustomers(),
        adminApi.getCategories(),
      ]);

      set((state) => ({
        isLoading: false,
        isLoaded: true,
        kpis:
          overviewRes.status === 'fulfilled' && overviewRes.value?.kpis
            ? {
                ...state.kpis,
                '30d': {
                  totalRevenue: overviewRes.value.kpis.totalRevenue,
                  ordersCount: overviewRes.value.kpis.totalOrders,
                  newClients: overviewRes.value.kpis.totalClients,
                  averageOrderValue:
                    overviewRes.value.kpis.totalOrders > 0
                      ? +(overviewRes.value.kpis.totalRevenue / overviewRes.value.kpis.totalOrders).toFixed(2)
                      : 0,
                  returnRate: '1.1%',
                },
              }
            : state.kpis,
        orders: ordersRes.status === 'fulfilled' && ordersRes.value?.data ? ordersRes.value.data : state.orders,
        products: productsRes.status === 'fulfilled' && productsRes.value?.data ? productsRes.value.data : state.products,
        inventory:
          inventoryRes.status === 'fulfilled' && inventoryRes.value?.data ? inventoryRes.value.data : state.inventory,
        returns: returnsRes.status === 'fulfilled' && returnsRes.value?.data ? returnsRes.value.data : state.returns,
        users: usersRes.status === 'fulfilled' && usersRes.value?.users ? usersRes.value.users : state.users,
        discounts: promosRes.status === 'fulfilled' && promosRes.value?.data ? promosRes.value.data : state.discounts,
        customers:
          customersRes.status === 'fulfilled' && customersRes.value?.customers
            ? customersRes.value.customers
            : state.customers,
        categories:
          categoriesRes.status === 'fulfilled' && categoriesRes.value?.data ? categoriesRes.value.data : state.categories,
      }));
    } catch (err) {
      set({ isLoading: false });
      console.warn('Admin API fetch failed:', err);
    }
  },

  // Fallbacks for legacy references
  fabricBolts: [],
  stockTransfers: [],
  suppliers: [],
  purchaseOrders: [],
  staff: [],
  stores: [],

  // ORDER ACTIONS
  updateOrderStatus: (orderId, newStatus) => {
    set((state) => ({
      orders: state.orders.map((o) => {
        if (o.id === orderId) {
          const updatedTimeline = [
            ...o.timeline,
            { timestamp: 'Just now', event: `Order status changed to: ${newStatus}` },
          ];
          return { ...o, status: newStatus, timeline: updatedTimeline };
        }
        return o;
      }),
    }));
    get().triggerToast(`Order #${orderId} status updated to: ${newStatus}`);
  },

  cancelOrder: (orderId, reason = 'Customer request') => {
    set((state) => ({
      orders: state.orders.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            status: 'Cancelled',
            paymentStatus: 'Refunded - Original Method',
            timeline: [...o.timeline, { timestamp: 'Just now', event: `Cancelled: ${reason}` }],
          };
        }
        return o;
      }),
    }));
    get().triggerToast(`Order #${orderId} has been cancelled and refund initiated.`);
  },

  addNewOrder: (newOrder) => {
    set((state) => ({
      orders: [newOrder, ...state.orders],
    }));
    get().triggerToast(`New Order #${newOrder.id} successfully created!`);
  },

  // PRODUCT ACTIONS
  saveProduct: (productData) => {
    const { products, editingProduct } = get();
    if (editingProduct) {
      set({
        products: products.map((p) => (p.id === editingProduct.id ? ({ ...p, ...productData } as Product) : p)),
        isProductModalOpen: false,
        editingProduct: null,
      });
      get().triggerToast(`Product "${productData.title || productData.name}" updated successfully.`);
    } else {
      const newProduct: Product = {
        id: `prod-${Date.now()}`,
        name: productData.name || productData.title || '',
        slug: (productData.name || productData.title || '').toLowerCase().replace(/\s+/g, '-'),
        price: productData.price || 0,
        category: productData.category || 'all',
        images: productData.images || [],
        rating: 5.0,
        reviewsCount: 0,
        salesCount: 0,
        ...(productData as any),
      };
      set({
        products: [newProduct, ...products],
        isProductModalOpen: false,
        editingProduct: null,
      });
      get().triggerToast(`New product "${productData.title || productData.name}" added to catalog.`);
    }
  },

  toggleProductStatus: (productId) => {
    set((state) => ({
      products: state.products.map((p) => {
        if (p.id === productId) {
          const nextStatus = p.status === 'Active' ? 'Draft' : 'Active';
          return { ...p, status: nextStatus };
        }
        return p;
      }),
    }));
    get().triggerToast('Product status updated.');
  },

  deleteProduct: (productId) => {
    set((state) => ({
      products: state.products.filter((p) => p.id !== productId),
    }));
    get().triggerToast('Product removed from catalog.');
  },

  // INVENTORY ACTIONS
  adjustProductStock: (productId, variantSize, deltaQty = 0, reason = 'Manual Stock Adjustment') => {
    set((state) => ({
      inventory: state.inventory.map((item) => {
        if (item.id === productId || item.sku === productId) {
          const updatedVariants = item.variants.map((v) => {
            if (v.size === variantSize || !variantSize) {
              const newStock = Math.max(0, v.stock + deltaQty);
              const newAvail = Math.max(0, v.available + deltaQty);
              return { ...v, stock: newStock, available: newAvail };
            }
            return v;
          });

          const newTotalStock = updatedVariants.reduce((sum, v) => sum + v.stock, 0);
          const newAvailStock = updatedVariants.reduce((sum, v) => sum + v.available, 0);
          const newStatus =
            newAvailStock === 0 ? 'Out of Stock' : newAvailStock <= item.reorderPoint ? 'Low Stock Alert' : 'In Stock';

          return {
            ...item,
            variants: updatedVariants,
            totalStock: newTotalStock,
            availableStock: newAvailStock,
            status: newStatus,
            totalValuation: +(newTotalStock * item.unitPrice).toFixed(2),
          };
        }
        return item;
      }),
    }));
    get().triggerToast(
      `Adjusted inventory for ${variantSize ? `size ${variantSize}` : 'item'} by ${deltaQty > 0 ? '+' : ''}${deltaQty} (${reason}).`
    );
  },

  // Legacy action stub
  adjustBoltQuantity: (_boltId, _deltaMeters, reason) => {
    get().triggerToast(`Stock adjusted (${reason || 'Updated'}).`);
  },

  addNewTransfer: () => {},

  // DISCOUNT ACTIONS
  toggleDiscountStatus: (discountId) => {
    set((state) => ({
      discounts: state.discounts.map((d) => {
        if (d.id === discountId) {
          const nextStatus = d.status === 'Active' ? 'Inactive' : 'Active';
          return { ...d, status: nextStatus };
        }
        return d;
      }),
    }));
    get().triggerToast('Promotion status updated.');
  },

  addNewDiscount: (discount) => {
    set((state) => ({
      discounts: [discount, ...state.discounts],
    }));
    get().triggerToast(`Discount code ${discount.code} created.`);
  },

  // RETURN ACTIONS
  updateReturnStatus: (returnId, newStatus, actionNote = '') => {
    const timestamp = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    set((state) => ({
      returns: state.returns.map((r) => {
        if (r.id === returnId) {
          const newEvent = {
            id: `tl-${Date.now()}`,
            title: `Status: ${newStatus}`,
            description: actionNote || `Return progressed to ${newStatus}.`,
            date: timestamp,
            completed: true,
          };

          const updatedTimeline = [...(r.timeline || []), newEvent];
          let updatedInspection = { status: 'Pending Review', ...(r.inspection || {}) };
          let updatedFinancial = { ...(r.financial || {}) };

          if (newStatus === 'Inspection Passed') {
            updatedInspection.status = 'Inspection Passed';
          } else if (newStatus === 'Rejected' || newStatus === 'Inspection Failed') {
            updatedInspection.status = 'Inspection Failed';
          }

          if (newStatus === 'Approved & Refunded') {
            updatedFinancial.processingStatus = 'Completed — Full Refund Authorized & Settled';
          } else if (newStatus === 'Store Credit Issued') {
            updatedFinancial.processingStatus = 'Completed — Store Credit Issued to Customer Account';
          } else if (newStatus === 'Exchange Authorized') {
            updatedFinancial.processingStatus = 'Completed — Replacement Item Shipped';
          }

          return {
            ...r,
            status: newStatus,
            timeline: updatedTimeline,
            inspection: updatedInspection,
            financial: updatedFinancial,
          };
        }
        return r;
      }),
    }));
    get().triggerToast(`Return #${returnId} successfully updated to: ${newStatus}`);
  },

  // CUSTOMER ACTIONS
  updateCustomerNotes: (customerId, notes) => {
    set((state) => ({
      customers: state.customers.map((c) => (c.id === customerId ? { ...c, notes } : c)),
    }));
    get().triggerToast('Customer notes updated.');
  },

  // NOTIFICATION ACTIONS
  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, unread: false })),
    }));
    get().triggerToast('All notifications marked as read.');
  },

  // SETTINGS ACTION
  updateSettings: (newSettings) => {
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    }));
    get().triggerToast('Store Settings Saved.');
  },

  // USER MANAGEMENT ACTIONS
  addUser: (userData) => {
    const id = `USR-${String(get().users.length + 1).padStart(3, '0')}`;
    const initials = userData.name
      .split(' ')
      .map((n: string) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const dateAdded = new Date().toISOString().split('T')[0];
    const newUser: User = {
      id,
      initials: initials || 'US',
      dateAdded,
      lastActive: 'Just invited',
      status: userData.status || 'Active',
      avatar: userData.avatar || null,
      activityHistory: [
        {
          id: `act-${Date.now()}`,
          event: `Account created with role: ${userData.role}`,
          timestamp: 'Just now',
          category: 'User Management',
        },
      ],
      ...userData,
    };

    set((state) => ({
      users: [newUser, ...state.users],
      isUserModalOpen: false,
      editingUser: null,
    }));
    get().triggerToast(`User "${newUser.name}" (${newUser.role}) successfully created.`);
  },

  updateUser: (userId, updatedData) => {
    set((state) => ({
      users: state.users.map((u) => {
        if (u.id === userId) {
          const updatedHistory = [
            {
              id: `act-${Date.now()}`,
              event: `Account updated (Role: ${updatedData.role || u.role}, Status: ${updatedData.status || u.status})`,
              timestamp: 'Just now',
              category: 'User Management',
            },
            ...(u.activityHistory || []),
          ];
          return {
            ...u,
            ...updatedData,
            activityHistory: updatedHistory,
          };
        }
        return u;
      }),
      isUserModalOpen: false,
      editingUser: null,
    }));
    get().triggerToast(`User details for #${userId} updated successfully.`);
  },

  toggleUserStatus: (userId) => {
    set((state) => ({
      users: state.users.map((u) => {
        if (u.id === userId) {
          const newStatus = u.status === 'Active' ? 'Inactive' : 'Active';
          const updatedHistory = [
            {
              id: `act-${Date.now()}`,
              event: `Account status changed to: ${newStatus}`,
              timestamp: 'Just now',
              category: 'Security',
            },
            ...(u.activityHistory || []),
          ];
          return { ...u, status: newStatus, activityHistory: updatedHistory };
        }
        return u;
      }),
    }));
    const user = get().users.find((u) => u.id === userId);
    get().triggerToast(`User "${user?.name}" status updated to ${user?.status}.`);
  },

  deleteUser: (userId) => {
    const userToDelete = get().users.find((u) => u.id === userId);
    set((state) => ({
      users: state.users.filter((u) => u.id !== userId),
    }));
    get().triggerToast(`User "${userToDelete?.name || userId}" has been removed from the platform.`);
  },
}));
