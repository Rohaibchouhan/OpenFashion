# TypeScript Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the entire Next.js frontend application (116 files across app router, components, hooks, stores, APIs, validations, and mock data) from JavaScript to strict TypeScript with complete type safety and passing production builds.

**Architecture:** Incrementally adopt TypeScript from the bottom of the dependency tree upward:
1. Environment & configuration setup (`typescript`, `@types/*`, `tsconfig.json`).
2. Domain type declarations (`types/`).
3. Core utilities, validations, and API clients (`lib/utils`, `lib/validations`, `lib/api`, `lib/mock-data`).
4. State stores and custom hooks (`store/`, `hooks/`).
5. Shared UI and layout components (`components/common`, `components/layout`, `components/products`, `components/cart`, `components/home`, `components/admin`).
6. Next.js App Router layouts and pages (`app/*`).
7. Full build and typecheck verification (`tsc --noEmit` and `npm run build`).

**Tech Stack:** Next.js 14 (App Router), React 18, TypeScript 5.x, Zustand 5.x, Zod 4.x, Tailwind CSS, Lucide React.

**Spec:** Convert all 116 `.js` files in the Next.js frontend into typed `.ts` / `.tsx` files without breaking existing UI behavior, component props, API client contracts, or state store actions.

---

## Global Constraints

- Must retain absolute path alias `@/*` resolving to root `./*`.
- Must enable strict TypeScript mode (`"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true`).
- No `any` type usage where domain types are known; explicit domain interfaces for Products, Cart, Orders, Admin, and Users.
- All client components must retain `'use client';` directive at the top.
- Next.js dynamic route params must use standard Next.js typing (`{ params: { slug: string } }` or `{ params: { id: string } }`).
- Build verification: `npm run build` must complete with exit code 0.

---

## Review Focus

1. **Zustand store typing**: State setters, getters, and persist middleware in `store/cart-store.ts` and `store/admin-store.ts` must maintain typed state and action signatures.
2. **Next.js App Router dynamic route params**: `app/products/[slug]`, `app/categories/[slug]`, `app/admin/returns/[id]`, and `app/admin/users/[id]` must type Page props accurately for Next.js 14.
3. **Optional chaining and null safety**: Mock and API data handling (e.g. `product.colors?.length`, `variants?.[0]`) must handle possible undefined values without runtime crashes.
4. **Form validations**: Zod schemas in `lib/validations/schemas.ts` must infer input and output types (`z.infer<typeof ...>`) consumed by `react-hook-form`.
5. **Config & Environment**: Transition from `jsconfig.json` to `tsconfig.json` without breaking Tailwind or path aliases.

---

## Codebase Audit Summary: Where JavaScript is Used

The project contains **116 JavaScript files** in the frontend, categorized as follows:

| Category | Count | Directory | Primary Role |
| :--- | :--- | :--- | :--- |
| **Config** | 4 | Root (`jsconfig.json`, `next.config.js`, `tailwind.config.js`, `postcss.config.js`) | Compiler, bundler, and styling configs |
| **App Router** | 46 | `app/` | 23 Admin pages/layouts, 21 Storefront pages, Root layout & home |
| **Components** | 35 | `components/` | 11 Admin modals & layout, 24 Storefront components |
| **Hooks** | 3 | `hooks/` | `use-cart.js`, `use-products.js`, `use-wishlist.js` |
| **Stores** | 6 | `store/` | Zustand stores: `admin`, `cart`, `catalog`, `quickview`, `toast`, `wishlist` |
| **API & Lib** | 26 | `lib/` | 7 API clients, 1 Validation schema, 1 Formatter, 17 Mock data files |
| **Backend (Laravel)** | 2 | `backend/resources/js/` | Laravel Vite stubs (`app.js`, `bootstrap.js`) |

---

### Task 1: TypeScript Environment & Scaffolding

**Files:**
- Create: `tsconfig.json`
- Create: `next-env.d.ts`
- Modify: `package.json`
- Delete: `jsconfig.json`
- Rename/Modify: `tailwind.config.js` -> `tailwind.config.ts`

**Interfaces:**
- Consumes: npm dependencies
- Produces: TypeScript compiler configuration with strict mode and path alias `@/*`

- [x] **Step 1: Install TypeScript dependencies**
Run:
```bash
npm install --save-dev typescript @types/react @types/react-dom @types/node
```

