# Phase 12 – Admin Analytics API

## Endpoints (`/api/v1/admin/analytics/*`)

All endpoints require `auth:sanctum`, `admin`, and `permission:analytics.view,dashboard.view`.

| Method | Route | Controller | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/analytics/overview` | `AdminAnalyticsV1Controller@overview` | Combined sales, orders, products, customers, inventory, and returns telemetry |
| `GET` | `/api/v1/admin/analytics/sales` | `AdminAnalyticsV1Controller@sales` | Gross/net sales, AOV, previous-period comparison, daily/weekly/monthly time series |
| `GET` | `/api/v1/admin/analytics/orders` | `AdminAnalyticsV1Controller@orders` | Order status counts, verified payment method split, regional revenue |
| `GET` | `/api/v1/admin/analytics/products` | `AdminAnalyticsV1Controller@products` | Best-selling products, lowest-selling products, category sales performance |
| `GET` | `/api/v1/admin/analytics/customers` | `AdminAnalyticsV1Controller@customers` | Total, new, and returning customers + registration series |
| `GET` | `/api/v1/admin/analytics/inventory` | `AdminAnalyticsV1Controller@inventory` | Authoritative `inventory` & `product_variants` stock/alert counts |

## Supported Filters
- `period`: `today`, `7d`, `30d`, `90d`, `this_month`, `prev_month`, `this_year`, `quarter`, `ytd`, `custom`
- `date_from`, `date_to` (for `custom`)
- `granularity`: `daily`, `weekly`, `monthly` (for sales series)
