'use client';

import { create } from 'zustand';
import { adminApi } from '@/lib/api/admin';
import { adminAuthApi } from '@/lib/api/auth';
import { shippingApi } from '@/lib/api/shipping';
import { serviceApi, CustomerExchangeRecord, SupportTicketRecord } from '@/lib/api/service';
import {
  AdminKPIPeriod,
  AdminKPIMetrics,
  Order,
  Product,
  ProductCategory,
  AdminInventoryItem,
  BackendInventoryRecord,
  InventoryMovementRecord,
  InventoryAlertRecord,
  Customer,
  Promotion,
  ReturnRequest,
  User,
  UserRoleDefinition,
  RolePermissionMap,
  AdminSettings,
  AdminNotification,
  InventoryValuation,
  AdminReview,
  AdminReviewStatus,
  AdminShipment,
  AdminShipmentStatus,
  ShippingMethod,
} from '@/types';
import { STORE_CONFIG } from '@/lib/config/store-config';
import { INITIAL_PRODUCTS } from '@/lib/mock-data/admin/products';
import { INITIAL_CATEGORIES } from '@/lib/mock-data/admin/categories';
import { INITIAL_INVENTORY, INVENTORY_VALUATION, computeInventoryValuation } from '@/lib/mock-data/admin/inventory';
import { INITIAL_ORDERS } from '@/lib/mock-data/admin/orders';
import { INITIAL_RETURNS } from '@/lib/mock-data/admin/returns';
import { INITIAL_CUSTOMERS } from '@/lib/mock-data/admin/customers';
import { INITIAL_DISCOUNTS } from '@/lib/mock-data/admin/discounts';
import { INITIAL_NOTIFICATIONS } from '@/lib/mock-data/admin/notifications';
import { ADMIN_KPIS } from '@/lib/mock-data/admin/kpis';
import { MOCK_ADMIN_REVIEWS } from '@/lib/mock-data/admin/reviews';
import { MOCK_ADMIN_USERS, USER_ROLES } from '@/lib/mock-data/admin/users';

function groupBackendInventoryRecords(records: BackendInventoryRecord[]): AdminInventoryItem[] {
  const byProduct = new Map<string, BackendInventoryRecord[]>();

  records.forEach((rec) => {
    const key = rec.productId || `var-${rec.variantId}`;
    const list = byProduct.get(key) || [];
    list.push(rec);
    byProduct.set(key, list);
  });

  const items: AdminInventoryItem[] = [];

  byProduct.forEach((group, productId) => {
    const first = group[0];
    const variants = group.map((r) => ({
      id: r.id,
      inventoryId: r.id,
      variantId: r.variantId,
      sku: r.sku,
      size: r.size || 'One Size',
      color: r.color || undefined,
      colorHex: r.colorHex || undefined,
      stock: r.onHandStock,
      onHandStock: r.onHandStock,
      reserved: r.reservedStock,
      damaged: r.damagedStock,
      incoming: r.incomingStock,
      available: r.availableStock,
      lowStockThreshold: r.lowStockThreshold,
      criticalStockThreshold: r.criticalStockThreshold,
      reorderPoint: r.reorderPoint,
      warehouseLocation: r.warehouseLocation || undefined,
      stockStatus: r.stockStatus,
      status: r.status,
      unitPrice: r.unitPrice,
    }));

    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const reservedStock = variants.reduce((sum, v) => sum + (v.reserved ?? 0), 0);
    const damagedStock = variants.reduce((sum, v) => sum + (v.damaged ?? 0), 0);
    const incomingStock = variants.reduce((sum, v) => sum + (v.incoming ?? 0), 0);
    const availableStock = variants.reduce((sum, v) => sum + v.available, 0);
    const lowStockThreshold = Math.min(...variants.map((v) => v.lowStockThreshold ?? 5));
    const criticalStockThreshold = Math.min(...variants.map((v) => v.criticalStockThreshold ?? 2));
    const reorderPoint = Math.max(...variants.map((v) => v.reorderPoint ?? 10));
    const totalValuation = +group.reduce((sum, r) => sum + (r.valuation || 0), 0).toFixed(2);

    let status = 'In Stock';
    let stockStatus = 'in_stock';
    if (variants.some((v) => v.stockStatus === 'out_of_stock') || availableStock <= 0) {
      status = availableStock <= 0 ? 'Out of Stock' : 'Low Stock Alert';
      stockStatus = availableStock <= 0 ? 'out_of_stock' : 'low_stock';
    } else if (variants.some((v) => v.stockStatus === 'critical_stock')) {
      status = 'Critical Stock';
      stockStatus = 'critical_stock';
    } else if (variants.some((v) => v.stockStatus === 'low_stock') || availableStock <= lowStockThreshold) {
      status = 'Low Stock Alert';
      stockStatus = 'low_stock';
    }

    items.push({
      id: productId,
      productId,
      productName: first.productName,
      title: first.productName,
      sku: first.productSku || first.sku,
      category: first.category,
      categoryId: first.categoryId,
      gender: first.gender || 'unisex',
      unitPrice: first.unitPrice,
      totalStock,
      reservedStock,
      damagedStock,
      incomingStock,
      availableStock,
      lowStockThreshold,
      criticalStockThreshold,
      reorderPoint,
      stockStatus,
      status,
      totalValuation,
      image: first.image || undefined,
      variants,
    });
  });

  return items;
}