- [x] **Step 2: Create `tsconfig.json`**
Configure strict typechecking, Next.js plugin, JSX preserve, and path aliases:
```json
{
  "compilerOptions": {
    "target": "es2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", ".next", "backend"]
}
```

- [x] **Step 3: Remove `jsconfig.json` and convert `tailwind.config.js` to TypeScript**
Delete `jsconfig.json`. Add `import type { Config } from 'tailwindcss'` to `tailwind.config.ts`.

- [x] **Step 4: Verify initial setup**
Run: `npx tsc --noEmit`
Expected: Passes or reports missing types for JS files.

---

### Task 2: Domain Type Definitions (`types/`)

**Files:**
- Create: `types/product.ts`
- Create: `types/cart.ts`
- Create: `types/order.ts`
- Create: `types/user.ts`
- Create: `types/admin.ts`
- Create: `types/api.ts`
- Create: `types/index.ts`

**Interfaces:**
- Consumes: None (base types)
- Produces: Exported TypeScript interfaces and types for all entities:
  - `Product`, `ProductVariant`, `ProductColor`, `ProductCategory`, `ProductFilterState`
  - `CartItem`, `AppliedPromo`, `CartState`, `SavedItem`
  - `Order`, `OrderItem`, `OrderStatus`, `PaymentStatus`, `ShippingMethod`
  - `User`, `Customer`, `UserRole`, `UserStatus`
  - `AdminKPIs`, `InventoryItem`, `ReturnRequest`, `Promotion`, `AdminSettings`
  - `ApiResponse<T>`, `PaginatedResponse<T>`, `ApiError`

- [x] **Step 1: Create `types/product.ts` and `types/cart.ts`**
Define interfaces matching existing product schema and cart attributes.

- [x] **Step 2: Create `types/order.ts` and `types/user.ts`**
Define customer, user management, order timeline, and address types.

- [x] **Step 3: Create `types/admin.ts` and `types/api.ts`**
Define inventory items, returns, KPIs, settings, and standardized API envelopes.

- [x] **Step 4: Create `types/index.ts`**
Re-export all domain types for unified imports (`import { Product, CartItem } from '@/types'`).

---

### Task 3: Core Libs, Utilities, Validations & Mock Data (`lib/`)

**Files:**
- Convert: `lib/utils/format.js` -> `lib/utils/format.ts`
- Convert: `lib/validations/schemas.js` -> `lib/validations/schemas.ts`
- Convert: `lib/api/client.js` -> `lib/api/client.ts`
- Convert: `lib/api/auth.js` -> `lib/api/auth.ts`
- Convert: `lib/api/cart.js` -> `lib/api/cart.ts`
- Convert: `lib/api/checkout.js` -> `lib/api/checkout.ts`
- Convert: `lib/api/products.js` -> `lib/api/products.ts`
- Convert: `lib/api/admin.js` -> `lib/api/admin.ts`
- Convert: `lib/api/index.js` -> `lib/api/index.ts`
- Convert: 17 files in `lib/mock-data/` (`categories.ts`, `products.ts`, `promotions.ts`, `user.ts`, and admin mock data files)

**Interfaces:**
- Consumes: `types/*`
- Produces:
  - Type-safe formatting utilities: `formatCurrency(val: number): string`, `formatDate(date: string | Date): string`
  - Strongly typed Zod inferred types: `CheckoutFormData`, `LoginFormData`, `RegisterFormData`, `ContactFormData`, `TrackOrderFormData`
  - Strongly typed `ApiClient` with generic request method: `request<T>(endpoint: string, options?: RequestOptions): Promise<T>`
  - Typed mock data matching `Product[]`, `Category[]`, `Order[]`, etc.

- [x] **Step 1: Convert `lib/utils/format.ts` and `lib/validations/schemas.ts`**
Add TypeScript types and export `z.infer` types.

- [x] **Step 2: Convert `lib/api/*.ts`**
Type API client methods, query params, headers, and payload returns with generic return types.

- [x] **Step 3: Convert `lib/mock-data/**/*.ts`**
Annotate mock arrays with corresponding domain types (`Product[]`, `Category[]`, `AdminOrder[]`, etc.).

- [x] **Step 4: Verify Lib Types**
Run: `npx tsc --noEmit`
Expected: No type errors in `lib/`.

---

### Task 4: State Management (`store/`) & Custom Hooks (`hooks/`)

