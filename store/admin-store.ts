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
  UserRoleDefinition,
  RolePermissionMap,
  AdminSettings,
  AdminNotification,
  InventoryValuation,
  AdminReview,
  AdminReviewStatus,
  AdminShipment,
  AdminShipmentStatus,
} from '@/types';
import { STORE_CONFIG } from '@/lib/config/store-config';
import { INITIAL_PRODUCTS } from '@/lib/mock-data/admin/products';
import { INITIAL_CATEGORIES } from '@/lib/mock-data/admin/categories';
import { INITIAL_INVENTORY, INVENTORY_VALUATION, computeInventoryValuation } from '@/lib/mock-data/admin/inventory';
import { INITIAL_ORDERS } from '@/lib/mock-data/admin/orders';
import { INITIAL_RETURNS } from '@/lib/mock-data/admin/returns';
import { INITIAL_CUSTOMERS } from '@/lib/mock-data/admin/customers';
import { INITIAL_DISCOUNTS } from '@/lib/mock-data/admin/discounts';
import { INITIAL_SHIPMENTS } from '@/lib/mock-data/admin/shipping';
import { INITIAL_NOTIFICATIONS } from '@/lib/mock-data/admin/notifications';
import { ADMIN_KPIS } from '@/lib/mock-data/admin/kpis';
import { MOCK_ADMIN_REVIEWS } from '@/lib/mock-data/admin/reviews';
import { MOCK_ADMIN_USERS, USER_ROLES } from '@/lib/mock-data/admin/users';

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
  orders: Order[];
  products: Product[];
  categories: ProductCategory[];
  inventory: AdminInventoryItem[];
  inventoryValuation: InventoryValuation;
  customers: Customer[];
  discounts: Promotion[];
  returns: ReturnRequest[];
  shipments: AdminShipment[];
  notifications: AdminNotification[];
  reviews: AdminReview[];
  settings: AdminSettings;
  users: User[];
  roles: UserRoleDefinition[];
  currentAdminUserId: string;

  fetchDashboardData: () => Promise<void>;

  // Actions
  updateOrderStatus: (orderId: string, newStatus: string) => void;
  cancelOrder: (orderId: string, reason?: string) => void;
  addNewOrder: (newOrder: Order) => void;

  saveProduct: (productData: Partial<Product> & { title?: string }) => void;
  toggleProductStatus: (productId: string) => void;
  toggleProductFeatured: (productId: string) => void;
  toggleProductBestSeller: (productId: string) => void;
  deleteProduct: (productId: string) => void;

  saveCategory: (categoryData: Partial<ProductCategory>) => void;
  toggleCategoryStatus: (categoryId: string) => void;
  deleteCategory: (categoryId: string) => void;

  adjustProductStock: (productId: string, variantSize?: string, deltaQty?: number, reason?: string) => void;

  toggleDiscountStatus: (discountId: string) => void;
  addNewDiscount: (discount: Promotion) => void;
  saveDiscount: (discount: Promotion) => void;
  deleteDiscount: (discountId: string) => void;

  updateShipment: (
    shipmentId: string,
    updates: {
      carrier?: string;
      service?: string;
      trackingNumber?: string;
      estimatedDelivery?: string;
      status?: AdminShipmentStatus;
      note?: string;
    }
  ) => void;

  updateReturnStatus: (returnId: string, newStatus: string, actionNote?: string) => void;
  updateCustomerNotes: (customerId: string, notes: string) => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  updateSettings: (newSettings: Partial<AdminSettings>) => void;

  addUser: (userData: Partial<User> & { name: string; email: string; role: string }) => void;
  updateUser: (userId: string, updatedData: Partial<User>) => void;
  toggleUserStatus: (userId: string) => void;
  deleteUser: (userId: string) => void;

  saveRole: (roleData: {
    id?: string;
    name: string;
    description: string;
    badgeColor?: string;
    permissions: RolePermissionMap;
  }) => void;
  deleteRole: (roleId: string) => { ok: boolean; error?: string };

  updateReviewStatus: (reviewId: string, status: AdminReviewStatus, note?: string) => void;
  deleteReview: (reviewId: string) => void;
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
  orders: INITIAL_ORDERS,
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  inventory: INITIAL_INVENTORY,
  inventoryValuation: INVENTORY_VALUATION,
  customers: INITIAL_CUSTOMERS,
  discounts: INITIAL_DISCOUNTS,
  returns: INITIAL_RETURNS,
  shipments: INITIAL_SHIPMENTS,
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
        orders:
          ordersRes.status === 'fulfilled' && ordersRes.value?.data?.length
            ? ordersRes.value.data
            : state.orders,
        products:
          productsRes.status === 'fulfilled' && productsRes.value?.data?.length
            ? productsRes.value.data
            : state.products,
        inventory:
          inventoryRes.status === 'fulfilled' && inventoryRes.value?.data?.length
            ? inventoryRes.value.data
            : state.inventory,
        returns:
          returnsRes.status === 'fulfilled' && returnsRes.value?.data?.length
            ? returnsRes.value.data
            : state.returns,
        users:
          usersRes.status === 'fulfilled' && usersRes.value?.users && usersRes.value.users.length > 0
            ? usersRes.value.users
            : state.users,
        discounts:
          promosRes.status === 'fulfilled' && promosRes.value?.data?.length
            ? promosRes.value.data
            : state.discounts,
        customers:
          customersRes.status === 'fulfilled' && customersRes.value?.customers?.length
            ? customersRes.value.customers
            : state.customers,
        categories:
          categoriesRes.status === 'fulfilled' && categoriesRes.value?.data?.length
            ? categoriesRes.value.data
            : state.categories,
      }));
    } catch (err) {
      set({ isLoading: false });
      console.warn('Admin API fetch failed:', err);
    }
  },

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
    const { products, inventory, editingProduct } = get();
    if (editingProduct) {
      const updatedProduct: Product = { ...editingProduct, ...productData };
      const nextProducts = products.map((p) => (p.id === editingProduct.id ? updatedProduct : p));
      const existingInv = inventory.find((i) => i.id === editingProduct.id || i.productId === editingProduct.id);
      const syncedInv = buildInventoryItemFromProduct(updatedProduct, existingInv);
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
      get().triggerToast(`Product "${updatedProduct.title || updatedProduct.name}" updated successfully.`);
    } else {
      const { title: _title, ...restData } = productData;
      const resolvedName = productData.name || _title || 'New Product';
      const newProduct: Product = {
        ...restData,
        id: `prod-${Date.now()}`,
        name: resolvedName,
        title: _title || resolvedName,
        slug: resolvedName.toLowerCase().replace(/\s+/g, '-'),
        price: productData.price ?? 0,
        category: productData.category || 'all',
        images: productData.images || [],
        rating: 5.0,
        reviewsCount: 0,
        salesCount: 0,
      };
      const syncedInv = buildInventoryItemFromProduct(newProduct);
      const nextInventory = [syncedInv, ...inventory];

      set({
        products: [newProduct, ...products],
        inventory: nextInventory,
        inventoryValuation: computeInventoryValuation(nextInventory),
        isProductModalOpen: false,
        editingProduct: null,
      });
      get().triggerToast(`New product "${newProduct.title || newProduct.name}" added to catalog.`);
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

  toggleProductFeatured: (productId) => {
    set((state) => ({
      products: state.products.map((p) =>
        p.id === productId ? { ...p, isFeatured: !p.isFeatured } : p
      ),
    }));
    get().triggerToast('Featured status updated.');
  },

  toggleProductBestSeller: (productId) => {
    set((state) => ({
      products: state.products.map((p) =>
        p.id === productId ? { ...p, isBestSeller: !p.isBestSeller } : p
      ),
    }));
    get().triggerToast('Best seller status updated.');
  },

  deleteProduct: (productId) => {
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
    get().triggerToast('Product removed from catalog.');
  },

  // CATEGORY ACTIONS
  saveCategory: (categoryData) => {
    const { editingCategory, categories } = get();
    if (editingCategory) {
      set({
        categories: categories.map((c) =>
          c.id === editingCategory.id ? { ...c, ...categoryData } : c
        ),
        isCategoryModalOpen: false,
        editingCategory: null,
      });
      get().triggerToast(`Category "${categoryData.name || editingCategory.name}" updated.`);
    } else {
      const newCategory: ProductCategory = {
        id: categoryData.id || categoryData.slug || `cat-${Date.now()}`,
        name: categoryData.name || 'New Category',
        slug: categoryData.slug || `category-${Date.now()}`,
        parentCategory: categoryData.parentCategory,
        description: categoryData.description || '',
        image: categoryData.image || '',
        productCount: 0,
        status: categoryData.status || 'Active',
        featured: categoryData.featured ?? true,
        subcategories: categoryData.subcategories || [],
      };
      set({
        categories: [newCategory, ...categories],
        isCategoryModalOpen: false,
        editingCategory: null,
      });
      get().triggerToast(`Category "${newCategory.name}" created.`);
    }
  },

  toggleCategoryStatus: (categoryId) => {
    set((state) => ({
      categories: state.categories.map((c) => {
        if (c.id === categoryId) {
          const nextStatus = (c.status || 'Active') === 'Active' ? 'Inactive' : 'Active';
          return { ...c, status: nextStatus };
        }
        return c;
      }),
    }));
    get().triggerToast('Category status updated.');
  },

  deleteCategory: (categoryId) => {
    set((state) => ({
      categories: state.categories.filter((c) => c.id !== categoryId),
    }));
    get().triggerToast('Category deleted.');
  },

  // INVENTORY ACTIONS (synchronized with products & valuation)
  adjustProductStock: (productId, variantSize, deltaQty = 0, reason = 'Manual Stock Adjustment') => {
    set((state) => {
      let targetProductId = productId;
      let updatedVariantMap: Record<string, { stock: number; available: number }> = {};
      let updatedTotalStock = 0;

      const nextInventory = state.inventory.map((item) => {
        if (item.id === productId || item.productId === productId || item.sku === productId) {
          targetProductId = item.productId || item.id;
          const updatedVariants = item.variants.map((v) => {
            if (v.size === variantSize || !variantSize) {
              const newStock = Math.max(0, v.stock + deltaQty);
              const newAvail = Math.max(0, newStock - (v.reserved ?? 0));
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
      });

      const nextProducts = state.products.map((p) => {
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
    get().triggerToast('Discount status updated.');
  },

  addNewDiscount: (discount) => {
    set((state) => ({
      discounts: [discount, ...state.discounts],
    }));
    get().triggerToast(`Discount code ${discount.code} created.`);
  },

  saveDiscount: (discount) => {
    const { editingDiscount, discounts } = get();
    if (editingDiscount) {
      set({
        discounts: discounts.map((d) => (d.id === editingDiscount.id ? { ...d, ...discount } : d)),
        isNewDiscountModalOpen: false,
        editingDiscount: null,
      });
      get().triggerToast(`Discount code ${discount.code} updated.`);
    } else {
      set({
        discounts: [discount, ...discounts],
        isNewDiscountModalOpen: false,
        editingDiscount: null,
      });
      get().triggerToast(`Discount code ${discount.code} created.`);
    }
  },

  deleteDiscount: (discountId) => {
    const target = get().discounts.find((d) => d.id === discountId);
    set((state) => ({
      discounts: state.discounts.filter((d) => d.id !== discountId),
    }));
    get().triggerToast(`Discount ${target?.code || discountId} deleted.`);
  },

  // SHIPPING ACTIONS
  updateShipment: (shipmentId, updates) => {
    const timestamp = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    set((state) => ({
      shipments: state.shipments.map((shp) => {
        if (shp.id !== shipmentId) return shp;
        const nextStatus = updates.status || shp.status;
        const statusChanged = updates.status && updates.status !== shp.status;
        const nextMilestones = statusChanged
          ? [
              ...shp.milestones,
              {
                id: `ms-${Date.now()}`,
                status: nextStatus,
                location: shp.destination,
                timestamp,
                note: updates.note || `Status updated to ${nextStatus}`,
              },
            ]
          : shp.milestones;

        return {
          ...shp,
          carrier: updates.carrier ?? shp.carrier,
          service: updates.service ?? shp.service,
          trackingNumber: updates.trackingNumber ?? shp.trackingNumber,
          estimatedDelivery: updates.estimatedDelivery ?? shp.estimatedDelivery,
          status: nextStatus,
          milestones: nextMilestones,
        };
      }),
    }));
    get().triggerToast(`Shipment ${shipmentId} updated.`);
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
      lastActive: 'Not yet active',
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
    if (userId === get().currentAdminUserId) {
      get().triggerToast('You cannot deactivate the currently signed-in administrator account.', 'error');
      return;
    }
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
    if (userId === get().currentAdminUserId) {
      get().triggerToast('You cannot delete the currently signed-in administrator account.', 'error');
      return;
    }
    const userToDelete = get().users.find((u) => u.id === userId);
    set((state) => ({
      users: state.users.filter((u) => u.id !== userId),
    }));
    get().triggerToast(`User "${userToDelete?.name || userId}" has been removed from the platform.`);
  },

  // ROLE MANAGEMENT ACTIONS
  saveRole: (roleData) => {
    const { editingRole, roles, users } = get();
    if (editingRole) {
      const previousName = editingRole.name;
      const nextName = editingRole.isSystem ? editingRole.name : roleData.name.trim();
      set({
        roles: roles.map((r) =>
          r.id === editingRole.id
            ? {
                ...r,
                name: nextName,
                description: roleData.description.trim(),
                badgeColor: roleData.badgeColor || r.badgeColor,
                permissions: roleData.permissions,
              }
            : r
        ),
        users: users.map((u) =>
          u.role === previousName
            ? { ...u, role: nextName, permissions: roleData.permissions }
            : u
        ),
        isRoleModalOpen: false,
        editingRole: null,
      });
      get().triggerToast(`Role "${nextName}" and its permissions updated.`);
    } else {
      const newRole: UserRoleDefinition = {
        id: `role-${Date.now()}`,
        name: roleData.name.trim(),
        description: roleData.description.trim(),
        badgeColor: roleData.badgeColor || 'bg-surface-highest text-secondary',
        isSystem: false,
        permissions: roleData.permissions,
      };
      set({
        roles: [...roles, newRole],
        isRoleModalOpen: false,
        editingRole: null,
      });
      get().triggerToast(`Role "${newRole.name}" created.`);
    }
  },

  deleteRole: (roleId) => {
    const { roles, users } = get();
    const role = roles.find((r) => r.id === roleId);
    if (!role) {
      return { ok: false, error: 'Role not found.' };
    }
    if (role.isSystem) {
      return { ok: false, error: 'Essential system roles cannot be deleted.' };
    }
    const assignedCount = users.filter((u) => u.role === role.name).length;
    if (assignedCount > 0) {
      return {
        ok: false,
        error: `Cannot delete "${role.name}" while ${assignedCount} user${assignedCount === 1 ? ' is' : 's are'} assigned to it. Reassign those users first.`,
      };
    }
    set({
      roles: roles.filter((r) => r.id !== roleId),
    });
    get().triggerToast(`Custom role "${role.name}" deleted.`);
    return { ok: true };
  },

  // REVIEW MODERATION ACTIONS (no toast notifications per Phase 4 requirements)
  updateReviewStatus: (reviewId, status, note) => {
    const timestamp = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const actionLabel =
      status === 'Published'
        ? 'Approved & Published'
        : status === 'Rejected'
          ? 'Rejected'
          : 'Restored to Pending';

    set((state) => ({
      reviews: state.reviews.map((review) => {
        if (review.id !== reviewId) return review;
        const entry = {
          action: actionLabel,
          timestamp,
          ...(note ? { note } : {}),
        };
        return {
          ...review,
          status,
          moderationHistory: [entry, ...(review.moderationHistory || [])],
        };
      }),
    }));
  },

  deleteReview: (reviewId) => {
    set((state) => ({
      reviews: state.reviews.filter((review) => review.id !== reviewId),
      isReviewDrawerOpen: state.selectedReviewId === reviewId ? false : state.isReviewDrawerOpen,
      selectedReviewId: state.selectedReviewId === reviewId ? null : state.selectedReviewId,
    }));
  },
}));
