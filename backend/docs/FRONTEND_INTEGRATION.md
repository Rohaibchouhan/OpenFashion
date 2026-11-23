# VELORA — Frontend Integration Guide

This guide describes how the Next.js storefront and admin frontend connects to the VELORA Laravel REST API.

---

## 1. Environment Setup

Create or update `.env.local` in your Next.js root directory:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

---

## 2. API Service Layer

The frontend includes a pre-built API layer in `lib/api/`:

```
lib/api/
├── client.js       # Base Fetch client with session tokens and bearer headers
├── auth.js         # Authentication, registration, profiles, addresses
├── products.js     # Catalog filtering, product details, reviews
├── cart.js         # Shopping bag operations, promo codes, server totals
├── checkout.js     # Checkout order placement, tracking, customer returns
├── admin.js        # Admin dashboard KPIs, products, inventory, orders, returns, users
└── index.js        # Unified export barrel
```

---

## 3. Authentication & Sessions

### Bearer Token Header
Send the token received from `/auth/login` or `/auth/register` in the `Authorization` header:
```http
Authorization: Bearer <sanctum_token>
```
The `lib/api/client.js` automatically manages and injects this token from `localStorage.getItem('velora_token')`.

### Guest Cart Session Token
To allow anonymous shoppers to add items to their shopping bag before signing in, send:
```http
X-Session-Token: <unique_guest_token>
```
When the user subsequently logs in or registers, the guest cart is automatically merged into their customer account on the backend.

---

## 4. Key Integration Flows

### A. Fetching Products with Variants
```javascript
import { productsApi } from '@/lib/api';

// Fetch men's collection
const response = await productsApi.getProducts({ category: 'men', page: 1 });
console.log(response.data); // Array of transformed products

// Fetch single product with all color and size variants
const detail = await productsApi.getProduct('prod-01');
console.log(detail.product.variants); // [{ sku: 'VEL-CT-CAM-S', color: 'Camel', size: '46 / S', stock: 5, ... }]
```

### B. Shopping Bag & Server-Side Price Calculation
```javascript
import { cartApi } from '@/lib/api';

// Add variant
await cartApi.addItem('prod-01', 'Camel', '48 / M', 1);

// Apply promotional code
const promoRes = await cartApi.applyPromo('VELORA15');
console.log(promoRes.cart.discount); // Server calculated discount
console.log(promoRes.cart.total);    // Server calculated grand total
```

### C. Atomic Checkout Placement
```javascript
import { checkoutApi } from '@/lib/api';

const orderResult = await checkoutApi.processCheckout({
  fullName: 'Elena Vance',
  email: 'elena.vance@example.com',
  street: '742 Evergreen Terrace, Apt 4B',
  city: 'New York',
  state: 'NY',
  postalCode: '10001',
  country: 'United States',
  shippingMethod: 'standard', // or 'express'
  paymentMethod: 'card',      // 'card' or 'cod'
});

console.log(orderResult.order.orderNumber); // 'VEL-8942'
```

### D. Admin Atelier Operations
```javascript
import { adminApi } from '@/lib/api';

// Operational KPIs
const { kpis, recentOrders } = await adminApi.getOverview();

// Adjust variant stock with audit trail
await adminApi.adjustStock(12, 25, 'Physical stock count verified in Milan warehouse');

// Update return status with garment restocking
await adminApi.updateReturnStatus('RET-1092', 'Approved & Refunded', 'Passed quality inspection', true);
```

---

## 5. Standard API Response Shapes

### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": { ... }
}
```

### Validation Error Response (HTTP 422)
```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": {
    "email": ["The email has already been taken."]
  }
}
```

### Unauthorized Error Response (HTTP 401 / 403)
```json
{
  "success": false,
  "message": "Unauthorized: administrative privileges required."
}
```