**Files:**
- Convert: `store/toast-store.js` -> `store/toast-store.ts`
- Convert: `store/quickview-store.js` -> `store/quickview-store.ts`
- Convert: `store/wishlist-store.js` -> `store/wishlist-store.ts`
- Convert: `store/catalog-store.js` -> `store/catalog-store.ts`
- Convert: `store/cart-store.js` -> `store/cart-store.ts`
- Convert: `store/admin-store.js` -> `store/admin-store.ts`
- Convert: `hooks/use-cart.js` -> `hooks/use-cart.ts`
- Convert: `hooks/use-products.js` -> `hooks/use-products.ts`
- Convert: `hooks/use-wishlist.js` -> `hooks/use-wishlist.ts`

**Interfaces:**
- Consumes: `types/*`, `lib/api/*`
- Produces:
  - Strongly typed Zustand stores (`ToastStore`, `QuickViewStore`, `WishlistStore`, `CatalogStore`, `CartStore`, `AdminStore`)
  - Strongly typed hooks (`useCart()`, `useProducts()`, `useWishlist()`)

- [x] **Step 1: Convert simple stores (`toast-store.ts`, `quickview-store.ts`, `wishlist-store.ts`, `catalog-store.ts`)**
Type state interfaces, action signatures, and create Zustand stores with proper generics `create<StoreState>()(...)`.

- [x] **Step 2: Convert `cart-store.ts` and `hooks/use-cart.ts`**
Type `CartStore` including `persist` middleware typing, computed getters (`getSubtotal`, `getTotal`), promo code application, and `useCart` hook return type.

- [x] **Step 3: Convert `admin-store.ts`**
Type all admin domain data arrays (`orders`, `products`, `customers`, `inventory`, `returns`, `users`, `discounts`, `kpis`), modals state, and mutation actions.

- [x] **Step 4: Convert remaining hooks (`use-products.ts`, `use-wishlist.ts`)**
Type hook arguments, state returns, and effect callbacks.

- [x] **Step 5: Verify Store & Hook Types**
Run: `npx tsc --noEmit`
Expected: Zero type errors in `store/` and `hooks/`.

---

### Task 5: Storefront UI Components (`components/`)

**Files:**
- Convert: `components/common/` (`Breadcrumbs.tsx`, `QuickViewModal.tsx`, `SizeGuideModal.tsx`, `ToastContainer.tsx`)
- Convert: `components/layout/` (`AnnouncementBar.tsx`, `Footer.tsx`, `Header.tsx`, `MobileNavigation.tsx`, `SearchOverlay.tsx`, `StoreLayoutWrapper.tsx`)
- Convert: `components/products/` (`PriceDisplay.tsx`, `ProductCard.tsx`, `ProductFilters.tsx`, `ProductGrid.tsx`, `WishlistButton.tsx`)
- Convert: `components/cart/CartDrawer.tsx`
- Convert: `components/home/` (8 section components: `HeroCarousel.tsx`, `CollectionsSection.tsx`, `GenderCampaignsSection.tsx`, `ProductShowcase.tsx`, `SeasonalPromoSection.tsx`, `TestimonialsSection.tsx`, `WhyChooseVelora.tsx`, `NewsletterSection.tsx`)

**Interfaces:**
- Consumes: `types/*`, `store/*`, `hooks/*`
- Produces: Typed React functional components with `React.FC<Props>` or `(props: Props)`

- [x] **Step 1: Convert common and layout components**
Define prop interfaces for modals, headers, navigation, footer, breadcrumbs, and toast containers.

- [x] **Step 2: Convert product components and cart drawer**
Type `ProductCardProps { product: Product; className?: string }`, `ProductFiltersProps`, `ProductGridProps`, and `CartDrawer`.

- [x] **Step 3: Convert homepage section components**
Type carousel props, campaign cards, showcase grids, and newsletter subscription forms.

- [x] **Step 4: Verify Storefront Component Types**
Run: `npx tsc --noEmit`
Expected: Zero type errors in storefront components.

---

### Task 6: Admin UI Components (`components/admin/`)

**Files:**
- Convert: `components/admin/layout/` (`AdminHeader.tsx`, `AdminSidebar.tsx`, `AdminToastContainer.tsx`)
- Convert: `components/admin/modals/` (8 modal/drawer components: `CommandPaletteModal.tsx`, `CustomerModal.tsx`, `NewDiscountModal.tsx`, `NewOrderModal.tsx`, `NewTransferModal.tsx`, `OrderDrawer.tsx`, `ProductModal.tsx`, `UserModal.tsx`)