function buildInventoryItemFromProduct(
  product: Product,
  existing?: AdminInventoryItem
): AdminInventoryItem {
  const variants =
    product.variants && product.variants.length > 0
      ? product.variants.map((v) => {
          const prev = existing?.variants.find((ev) => ev.size === (v.size || 'One Size'));
          const reserved = prev?.reserved ?? 0;
          const stock = v.stock ?? 0;
          return {
            size: v.size || 'One Size',
            stock,
            reserved,
            available: Math.max(0, stock - reserved),
            sku: v.sku || product.sku || product.id,
          };
        })
      : [
          {
            size: 'One Size',
            stock: product.stock ?? 0,
            reserved: existing?.variants[0]?.reserved ?? 0,
            available: Math.max(0, (product.stock ?? 0) - (existing?.variants[0]?.reserved ?? 0)),
            sku: product.sku || product.defaultSku || product.id,
          },
        ];

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const reservedStock = variants.reduce((sum, v) => sum + v.reserved, 0);
  const availableStock = variants.reduce((sum, v) => sum + v.available, 0);
  const reorderPoint = product.lowStockThreshold ?? existing?.reorderPoint ?? 5;
  const unitPrice = product.salePrice ?? product.price ?? 0;
  const status =
    availableStock === 0
      ? 'Out of Stock'
      : availableStock <= reorderPoint
      ? 'Low Stock Alert'
      : 'In Stock';

  return {
    id: existing?.id || product.id,
    productId: product.id,
    productName: product.name || product.title || 'Unnamed Product',
    title: product.title || product.name || 'Unnamed Product',
    sku: product.sku || product.defaultSku || product.id,
    category: product.categoryName || product.category || 'Uncategorized',
    gender: product.gender || 'unisex',
    unitPrice,
    totalStock,
    reservedStock,
    availableStock,
    reorderPoint,
    totalValuation: +(totalStock * unitPrice).toFixed(2),
    status,
    variants,
  };
}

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

  isCategoryModalOpen: boolean;
  editingCategory: ProductCategory | null;
  openCategoryModal: (cat?: ProductCategory | null) => void;
  closeCategoryModal: () => void;

  isNewOrderModalOpen: boolean;
  openNewOrderModal: () => void;
  closeNewOrderModal: () => void;

  isNewDiscountModalOpen: boolean;
  editingDiscount: Promotion | null;
  openNewDiscountModal: () => void;
  openDiscountModal: (discount?: Promotion | null) => void;
  closeNewDiscountModal: () => void;

  // Shipment Modal
  isShipmentModalOpen: boolean;
  selectedShipmentId: string | null;
  openShipmentModal: (shipmentId: string) => void;
  closeShipmentModal: () => void;

  // User Management Modal
  isUserModalOpen: boolean;
  editingUser: User | null;
  openUserModal: (user?: User | null) => void;
  closeUserModal: () => void;

  // Role Management Modal
  isRoleModalOpen: boolean;
  editingRole: UserRoleDefinition | null;
  openRoleModal: (role?: UserRoleDefinition | null) => void;
  closeRoleModal: () => void;

  // Review Drawer
  isReviewDrawerOpen: boolean;
  selectedReviewId: string | null;
  openReviewDrawer: (reviewId: string) => void;
  closeReviewDrawer: () => void;

  // Toasts
  toasts: AdminStoreToast[];
  triggerToast: (message: string, type?: string) => void;
  removeToast: (id: string) => void;

  // Core Data States
  isLoading: boolean;
  isLoaded: boolean;
  kpis: Record<string, AdminKPIMetrics>;
  categorySales: Array<{ name: string; revenue: number; percentage: number }>;
  regionalSales: Array<{ id: string; name: string; revenue: number; orders: number }>;
  orders: Order[];
  products: Product[];
  categories: ProductCategory[];
  inventory: AdminInventoryItem[];
  rawInventoryItems: BackendInventoryRecord[];
  inventoryAlerts: InventoryAlertRecord[];
  inventoryMovements: InventoryMovementRecord[];
  inventoryValuation: InventoryValuation;
  customers: Customer[];
  discounts: Promotion[];
  returns: ReturnRequest[];
  exchanges: CustomerExchangeRecord[];
  supportRequests: SupportTicketRecord[];
  shipments: AdminShipment[];
  shippingMethods: ShippingMethod[];
  eligibleFulfillmentOrders: Array<Order & { remainingQuantities?: Record<string, number> }>;
  notifications: AdminNotification[];
  reviews: AdminReview[];
  settings: AdminSettings;
  users: User[];
  roles: UserRoleDefinition[];
  currentAdminUserId: string;
  currentAdminUser: User | null;
  isAdminAuthChecked: boolean;
  isAdminAuthenticated: boolean;

  checkAdminSession: () => Promise<void>;
  loginAdmin: (email: string, password: string, remember?: boolean) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  fetchDashboardData: () => Promise<void>;

  // Actions
  updateOrderStatus: (orderId: string | number, newStatus: string, notes?: string, trackingNumber?: string) => Promise<{ ok: boolean; error?: string }>;
  cancelOrder: (orderId: string | number, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  addOrderNote: (orderId: string | number, note: string) => Promise<{ ok: boolean; error?: string }>;
  issueOrderRefund: (
    orderId: string | number,
    payload: { amount: number; reason: string; payment_id?: number; idempotency_key?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshOrderDetail: (orderId: string | number) => Promise<void>;
  addNewOrder: (newOrder: Order) => void;

  saveProduct: (productData: Partial<Product> & { title?: string; pendingImageFiles?: File[] }) => Promise<{ ok: boolean; error?: string }>;
  toggleProductStatus: (productId: string) => Promise<void>;
  toggleProductFeatured: (productId: string) => Promise<void>;
  toggleProductBestSeller: (productId: string) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;

  saveCategory: (categoryData: Partial<ProductCategory> & { imageFile?: File | null }) => Promise<{ ok: boolean; error?: string }>;
  toggleCategoryStatus: (categoryId: string) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;

  adjustProductStock: (productId: string, variantSize?: string, deltaQty?: number, reason?: string) => void;
  refreshInventoryState: () => Promise<void>;
  adjustInventoryStock: (
    inventoryId: number | string,
    payload: {
      adjustment_type: 'manual_addition' | 'manual_reduction' | 'stock_correction';
      quantity: number;
      reason: string;
      notes?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  receiveInventoryStock: (
    inventoryId: number | string,
    payload: { quantity: number; reason?: string; reference_id?: string; notes?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  recordInventoryDamage: (
    inventoryId: number | string,
    payload: { damage_type?: 'damaged' | 'lost' | 'write_off'; quantity: number; reason: string; notes?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  updateInventoryThresholds: (
    inventoryId: number | string,
    payload: {
      low_stock_threshold?: number;
      critical_stock_threshold?: number;
      reorder_point?: number;
      warehouse_location?: string | null;
      incoming_stock?: number;
    }
  ) => Promise<{ ok: boolean; error?: string }>;

  toggleDiscountStatus: (discountId: string) => void;
  addNewDiscount: (discount: Promotion) => void;
  saveDiscount: (discount: Promotion) => void;
  deleteDiscount: (discountId: string) => void;

  refreshShippingData: (params?: Record<string, any>) => Promise<void>;
  createShipment: (data: {
    order_id: string;
    shipping_method_code?: string;
    provider?: string;
    carrier?: string;
    service?: string;
    tracking_number?: string;
    dispatch_origin?: string;
    weight_kg?: number;
    package_notes?: string;
    notes?: string;
    estimated_delivery?: string;
    initial_status?: string;
    book_with_provider?: boolean;
    idempotency_key?: string;
    items?: Array<{ order_item_id: number; quantity: number }>;
  }) => Promise<{ ok: boolean; shipment?: AdminShipment; error?: string }>;
  updateShipment: (
    shipmentId: string | number,
    updates: {
      carrier?: string;
      service?: string;
      trackingNumber?: string;
      trackingUrl?: string;
      dispatchOrigin?: string;
      weightKg?: number;
      packageNotes?: string;
      notes?: string;
      estimatedDelivery?: string;
      status?: AdminShipmentStatus;
      location?: string;
      note?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  dispatchShipment: (
    shipmentId: string | number,
    payload?: { tracking_number?: string; estimated_delivery?: string; location?: string; note?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  cancelShipment: (shipmentId: string | number, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  addShipmentTrackingEvent: (
    shipmentId: string | number,
    payload: { status: string; location?: string; description?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  generateShipmentLabel: (shipmentId: string | number) => Promise<{ ok: boolean; error?: string }>;
  createShippingMethod: (data: Record<string, any>) => Promise<{ ok: boolean; error?: string }>;
  updateShippingMethod: (id: string | number, data: Record<string, any>) => Promise<{ ok: boolean; error?: string }>;
  deleteShippingMethod: (id: string | number) => Promise<{ ok: boolean; error?: string }>;

  updateReturnStatus: (
    returnId: string,
    newStatus: string,
    actionNote?: string,
    shippingData?: { carrier?: string; tracking_number?: string; return_shipment_status?: string; return_tracking_url?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  inspectReturn: (
    returnId: string,
    payload: { inspection_outcome: string; inspection_notes?: string; restock?: boolean; accept_return?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  refundReturn: (
    returnId: string,
    payload?: { amount?: number; reason?: string; idempotency_key?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshReturnDetail: (returnId: string) => Promise<void>;
  updateExchangeStatus: (exchangeId: string, status: string, adminNotes?: string) => Promise<{ ok: boolean; error?: string }>;
  replySupportRequest: (ticketId: number | string, message: string, status?: string) => Promise<{ ok: boolean; error?: string }>;
  updateCustomerNotes: (customerId: string, notes: string) => void;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  updateSettings: (newSettings: Partial<AdminSettings>) => void;

  addUser: (userData: Partial<User> & { name: string; email: string; role: string; password?: string }) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (userId: string, updatedData: Partial<User>) => Promise<{ ok: boolean; error?: string }>;
  toggleUserStatus: (userId: string) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;

  saveRole: (roleData: {
    id?: string;
    name: string;
    description: string;
    badgeColor?: string;
    permissions: RolePermissionMap;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteRole: (roleId: string) => Promise<{ ok: boolean; error?: string }>;

  updateReviewStatus: (reviewId: string | number, status: AdminReviewStatus, note?: string) => Promise<{ ok: boolean; error?: string }>;
  deleteReview: (reviewId: string | number) => Promise<void>;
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

  isCategoryModalOpen: false,
  editingCategory: null,
  openCategoryModal: (cat = null) => set({ isCategoryModalOpen: true, editingCategory: cat }),
  closeCategoryModal: () => set({ isCategoryModalOpen: false, editingCategory: null }),

  isNewOrderModalOpen: false,
  openNewOrderModal: () => set({ isNewOrderModalOpen: true }),
  closeNewOrderModal: () => set({ isNewOrderModalOpen: false }),

  isNewDiscountModalOpen: false,
  editingDiscount: null,
  openNewDiscountModal: () => set({ isNewDiscountModalOpen: true, editingDiscount: null }),
  openDiscountModal: (discount = null) =>
    set({ isNewDiscountModalOpen: true, editingDiscount: discount }),
  closeNewDiscountModal: () => set({ isNewDiscountModalOpen: false, editingDiscount: null }),

  // Shipment Modal
  isShipmentModalOpen: false,
  selectedShipmentId: null,
  openShipmentModal: (shipmentId) => set({ isShipmentModalOpen: true, selectedShipmentId: shipmentId }),
  closeShipmentModal: () => set({ isShipmentModalOpen: false, selectedShipmentId: null }),

  // User Management Modal
  isUserModalOpen: false,
  editingUser: null,
  openUserModal: (user = null) => set({ isUserModalOpen: true, editingUser: user }),
  closeUserModal: () => set({ isUserModalOpen: false, editingUser: null }),

  // Role Management Modal
  isRoleModalOpen: false,
  editingRole: null,
  openRoleModal: (role = null) => set({ isRoleModalOpen: true, editingRole: role }),
  closeRoleModal: () => set({ isRoleModalOpen: false, editingRole: null }),

  // Review Drawer
  isReviewDrawerOpen: false,
  selectedReviewId: null,
  openReviewDrawer: (reviewId) => set({ isReviewDrawerOpen: true, selectedReviewId: reviewId }),
  closeReviewDrawer: () => set({ isReviewDrawerOpen: false, selectedReviewId: null }),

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
  kpis: ADMIN_KPIS,
  categorySales: [],
  regionalSales: [],
  orders: INITIAL_ORDERS,
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  inventory: INITIAL_INVENTORY,
  rawInventoryItems: [],
  inventoryAlerts: [],
  inventoryMovements: [],
  inventoryValuation: INVENTORY_VALUATION,
  customers: INITIAL_CUSTOMERS,
  discounts: INITIAL_DISCOUNTS,
  returns: INITIAL_RETURNS,
  exchanges: [],
  supportRequests: [],
  shipments: [],
  shippingMethods: [],
  eligibleFulfillmentOrders: [],
  notifications: INITIAL_NOTIFICATIONS,
  reviews: MOCK_ADMIN_REVIEWS,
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
      freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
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
  users: MOCK_ADMIN_USERS,
  roles: USER_ROLES,
  currentAdminUserId: 'USR-001',
  currentAdminUser: null,
  isAdminAuthChecked: false,
  isAdminAuthenticated: false,

  checkAdminSession: async () => {
    try {
      const res = await adminAuthApi.getMe();
      const adminUser = res?.data?.user || res?.user;
      if (adminUser) {
        set({
          currentAdminUser: adminUser,
          currentAdminUserId: String(adminUser.id),
          isAdminAuthenticated: true,
          isAdminAuthChecked: true,
        });
        return;
      }
    } catch {
      // Unauthenticated or expired session
    }
    set({
      currentAdminUser: null,
      isAdminAuthenticated: false,
      isAdminAuthChecked: true,
    });
  },

  loginAdmin: async (email, password, remember = false) => {
    try {
      const res = await adminAuthApi.login(email, password, remember);
      const adminUser = res?.data?.user || res?.user;
      if (adminUser) {
        set({
          currentAdminUser: adminUser,
          currentAdminUserId: String(adminUser.id),
          isAdminAuthenticated: true,
          isAdminAuthChecked: true,
          isLoaded: false,
        });
        return { ok: true };
      }
      return { ok: false, error: 'Invalid administrator response.' };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Invalid administrator credentials.' };
    }
  },

  logoutAdmin: async () => {
    try {
      await adminAuthApi.logout();
    } catch {
      // Clear local admin state regardless
    }
    set({
      currentAdminUser: null,
      currentAdminUserId: '',
      isAdminAuthenticated: false,
      isAdminAuthChecked: true,
      isLoaded: false,
    });
  },

  // Live Data Fetching
  fetchDashboardData: async () => {
    if (get().isLoading) return;
    set({ isLoading: true });
    try {
      const [
        overviewRes,
        ordersRes,
        productsRes,
        inventoryRes,
        inventorySummaryRes,
        returnsRes,
        usersRes,
        rolesRes,
        promosRes,
        customersRes,
        categoriesRes,
        shipmentsRes,
        shippingMethodsRes,
        eligibleOrdersRes,
        exchangesRes,
        adminReviewsRes,
        supportRes,
        notifRes,
        settingsRes,
      ] = await Promise.allSettled([
        adminApi.getOverview(),
        adminApi.getOrders({ per_page: 100 }),
        adminApi.getProducts({ per_page: 100 }),
        adminApi.getInventory({ per_page: 100 }),
        adminApi.getInventorySummary(),
        serviceApi.getAdminReturns({ per_page: 100 }),
        adminApi.getUsers({ per_page: 100 }),
        adminApi.getRoles(),
        adminApi.getPromotions(),
        adminApi.getCustomers(),
        adminApi.getCategories(),
        shippingApi.getShipments({ per_page: 100 }),
        shippingApi.getAdminShippingMethods(),
        shippingApi.getEligibleOrders(),
        serviceApi.getAdminExchanges(),
        serviceApi.getAdminReviews({ per_page: 100 }),
        serviceApi.getAdminSupportRequests(),
        serviceApi.getNotifications(),
        adminApi.getSettings(),
      ]);

      const fetchedCustomers =
        customersRes.status === 'fulfilled'
          ? (customersRes.value?.data?.customers || (customersRes.value as any)?.customers)
          : undefined;
      const fetchedUsers =
        usersRes.status === 'fulfilled'
          ? (usersRes.value?.data?.users || usersRes.value?.users)
          : undefined;
      const fetchedRoles =
        rolesRes.status === 'fulfilled'
          ? (rolesRes.value?.data?.roles || (rolesRes.value as any)?.roles)
          : undefined;
      const fetchedProducts =
        productsRes.status === 'fulfilled'
          ? (productsRes.value?.data?.products || (Array.isArray(productsRes.value?.data) ? productsRes.value.data : undefined))
          : undefined;
      const fetchedCategories =
        categoriesRes.status === 'fulfilled'
          ? (categoriesRes.value?.data?.categories || (Array.isArray(categoriesRes.value?.data) ? categoriesRes.value.data : undefined))
          : undefined;
      const fetchedRawInventory =
        inventoryRes.status === 'fulfilled' && Array.isArray(inventoryRes.value?.data?.items)
          ? inventoryRes.value.data.items
          : undefined;
      const groupedInventory = fetchedRawInventory
        ? groupBackendInventoryRecords(fetchedRawInventory)
        : undefined;
      const fetchedSummary =
        inventorySummaryRes.status === 'fulfilled' ? inventorySummaryRes.value?.data?.summary : undefined;
      const fetchedAlerts =
        inventorySummaryRes.status === 'fulfilled' && Array.isArray(inventorySummaryRes.value?.data?.activeAlerts)
          ? inventorySummaryRes.value.data.activeAlerts
          : undefined;

      const dashboardData = overviewRes.status === 'fulfilled'
        ? (overviewRes.value?.data as Record<string, any> | undefined)
        : undefined;
      const settingsData = settingsRes.status === 'fulfilled'
        ? (settingsRes.value?.data as Record<string, any> | undefined)
        : undefined;

      set((state) => ({
        isLoading: false,
        isLoaded: true,
        kpis: dashboardData?.kpisByPeriod
          ? { ...state.kpis, ...dashboardData.kpisByPeriod }
          : state.kpis,
        categorySales: Array.isArray(dashboardData?.categorySales)
          ? dashboardData.categorySales
          : state.categorySales,
        regionalSales: Array.isArray(dashboardData?.regionalSales)
          ? dashboardData.regionalSales
          : state.regionalSales,
        orders:
          ordersRes.status === 'fulfilled' && ordersRes.value?.data?.orders
            ? ordersRes.value.data.orders
            : state.orders,
        products:
          fetchedProducts && fetchedProducts.length > 0
            ? fetchedProducts
            : state.products,
        inventory:
          groupedInventory && groupedInventory.length > 0
            ? groupedInventory
            : state.inventory,
        rawInventoryItems: fetchedRawInventory ?? state.rawInventoryItems,
        inventoryAlerts: fetchedAlerts ?? state.inventoryAlerts,
        inventoryValuation: fetchedSummary
          ? fetchedSummary
          : groupedInventory && groupedInventory.length > 0
          ? computeInventoryValuation(groupedInventory)
          : state.inventoryValuation,
        returns:
          returnsRes.status === 'fulfilled' && Array.isArray(returnsRes.value?.data?.returns)
            ? returnsRes.value.data.returns
            : state.returns,
        exchanges:
          exchangesRes.status === 'fulfilled' && Array.isArray(exchangesRes.value?.data?.exchanges)
            ? exchangesRes.value.data.exchanges
            : state.exchanges,
        reviews:
          adminReviewsRes.status === 'fulfilled' && Array.isArray(adminReviewsRes.value?.data?.reviews)
            ? adminReviewsRes.value.data.reviews
            : state.reviews,
        supportRequests:
          supportRes.status === 'fulfilled' && Array.isArray(supportRes.value?.data?.supportRequests)
            ? supportRes.value.data.supportRequests
            : state.supportRequests,
        notifications:
          notifRes.status === 'fulfilled' && Array.isArray(notifRes.value?.data?.notifications)
            ? notifRes.value.data.notifications
            : state.notifications,
        users: fetchedUsers && fetchedUsers.length > 0 ? fetchedUsers : state.users,
        roles: fetchedRoles && fetchedRoles.length > 0 ? fetchedRoles : state.roles,
        discounts:
          promosRes.status === 'fulfilled' && Array.isArray(promosRes.value?.data?.promotions)
            ? promosRes.value.data.promotions
            : state.discounts,
        settings:
          settingsData?.settings
            ? settingsData.settings
            : state.settings,
        customers:
          Array.isArray(fetchedCustomers) && fetchedCustomers.length > 0
            ? fetchedCustomers
            : state.customers,
        categories:
          fetchedCategories && fetchedCategories.length > 0
            ? fetchedCategories
            : state.categories,
        shipments:
          shipmentsRes.status === 'fulfilled' && Array.isArray(shipmentsRes.value?.data?.shipments)
            ? shipmentsRes.value.data.shipments
            : state.shipments,
        shippingMethods:
          shippingMethodsRes.status === 'fulfilled' && Array.isArray(shippingMethodsRes.value?.data?.shippingMethods)
            ? shippingMethodsRes.value.data.shippingMethods
            : state.shippingMethods,
        eligibleFulfillmentOrders:
          eligibleOrdersRes.status === 'fulfilled' && Array.isArray(eligibleOrdersRes.value?.data?.orders)
            ? eligibleOrdersRes.value.data.orders
            : state.eligibleFulfillmentOrders,
      }));
    } catch (err) {
      set({ isLoading: false });
      console.warn('Admin API fetch failed:', err);
    }
  },

  // ORDER ACTIONS
  updateOrderStatus: async (orderId, newStatus, notes, trackingNumber) => {
    try {
      const res = await adminApi.updateOrderStatus(String(orderId), newStatus, notes, trackingNumber);
      const updatedOrder = res?.data?.order;
      if (updatedOrder) {
        set((state) => ({
          orders: state.orders.map((o) =>
            String(o.id) === String(orderId) || o.orderNumber === String(orderId) ? updatedOrder : o
          ),
        }));
      }
      get().triggerToast(`Order #${updatedOrder?.orderNumber || orderId} status updated to: ${newStatus}`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update order status.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  cancelOrder: async (orderId, reason = 'Cancelled by administrator') => {
    try {
      const res = await adminApi.cancelOrder(String(orderId), reason);
      const updatedOrder = res?.data?.order;
      if (updatedOrder) {
        set((state) => ({
          orders: state.orders.map((o) =>
            String(o.id) === String(orderId) || o.orderNumber === String(orderId) ? updatedOrder : o
          ),
        }));
      }
      await get().refreshInventoryState();
      get().triggerToast(`Order #${updatedOrder?.orderNumber || orderId} cancelled.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to cancel order.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  addOrderNote: async (orderId, note) => {
    try {
      const res = await adminApi.addOrderNote(String(orderId), note);
      const updatedOrder = res?.data?.order;
      if (updatedOrder) {
        set((state) => ({
          orders: state.orders.map((o) =>
            String(o.id) === String(orderId) || o.orderNumber === String(orderId) ? updatedOrder : o
          ),
        }));
      }
      get().triggerToast('Internal order note saved.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to save internal note.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  issueOrderRefund: async (orderId, payload) => {
    try {
      const res = await adminApi.issueRefund(String(orderId), payload);
      const updatedOrder = res?.data?.order;
      if (updatedOrder) {
        set((state) => ({
          orders: state.orders.map((o) =>
            String(o.id) === String(orderId) || o.orderNumber === String(orderId) ? updatedOrder : o
          ),
        }));
      }
      get().triggerToast(`Refund of $${Number(payload.amount).toFixed(2)} processed.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to process refund.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  refreshOrderDetail: async (orderId) => {
    try {
      const res = await adminApi.getOrder(String(orderId));
      const updatedOrder = res?.data?.order;
      if (updatedOrder) {
        set((state) => ({
          orders: state.orders.map((o) =>
            String(o.id) === String(orderId) || o.orderNumber === String(orderId) ? updatedOrder : o
          ),
        }));
      }
    } catch {
      // Non-fatal background refresh
    }
  },

  addNewOrder: (newOrder) => {
    set((state) => ({
      orders: [newOrder, ...state.orders],
    }));
    get().triggerToast(`New Order #${newOrder.orderNumber || newOrder.id} successfully created!`);
  },

  // PRODUCT ACTIONS (Connected to Laravel /api/v1/admin/products)
  saveProduct: async (productData) => {
    const { products, inventory, editingProduct } = get();
    const { pendingImageFiles, ...cleanData } = productData;

    const payload = {
      name: cleanData.name || cleanData.title || 'New Product',
      sku: cleanData.sku || cleanData.defaultSku || null,
      brand: cleanData.brand || null,
      category_id: cleanData.category || 'men',
      subcategory_id: cleanData.subcategory || null,
      gender: (cleanData.gender || 'unisex').toLowerCase(),
      price: cleanData.regularPrice ?? cleanData.price ?? 0,
      sale_price: cleanData.salePrice ?? null,
      original_price: cleanData.compareAtPrice ?? null,
      cost_price: cleanData.cost ?? null,
      short_description: cleanData.subtitle || cleanData.shortDescription || null,
      description: cleanData.description || null,
      material: cleanData.material || null,
      fit: cleanData.fit || null,
      pattern: cleanData.pattern || null,
      season: cleanData.season || null,
      care: cleanData.care || [],
      status: (cleanData.status || 'Active').toLowerCase(),
      is_featured: Boolean(cleanData.isFeatured),
      is_bestseller: Boolean(cleanData.isBestSeller),
      stock: cleanData.stock ?? 0,
      low_stock_threshold: cleanData.lowStockThreshold ?? 5,
      images: (cleanData.images || []).filter((img) => !img.startsWith('blob:')),
      variants: (cleanData.variants || []).map((v) => ({
        ...(typeof v.id === 'number' ? { id: v.id } : {}),
        sku: v.sku || `VEL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        color: v.color || null,
        color_hex: v.colorHex || null,
        size: v.size || null,
        price: v.price ?? cleanData.salePrice ?? cleanData.regularPrice ?? cleanData.price ?? 0,
        stock: v.stock ?? 0,
      })),
    };

    try {
      let savedProduct: Product | undefined;

      if (editingProduct) {
        const res = await adminApi.updateProduct(editingProduct.id, payload);
        savedProduct = res?.data?.product;
      } else {
        const res = await adminApi.createProduct(payload);
        savedProduct = res?.data?.product;
      }

      if (savedProduct && pendingImageFiles && pendingImageFiles.length > 0) {
        for (const file of pendingImageFiles) {
          const formData = new FormData();
          formData.append('image', file);
          await adminApi.uploadProductImage(savedProduct.id, formData);
        }
        const refreshed = await adminApi.getProduct(savedProduct.id).catch(() => null);
        if (refreshed?.data?.product) {
          savedProduct = refreshed.data.product;
        }
      }

      if (savedProduct) {
        const existingInv = inventory.find((i) => i.id === savedProduct!.id || i.productId === savedProduct!.id);
        const syncedInv = buildInventoryItemFromProduct(savedProduct, existingInv);
        const nextProducts = editingProduct
          ? products.map((p) => (p.id === editingProduct.id ? savedProduct! : p))
          : [savedProduct, ...products];
        const nextInventory = existingInv
          ? inventory.map((i) => (i.id === existingInv.id ? syncedInv : i))
          : [syncedInv, ...inventory];

        set({
          products: nextProducts,
          inventory: nextInventory,
          inventoryValuation: computeInventoryValuation(nextInventory),
          isProductModalOpen: false,
          editingProduct: null,
        });
        get().triggerToast(
          editingProduct
            ? `Product "${savedProduct.name}" updated successfully.`
            : `New product "${savedProduct.name}" added to catalog.`
        );
        void get().refreshInventoryState();
      }

      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to save product.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  toggleProductStatus: async (productId) => {
    const target = get().products.find((p) => p.id === productId);
    const nextStatus = (target?.status || 'Active') === 'Active' ? 'draft' : 'active';
    try {
      const res = await adminApi.toggleProductFlags(productId, { status: nextStatus });
      const updated = res?.data?.product;
      set((state) => ({
        products: state.products.map((p) =>
          p.id === productId
            ? updated || { ...p, status: nextStatus === 'active' ? 'Active' : 'Draft' }
            : p
        ),
      }));
      get().triggerToast('Product status updated.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update product status.', 'error');
    }
  },

  toggleProductFeatured: async (productId) => {
    const target = get().products.find((p) => p.id === productId);
    const nextVal = !target?.isFeatured;
    try {
      const res = await adminApi.toggleProductFlags(productId, { is_featured: nextVal });
      const updated = res?.data?.product;
      set((state) => ({
        products: state.products.map((p) =>
          p.id === productId ? updated || { ...p, isFeatured: nextVal } : p
        ),
      }));
      get().triggerToast('Featured status updated.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update featured status.', 'error');
    }
  },

  toggleProductBestSeller: async (productId) => {
    const target = get().products.find((p) => p.id === productId);
    const nextVal = !target?.isBestSeller;
    try {
      const res = await adminApi.toggleProductFlags(productId, { is_bestseller: nextVal });
      const updated = res?.data?.product;
      set((state) => ({
        products: state.products.map((p) =>
          p.id === productId ? updated || { ...p, isBestSeller: nextVal } : p
        ),
      }));
      get().triggerToast('Best seller status updated.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update best seller status.', 'error');
    }
  },

  deleteProduct: async (productId) => {
    try {
      await adminApi.archiveProduct(productId);
      set((state) => {
        const nextInventory = state.inventory.filter(
          (i) => i.id !== productId && i.productId !== productId
        );
        return {
          products: state.products.filter((p) => p.id !== productId),
          inventory: nextInventory,
          inventoryValuation: computeInventoryValuation(nextInventory),
        };
      });
      get().triggerToast('Product archived and removed from active catalog.');
      void get().refreshInventoryState();
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to delete product.', 'error');
    }
  },

  // CATEGORY ACTIONS (Connected to Laravel /api/v1/admin/categories)
  saveCategory: async (categoryData) => {
    const { editingCategory, categories } = get();
    const { imageFile, ...rest } = categoryData;

    try {
      let body: Record<string, any> | FormData;

      if (imageFile) {
        const fd = new FormData();
        fd.append('name', rest.name || 'New Category');
        if (rest.slug) fd.append('slug', rest.slug);
        if (rest.parentCategory) fd.append('parent_id', rest.parentCategory);
        if (rest.description !== undefined) fd.append('description', rest.description || '');
        fd.append('is_active', (rest.status || 'Active') === 'Active' ? '1' : '0');
        fd.append('is_featured', (rest.featured ?? true) ? '1' : '0');
        fd.append('image_file', imageFile);
        if (Array.isArray(rest.subcategories)) {
          rest.subcategories.forEach((s, idx) => {
            const name = typeof s === 'string' ? s : s.name;
            const slug = typeof s === 'string' ? s.toLowerCase().replace(/[^a-z0-9]+/g, '-') : s.slug;
            fd.append(`subcategories[${idx}][name]`, name);
            fd.append(`subcategories[${idx}][slug]`, slug);
          });
        }
        body = fd;
      } else {
        body = {
          name: rest.name || 'New Category',
          slug: rest.slug,
          parent_id: rest.parentCategory || null,
          description: rest.description || null,
          image: rest.image || null,
          is_active: (rest.status || 'Active') === 'Active',
          is_featured: rest.featured ?? true,
          subcategories: Array.isArray(rest.subcategories)
            ? rest.subcategories.map((s) =>
                typeof s === 'string'
                  ? { name: s, slug: s.toLowerCase().replace(/[^a-z0-9]+/g, '-') }
                  : { id: s.id, name: s.name, slug: s.slug }
              )
            : [],
        };
      }

      const res = editingCategory
        ? await adminApi.updateCategory(editingCategory.id, body)
        : await adminApi.createCategory(body);

      const savedCategory = res?.data?.category;
      if (savedCategory) {
        set({
          categories: editingCategory
            ? categories.map((c) => (c.id === editingCategory.id ? savedCategory : c))
            : [savedCategory, ...categories],
          isCategoryModalOpen: false,
          editingCategory: null,
        });
        get().triggerToast(
          editingCategory
            ? `Category "${savedCategory.name}" updated.`
            : `Category "${savedCategory.name}" created.`
        );
      }

      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to save category.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  toggleCategoryStatus: async (categoryId) => {
    const target = get().categories.find((c) => c.id === categoryId);
    const nextIsActive = (target?.status || 'Active') !== 'Active';
    try {
      const res = await adminApi.updateCategory(categoryId, { is_active: nextIsActive });
      const updated = res?.data?.category;
      set((state) => ({
        categories: state.categories.map((c) =>
          c.id === categoryId
            ? updated || { ...c, status: nextIsActive ? 'Active' : 'Inactive' }
            : c
        ),
      }));
      get().triggerToast('Category status updated.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update category status.', 'error');
    }
  },

  deleteCategory: async (categoryId) => {
    try {
      await adminApi.deleteCategory(categoryId);
      set((state) => ({
        categories: state.categories.filter((c) => c.id !== categoryId),
      }));
      get().triggerToast('Category deleted.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to delete category.', 'error');
    }
  },

  // INVENTORY ACTIONS (Connected to Laravel /api/v1/admin/inventory)
  refreshInventoryState: async () => {
    try {
      const [invRes, sumRes, prodRes] = await Promise.allSettled([
        adminApi.getInventory({ per_page: 100 }),
        adminApi.getInventorySummary(),
        adminApi.getProducts({ per_page: 100 }),
      ]);

      const rawItems =
        invRes.status === 'fulfilled' && Array.isArray(invRes.value?.data?.items)
          ? invRes.value.data.items
          : undefined;
      const summary = sumRes.status === 'fulfilled' ? sumRes.value?.data?.summary : undefined;
      const alerts =
        sumRes.status === 'fulfilled' && Array.isArray(sumRes.value?.data?.activeAlerts)
          ? sumRes.value.data.activeAlerts
          : undefined;
      const prods =
        prodRes.status === 'fulfilled' && Array.isArray(prodRes.value?.data?.products)
          ? prodRes.value.data.products
          : undefined;

      set((state) => {
        const nextInv = rawItems ? groupBackendInventoryRecords(rawItems) : state.inventory;
        return {
          rawInventoryItems: rawItems ?? state.rawInventoryItems,
          inventory: nextInv,
          inventoryAlerts: alerts ?? state.inventoryAlerts,
          inventoryValuation: summary ?? computeInventoryValuation(nextInv),
          products: prods ?? state.products,
        };
      });
    } catch {
      // Preserve current state when offline
    }
  },

  adjustInventoryStock: async (inventoryId, payload) => {
    try {
      await adminApi.adjustInventory(inventoryId, payload);
      await get().refreshInventoryState();
      get().triggerToast(`Stock updated (${payload.reason}).`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to adjust stock.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  receiveInventoryStock: async (inventoryId, payload) => {
    try {
      await adminApi.receiveInventory(inventoryId, payload);
      await get().refreshInventoryState();
      get().triggerToast(`Received +${payload.quantity} unit(s) into inventory.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to receive stock.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  recordInventoryDamage: async (inventoryId, payload) => {
    try {
      await adminApi.damageInventory(inventoryId, payload);
      await get().refreshInventoryState();
      get().triggerToast(`Recorded ${payload.quantity} unit(s) as ${payload.damage_type || 'damaged'}.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to record damaged stock.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  updateInventoryThresholds: async (inventoryId, payload) => {
    try {
      await adminApi.updateInventoryThresholds(inventoryId, payload);
      await get().refreshInventoryState();
      get().triggerToast('Inventory thresholds updated.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update thresholds.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  adjustProductStock: (productId, variantSize, deltaQty = 0, reason = 'Manual Stock Adjustment') => {
    const state = get();
    const targetItem = state.inventory.find(
      (i) => i.id === productId || i.productId === productId || i.sku === productId
    );
    const matchedVariant = targetItem?.variants.find((v) => v.size === variantSize || !variantSize);

    if (matchedVariant?.inventoryId && deltaQty !== 0) {
      void get().adjustInventoryStock(matchedVariant.inventoryId, {
        adjustment_type: deltaQty > 0 ? 'manual_addition' : 'manual_reduction',
        quantity: Math.abs(deltaQty),
        reason,
      });
      return;
    }

    set((curr) => {
      let targetProductId = productId;
      let updatedVariantMap: Record<string, { stock: number; available: number }> = {};
      let updatedTotalStock = 0;

      const nextInventory = curr.inventory.map((item) => {
        if (item.id === productId || item.productId === productId || item.sku === productId) {
          targetProductId = item.productId || item.id;
          const updatedVariants = item.variants.map((v) => {
            if (v.size === variantSize || !variantSize) {
              const newStock = Math.max(0, v.stock + deltaQty);
              const newAvail = Math.max(0, newStock - (v.reserved ?? 0) - (v.damaged ?? 0));
              updatedVariantMap[v.size] = { stock: newStock, available: newAvail };
              return { ...v, stock: newStock, available: newAvail };
            }
            updatedVariantMap[v.size] = { stock: v.stock, available: v.available };
            return v;
          });

          const newTotalStock = updatedVariants.reduce((sum, v) => sum + v.stock, 0);
          const newAvailStock = updatedVariants.reduce((sum, v) => sum + v.available, 0);
          updatedTotalStock = newTotalStock;
          const newStatus =
            newAvailStock === 0 ? 'Out of Stock' : newAvailStock <= (item.lowStockThreshold ?? item.reorderPoint) ? 'Low Stock Alert' : 'In Stock';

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
      });

      const nextProducts = curr.products.map((p) => {
        if (p.id === targetProductId || p.sku === productId) {
          const nextVariants = p.variants?.map((v) => {
            const match = v.size ? updatedVariantMap[v.size] : undefined;
            if (match) {
              return { ...v, stock: match.stock, available: match.available, inStock: match.available > 0 };
            }
            return v;
          });
          return {
            ...p,
            stock: updatedTotalStock,
            availableStock: updatedTotalStock,
            inStock: updatedTotalStock > 0,
            ...(nextVariants ? { variants: nextVariants } : {}),
          };
        }
        return p;
      });

      return {
        inventory: nextInventory,
        products: nextProducts,
        inventoryValuation: computeInventoryValuation(nextInventory),
      };
    });
    get().triggerToast(
      `Adjusted inventory for ${variantSize ? `size ${variantSize}` : 'item'} by ${deltaQty > 0 ? '+' : ''}${deltaQty} (${reason}).`
    );
  },

  // DISCOUNT ACTIONS (Connected to Laravel /api/v1/admin/promotions)
  toggleDiscountStatus: async (discountId) => {
    try {
      const res = await adminApi.togglePromotion(discountId);
      const updated = res?.data?.promotion;
      if (updated) {
        set((state) => ({
          discounts: state.discounts.map((d) => (String(d.id) === String(discountId) ? updated : d)),
        }));
        get().triggerToast('Discount status updated.');
      }
    } catch (err: any) {
      get().triggerToast(err?.message || 'Failed to update discount status.', 'error');
    }
  },

  addNewDiscount: (discount) => {
    set((state) => ({
      discounts: [discount, ...state.discounts],
    }));
  },

  saveDiscount: async (discount) => {
    const { editingDiscount, discounts } = get();
    try {
      const payload = {
        code: discount.code,
        title: discount.title || discount.code,
        description: discount.description || undefined,
        discount_type:
          discount.discountType ||
          (String(discount.type || '').toLowerCase().includes('fixed')
            ? 'fixed'
            : String(discount.type || '').toLowerCase().includes('shipping')
            ? 'shipping'
            : 'percentage'),
        value: Number(discount.value) || 0,
        min_order: Number(discount.minOrder ?? 0) || 0,
        usage_limit: discount.usageLimit ? Number(discount.usageLimit) : null,
        starts_at: discount.startDate || null,
        expires_at: discount.endDate || discount.validUntil || null,
        is_active: discount.status !== 'Inactive',
      };

      if (editingDiscount) {
        const res = await adminApi.updatePromotion(String(editingDiscount.id), payload);
        const saved = res?.data?.promotion;
        set({
          discounts: discounts.map((d) =>
            String(d.id) === String(editingDiscount.id) ? (saved || { ...d, ...discount }) : d
          ),
          isNewDiscountModalOpen: false,
          editingDiscount: null,
        });
        get().triggerToast(`Discount code ${discount.code} updated.`);
      } else {
        const res = await adminApi.createPromotion(payload);
        const created = res?.data?.promotion;
        set({
          discounts: [created || discount, ...discounts],
          isNewDiscountModalOpen: false,
          editingDiscount: null,
        });
        get().triggerToast(`Discount code ${discount.code} created.`);
      }
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to save discount code.', 'error');
    }
  },

  deleteDiscount: async (discountId) => {
    const target = get().discounts.find((d) => String(d.id) === String(discountId));
    try {
      await adminApi.deletePromotion(String(discountId));
      set((state) => ({
        discounts: state.discounts.filter((d) => String(d.id) !== String(discountId)),
      }));
      get().triggerToast(`Discount ${target?.code || discountId} deleted.`);
    } catch (err: any) {
      get().triggerToast(err?.message || 'Failed to delete discount.', 'error');
    }
  },

  // SHIPPING ACTIONS
  refreshShippingData: async (params = { per_page: 100 }) => {
    try {
      const [shpRes, methRes, eligRes] = await Promise.allSettled([
        shippingApi.getShipments(params),
        shippingApi.getAdminShippingMethods(),
        shippingApi.getEligibleOrders(),
      ]);
      set((state) => ({
        shipments:
          shpRes.status === 'fulfilled' && Array.isArray(shpRes.value?.data?.shipments)
            ? shpRes.value.data.shipments
            : state.shipments,
        shippingMethods:
          methRes.status === 'fulfilled' && Array.isArray(methRes.value?.data?.shippingMethods)
            ? methRes.value.data.shippingMethods
            : state.shippingMethods,
        eligibleFulfillmentOrders:
          eligRes.status === 'fulfilled' && Array.isArray(eligRes.value?.data?.orders)
            ? eligRes.value.data.orders
            : state.eligibleFulfillmentOrders,
      }));
    } catch {
      // ignore transient error
    }
  },

  createShipment: async (data) => {
    try {
      const res = await shippingApi.createShipment(data);
      const created = res?.data?.shipment;
      if (created) {
        set((state) => ({
          shipments: [created, ...state.shipments],
        }));
      }
      await Promise.allSettled([get().refreshShippingData(), get().refreshOrderDetail(data.order_id)]);
      get().triggerToast(`Shipment ${created?.shipmentReference || ''} created.`);
      return { ok: true, shipment: created };
    } catch (err: any) {
      const msg = err?.message || 'Unable to create shipment.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  updateShipment: async (shipmentId, updates) => {
    try {
      const res = await shippingApi.updateShipment(shipmentId, {
        ...(updates.carrier !== undefined ? { carrier: updates.carrier } : {}),
        ...(updates.service !== undefined ? { service: updates.service } : {}),
        ...(updates.trackingNumber !== undefined ? { tracking_number: updates.trackingNumber } : {}),
        ...(updates.trackingUrl !== undefined ? { tracking_url: updates.trackingUrl } : {}),
        ...(updates.dispatchOrigin !== undefined ? { dispatch_origin: updates.dispatchOrigin } : {}),
        ...(updates.weightKg !== undefined ? { weight_kg: updates.weightKg } : {}),
        ...(updates.packageNotes !== undefined ? { package_notes: updates.packageNotes } : {}),
        ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
        ...(updates.estimatedDelivery !== undefined ? { estimated_delivery: updates.estimatedDelivery } : {}),
        ...(updates.status !== undefined ? { status: updates.status } : {}),
        ...(updates.location !== undefined ? { location: updates.location } : {}),
        ...(updates.note !== undefined ? { note: updates.note } : {}),
      });
      const updated = res?.data?.shipment;
      if (updated) {
        set((state) => ({
          shipments: state.shipments.map((s) => (String(s.id) === String(shipmentId) ? updated : s)),
        }));
        if (updated.orderNumber || updated.orderId) {
          get().refreshOrderDetail(updated.orderNumber || updated.orderId);
        }
      }
      get().triggerToast(`Shipment ${updated?.shipmentReference || shipmentId} updated.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update shipment.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  dispatchShipment: async (shipmentId, payload = {}) => {
    try {
      const res = await shippingApi.dispatchShipment(shipmentId, payload);
      const updated = res?.data?.shipment;
      if (updated) {
        set((state) => ({
          shipments: state.shipments.map((s) => (String(s.id) === String(shipmentId) ? updated : s)),
        }));
        if (updated.orderNumber || updated.orderId) {
          await get().refreshOrderDetail(updated.orderNumber || updated.orderId);
        }
      }
      get().triggerToast(`Shipment ${updated?.shipmentReference || shipmentId} dispatched.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to dispatch shipment.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  cancelShipment: async (shipmentId, reason = 'Cancelled by administrator') => {
    try {
      const res = await shippingApi.cancelShipment(shipmentId, reason);
      const updated = res?.data?.shipment;
      if (updated) {
        set((state) => ({
          shipments: state.shipments.map((s) => (String(s.id) === String(shipmentId) ? updated : s)),
        }));
      }
      await get().refreshShippingData();
      get().triggerToast(`Shipment ${updated?.shipmentReference || shipmentId} cancelled.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to cancel shipment.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  addShipmentTrackingEvent: async (shipmentId, payload) => {
    try {
      const res = await shippingApi.addTrackingEvent(shipmentId, payload);
      const updated = res?.data?.shipment;
      if (updated) {
        set((state) => ({
          shipments: state.shipments.map((s) => (String(s.id) === String(shipmentId) ? updated : s)),
        }));
        if (updated.orderNumber || updated.orderId) {
          await get().refreshOrderDetail(updated.orderNumber || updated.orderId);
        }
      }
      get().triggerToast('Tracking milestone recorded.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to record tracking milestone.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  generateShipmentLabel: async (shipmentId) => {
    try {
      const res = await shippingApi.generateLabel(shipmentId);
      const updated = res?.data?.shipment;
      if (updated) {
        set((state) => ({
          shipments: state.shipments.map((s) => (String(s.id) === String(shipmentId) ? updated : s)),
        }));
      }
      get().triggerToast(`Label ready for shipment ${updated?.shipmentReference || shipmentId}.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to generate shipping label.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  createShippingMethod: async (data) => {
    try {
      const res = await shippingApi.createShippingMethod(data);
      const created = res?.data?.shippingMethod;
      if (created) {
        set((state) => ({ shippingMethods: [...state.shippingMethods, created] }));
      }
      get().triggerToast(`Shipping method "${created?.name || data.name}" created.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to create shipping method.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  updateShippingMethod: async (id, data) => {
    try {
      const res = await shippingApi.updateShippingMethod(id, data);
      const updated = res?.data?.shippingMethod;
      if (updated) {
        set((state) => ({
          shippingMethods: state.shippingMethods.map((m) => (String(m.id) === String(id) ? updated : m)),
        }));
      }
      get().triggerToast('Shipping method updated.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update shipping method.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  deleteShippingMethod: async (id) => {
    try {
      await shippingApi.deleteShippingMethod(id);
      set((state) => ({
        shippingMethods: state.shippingMethods.filter((m) => String(m.id) !== String(id)),
      }));
      get().triggerToast('Shipping method deleted.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to delete shipping method.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  // RETURN, EXCHANGE, SUPPORT & NOTIFICATION ACTIONS
  updateReturnStatus: async (returnId, newStatus, actionNote = '', shippingData = {}) => {
    try {
      const res = await serviceApi.updateAdminReturnStatus(returnId, {
        status: newStatus,
        ...(actionNote ? { notes: actionNote } : {}),
        ...shippingData,
      });
      const updated = res?.data?.return;
      if (updated) {
        set((state) => ({
          returns: state.returns.map((r) => (r.id === returnId ? updated : r)),
        }));
      }
      get().triggerToast(`Return #${returnId} updated to: ${newStatus}`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update return status.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  inspectReturn: async (returnId, payload) => {
    try {
      const res = await serviceApi.inspectAdminReturn(returnId, payload);
      const updated = res?.data?.return;
      if (updated) {
        set((state) => ({
          returns: state.returns.map((r) => (r.id === returnId ? updated : r)),
        }));
      }
      if (payload.restock) {
        await get().refreshInventoryState();
      }
      get().triggerToast(`Inspection recorded for Return #${returnId}.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to record return inspection.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  refundReturn: async (returnId, payload = {}) => {
    try {
      const res = await serviceApi.refundAdminReturn(returnId, payload);
      const updated = res?.data?.return;
      if (updated) {
        set((state) => ({
          returns: state.returns.map((r) => (r.id === returnId ? updated : r)),
        }));
        if (updated.orderNumber || updated.orderId) {
          await get().refreshOrderDetail(updated.orderNumber || updated.orderId);
        }
      }
      get().triggerToast(`Refund processed for Return #${returnId}.`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to process refund.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  refreshReturnDetail: async (returnId) => {
    try {
      const res = await serviceApi.getAdminReturn(returnId);
      const updated = res?.data?.return;
      if (updated) {
        set((state) => ({
          returns: state.returns.some((r) => r.id === returnId)
            ? state.returns.map((r) => (r.id === returnId ? updated : r))
            : [updated, ...state.returns],
        }));
      }
    } catch {
      // Non-fatal fallback to existing list state
    }
  },

  updateExchangeStatus: async (exchangeId, status, adminNotes) => {
    try {
      const res = await serviceApi.updateAdminExchangeStatus(exchangeId, status, adminNotes);
      const updated = res?.data?.exchange;
      if (updated) {
        set((state) => ({
          exchanges: state.exchanges.map((ex) => (ex.id === exchangeId ? updated : ex)),
        }));
      }
      await get().refreshInventoryState();
      get().triggerToast(`Exchange ${exchangeId} updated to: ${status}`);
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update exchange.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  replySupportRequest: async (ticketId, message, status) => {
    try {
      const res = await serviceApi.replyAdminSupportRequest(ticketId, message, status);
      const updated = res?.data?.supportRequest;
      if (updated) {
        set((state) => ({
          supportRequests: state.supportRequests.map((t) =>
            String(t.id) === String(ticketId) || t.ticketReference === String(ticketId) ? updated : t
          ),
        }));
      }
      get().triggerToast('Support reply sent.');
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to send support reply.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  // CUSTOMER ACTIONS
  updateCustomerNotes: async (customerId, notes) => {
    try {
      const res = await adminApi.updateCustomer(customerId, { notes });
      const updated = res?.data?.customer;
      set((state) => ({
        customers: state.customers.map((c) =>
          String(c.id) === String(customerId) ? (updated ? { ...c, ...updated } : { ...c, notes }) : c
        ),
      }));
      get().triggerToast('Customer notes updated.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update customer notes.', 'error');
    }
  },

  // NOTIFICATION ACTIONS
  markNotificationRead: async (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) => (String(n.id) === String(id) ? { ...n, unread: false } : n)),
    }));
    await serviceApi.markNotificationRead(String(id)).catch(() => undefined);
  },

  markAllNotificationsRead: async () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, unread: false })),
    }));
    await serviceApi.markAllNotificationsRead().catch(() => undefined);
    get().triggerToast('All notifications marked as read.');
  },

  // SETTINGS ACTION (Connected to Laravel /api/v1/admin/settings)
  updateSettings: async (newSettings) => {
    try {
      const res = await adminApi.updateSettings(newSettings as Record<string, any>);
      const persisted = (res?.data as Record<string, any> | undefined)?.settings;
      set((state) => ({
        settings: persisted || { ...state.settings, ...newSettings },
      }));
      get().triggerToast('Store Settings Saved.');
    } catch (err: any) {
      get().triggerToast(err?.message || 'Failed to save store settings.', 'error');
    }
  },

  // USER MANAGEMENT ACTIONS (Connected to Laravel /api/v1/admin/users)
  addUser: async (userData) => {
    try {
      const res = await adminApi.createUser({
        name: userData.name,
        email: userData.email,
        password: userData.password,
        phone: userData.phone || null,
        avatar: userData.avatar || null,
        role: userData.role,
        status: userData.status || 'Active',
        permissions: userData.permissions,
      });

      const createdUser = res?.data?.user || res?.user;
      if (createdUser) {
        set((state) => ({
          users: [createdUser, ...state.users.filter((u) => u.id !== createdUser.id)],
          isUserModalOpen: false,
          editingUser: null,
        }));
        get().triggerToast(`User "${createdUser.name}" (${createdUser.role}) successfully created.`);
      }
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to create user.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  updateUser: async (userId, updatedData) => {
    try {
      const res = await adminApi.updateUser(userId, {
        name: updatedData.name,
        email: updatedData.email,
        phone: updatedData.phone || null,
        avatar: updatedData.avatar || null,
        role: updatedData.role,
        status: updatedData.status,
        permissions: updatedData.permissions,
      });

      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser) {
        set((state) => ({
          users: state.users.map((u) => (String(u.id) === String(userId) ? updatedUser : u)),
          isUserModalOpen: false,
          editingUser: null,
        }));
        get().triggerToast(`User details for #${userId} updated successfully.`);
      }
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to update user.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  toggleUserStatus: async (userId) => {
    if (String(userId) === String(get().currentAdminUserId)) {
      get().triggerToast('You cannot deactivate the currently signed-in administrator account.', 'error');
      return;
    }

    const current = get().users.find((u) => String(u.id) === String(userId));
    const nextStatus = current?.status === 'Active' ? 'Inactive' : 'Active';

    try {
      const res = await adminApi.updateUserStatus(userId, nextStatus);
      const updatedUser = res?.data?.user;
      set((state) => ({
        users: state.users.map((u) =>
          String(u.id) === String(userId)
            ? updatedUser || { ...u, status: nextStatus }
            : u
        ),
      }));
      get().triggerToast(`User "${current?.name || userId}" status updated to ${nextStatus}.`);
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to update user status.', 'error');
    }
  },

  deleteUser: async (userId) => {
    if (String(userId) === String(get().currentAdminUserId)) {
      get().triggerToast('You cannot delete the currently signed-in administrator account.', 'error');
      return;
    }
    const userToDelete = get().users.find((u) => String(u.id) === String(userId));
    try {
      await adminApi.deleteUser(userId);
      set((state) => ({
        users: state.users.filter((u) => String(u.id) !== String(userId)),
      }));
      get().triggerToast(`User "${userToDelete?.name || userId}" has been removed from the platform.`);
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to delete user.', 'error');
    }
  },

  // ROLE MANAGEMENT ACTIONS (Connected to Laravel /api/v1/admin/roles)
  saveRole: async (roleData) => {
    const { editingRole, roles, users } = get();
    try {
      if (editingRole) {
        const previousName = editingRole.name;
        const res = await adminApi.updateRole(editingRole.id, {
          name: editingRole.isSystem ? editingRole.name : roleData.name.trim(),
          description: roleData.description.trim(),
          badgeColor: roleData.badgeColor || editingRole.badgeColor,
          permissions: roleData.permissions,
        });
        const saved = res?.data?.role;
        if (saved) {
          set({
            roles: roles.map((r) => (String(r.id) === String(editingRole.id) ? saved : r)),
            users: users.map((u) =>
              u.role === previousName
                ? { ...u, role: saved.name, permissions: saved.permissions }
                : u
            ),
            isRoleModalOpen: false,
            editingRole: null,
          });
          get().triggerToast(`Role "${saved.name}" and its permissions updated.`);
        }
        return { ok: true };
      }

      const res = await adminApi.createRole({
        name: roleData.name.trim(),
        description: roleData.description.trim(),
        badgeColor: roleData.badgeColor || 'bg-surface-highest text-secondary',
        permissions: roleData.permissions,
      });
      const created = res?.data?.role;
      if (created) {
        set({
          roles: [...roles, created],
          isRoleModalOpen: false,
          editingRole: null,
        });
        get().triggerToast(`Role "${created.name}" created.`);
      }
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to save role.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  deleteRole: async (roleId) => {
    const { roles } = get();
    const role = roles.find((r) => String(r.id) === String(roleId));
    try {
      await adminApi.deleteRole(roleId);
      set({
        roles: roles.filter((r) => String(r.id) !== String(roleId)),
      });
      get().triggerToast(`Custom role "${role?.name || roleId}" deleted.`);
      return { ok: true };
    } catch (err: any) {
      const errorMsg = err?.message || 'Unable to delete role.';
      return { ok: false, error: errorMsg };
    }
  },

  // REVIEW MODERATION ACTIONS
  updateReviewStatus: async (reviewId, status, note) => {
    try {
      const res = await serviceApi.moderateAdminReview(reviewId, status, note);
      const updated = res?.data?.review;
      if (updated) {
        set((state) => ({
          reviews: state.reviews.map((rev) =>
            String(rev.id) === String(reviewId) ? updated : rev
          ),
        }));
      }
      return { ok: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to moderate review.';
      get().triggerToast(msg, 'error');
      return { ok: false, error: msg };
    }
  },

  deleteReview: async (reviewId) => {
    try {
      await serviceApi.deleteAdminReview(reviewId);
      set((state) => ({
        reviews: state.reviews.filter((review) => String(review.id) !== String(reviewId)),
        isReviewDrawerOpen: String(state.selectedReviewId) === String(reviewId) ? false : state.isReviewDrawerOpen,
        selectedReviewId: String(state.selectedReviewId) === String(reviewId) ? null : state.selectedReviewId,
      }));
    } catch (err: any) {
      get().triggerToast(err?.message || 'Unable to delete review.', 'error');
    }
  },
}));
