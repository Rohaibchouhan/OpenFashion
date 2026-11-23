# VELORA Fashion E-Commerce Backend

A robust, secure, and scalable RESTful backend API built with **Laravel 12** and **PHP 8.2** for the VELORA luxury fashion platform (men's, women's, footwear, and accessories).

---

## 1. Architecture Highlights

- **Framework**: Laravel 12 (PHP 8.2+)
- **Database**: **MySQL** (`velora` on `127.0.0.1:3306`, configured and running) / SQLite fallback
- **Authentication**: Laravel Sanctum API Bearer Tokens with Role-Based Access Control (RBAC)
- **Variation & SKU Engine**: Full multi-variant support:
  - Products without variations
  - Products with color only
  - Products with size only
  - Products with both color and size
  - Each variant maintains its own unique SKU, price, original price, stock, and status.
- **Inventory Concurrency & Overselling Prevention**:
  - Uses pessimistic database locking (`lockForUpdate()`) inside atomic `DB::transaction()` during order placement.
  - Complete stock movement audit trails (`inventory_movements`) tracking additions, deductions, adjustments, and return restocking.
- **Server-Side Financial Integrity**:
  - Cart subtotals, promo code threshold rules, discount limits, shipping tiers, and taxes are strictly calculated and validated server-side.
- **Security & Data Privacy**:
  - Passwords hashed using bcrypt (12 rounds).
  - No raw credit card or CVV details are ever stored.
  - Granular RBAC (`admin` middleware) protecting administrative routes.

---

## 2. Quick Start Guide

### Prerequisites
- PHP 8.2+ with `pdo_sqlite` or `pdo_mysql`, `mbstring`, `openssl`, `bcmath`, `curl`, `fileinfo`
- Composer 2.x

### Installation & Launch

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Environment Configuration**:
   The `.env` file is pre-configured with SQLite:
   ```env
   DB_CONNECTION=sqlite
   DB_DATABASE=database/database.sqlite
   ```

3. **Run Migrations & Seeders**:
   ```bash
   php artisan migrate:fresh --seed
   ```
   *Seeds the full catalog: 32 luxury products, 153 variations with unique SKUs and stock, categories, default promotions, admin & customer users, and sample orders.*

4. **Start the API Server**:
   ```bash
   php artisan serve --port=8000
   ```
   The API will be live at `http://localhost:8000/api`.

---

## 3. Seeded Accounts

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@velora.com` | `password123` | Full access across all atelier modules |
| **Store Admin** | `manager@velora.com` | `password123` | Products, inventory, orders, returns |
| **Customer (Elena Vance)** | `elena.vance@example.com` | `password123` | Storefront shopping, order history, profile |

---

## 4. Switching to MySQL

To use MySQL instead of SQLite:
1. Ensure your MySQL server (e.g. XAMPP) is running on port 3306.
2. Update `backend/.env`:
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=velora
   DB_USERNAME=root
   DB_PASSWORD=
   ```
3. Run migrations and seed:
   ```bash
   php artisan migrate --seed
   ```

---

## 5. Automated Testing

Run the automated test suite verifying 100% pass rate:
```bash
cd backend
php artisan test
```

### Verified Test Coverage:
- `AuthTest`: Registration, login token issuance, profile retrieval, invalid credentials rejection.
- `CatalogAndVariantsTest`: Product catalog filtering, variation matrix retrieval, category tree.
- `CartAndPromotionsTest`: Adding variants to bag, server-side totals calculation, promo thresholds.
- `CheckoutAndInventoryTest`: Atomic order submission, variant stock decrement, overselling prevention, cancellation and automatic restocking.
- `AdminSecurityTest`: Unauthenticated (401) and unauthorized customer (403) access blocks to `/api/admin/*`.

---

## 6. API Documentation

- **OpenAPI 3.0 Specification**: [`backend/docs/openapi.yaml`](file:///d:/Laravel/fashion%20e-commerce/backend/docs/openapi.yaml)
- **Frontend Integration Guide**: [`backend/docs/FRONTEND_INTEGRATION.md`](file:///d:/Laravel/fashion%20e-commerce/backend/docs/FRONTEND_INTEGRATION.md)