**Interfaces:**
- Consumes: `types/admin.ts`, `store/admin-store.ts`
- Produces: Fully typed Admin components with modal callbacks and form payloads

- [x] **Step 1: Convert Admin layout components (`AdminHeader.tsx`, `AdminSidebar.tsx`, `AdminToastContainer.tsx`)**
Type collapse toggles, search handlers, notification dropdowns, and admin badge statuses.

- [x] **Step 2: Convert Admin modals and drawers**
Type form fields, product editor state, order detail drawer props, user management modal, customer notes modal, and discount creator.

- [x] **Step 3: Verify Admin Component Types**
Run: `npx tsc --noEmit`
Expected: Zero type errors in `components/admin/`.

---

### Task 7: App Router Pages & Layouts (`app/`)

**Files:**
- Convert: Root `app/layout.js` -> `app/layout.tsx`, `app/page.js` -> `app/page.tsx`
- Convert: 21 Storefront pages:
  - `app/about/page.tsx`, `app/account/page.tsx`, `app/cart/page.tsx`
  - `app/categories/[slug]/page.tsx`
  - `app/checkout/page.tsx`, `app/contact/page.tsx`, `app/faq/page.tsx`, `app/login/page.tsx`
  - `app/order-confirmation/page.tsx`, `app/privacy/page.tsx`
  - `app/products/[slug]/page.tsx`
  - `app/register/page.tsx`, `app/returns/page.tsx`, `app/search/page.tsx`
  - `app/shipping-policy/page.tsx`, `app/shop/page.tsx`, `app/terms/page.tsx`
  - `app/track-order/page.tsx`, `app/wishlist/page.tsx`
- Convert: 24 Admin pages & layout:
  - `app/admin/layout.tsx`, `app/admin/page.tsx`
  - `app/admin/analytics/page.tsx`, `app/admin/categories/page.tsx`, `app/admin/customers/page.tsx`
  - `app/admin/discounts/page.tsx`, `app/admin/inventory/page.tsx`, `app/admin/marketing/page.tsx`
  - `app/admin/notifications/page.tsx`, `app/admin/orders/page.tsx`, `app/admin/products/page.tsx`
  - `app/admin/returns/page.tsx`, `app/admin/returns/[id]/page.tsx`, `app/admin/reviews/page.tsx`
  - `app/admin/sales/page.tsx`, `app/admin/settings/page.tsx`, `app/admin/shipping/page.tsx`
  - `app/admin/staff/page.tsx`, `app/admin/stores/page.tsx`, `app/admin/suppliers/page.tsx`
  - `app/admin/transfers/page.tsx`, `app/admin/users/page.tsx`, `app/admin/users/[id]/page.tsx`
  - `app/admin/vip/page.tsx`

**Interfaces:**
- Consumes: Next.js App Router route interfaces (`{ params: { slug: string } }`, `{ searchParams: { [key: string]: string | string[] | undefined } }`)
- Produces: Type-checked App Router pages and metadata

- [x] **Step 1: Convert Root layout and home page**
Type metadata object, root HTML/body children props `({ children }: { children: React.ReactNode })`.

- [x] **Step 2: Convert customer-facing pages (catalog, product detail, checkout, auth)**
Type route params for `products/[slug]` and `categories/[slug]`, react-hook-form bindings, and checkout submission.

- [x] **Step 3: Convert admin layout and all admin sub-pages**
Type admin tab navigation, route parameters for `returns/[id]` and `users/[id]`, and data table filter inputs.

- [x] **Step 4: Verify App Router Types**
Run: `npx tsc --noEmit`
Expected: Zero type errors in `app/`.

---

### Task 8: Verification & Production Build Validation

**Files:**
- Inspect: All migrated files
- Verify: Full project type integrity and Next.js production build

- [x] **Step 1: Verify clean JS removal**
Confirm that no unwanted `.js` / `.jsx` files remain in `app/`, `components/`, `hooks/`, `lib/`, `store/`.

- [x] **Step 2: Run complete type check**
Run:
```bash
npx tsc --noEmit
```
Expected: Exit code 0, 0 errors found.

- [x] **Step 3: Run Next.js production build**
Run:
```bash
npm run build
```
Expected: Successful compile and static/dynamic route generation with exit code 0.
