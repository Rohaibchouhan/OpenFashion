# Phase 12 – Analytics Metric Definitions

- **Timezone:** All date boundaries use `config('app.timezone', 'UTC')` (returned in `timezone` field).
- **Money Precision:** All SQL aggregations use integer cents (`ROUND(amount * 100)`) and convert to 2-decimal dollars only on output.
- **Gross Sales (`totalSales`):** Sum of `orders.total_amount` for orders in the period where `status NOT IN ('Cancelled', 'Failed')` and `payment_status IN ('Paid', 'Partially Refunded', 'Refunded')`.
- **Net Revenue (`netRevenue`):** `max(0, totalSales - refundedAmount)`, where `refundedAmount` is the sum of `orders.refunded_amount` for those paid orders.
- **Average Order Value (`averageOrderValue`):** `totalSales / paidOrderCount` (or `0.00` when `paidOrderCount === 0`).
- **Previous Period Comparison (`growthPercent`):** Compares `totalSales` against the immediately preceding equivalent-duration window.
- **Payment Method Split:** Sum of `payments.amount` where `payments.status = 'successful'` (excluding failed/pending/duplicate attempts), grouped by `COALESCE(NULLIF(payment_method_type, ''), provider)`.
- **Returning Customers:** Distinct `user_id` values with `>= 2` orders where `status NOT IN ('Cancelled', 'Failed')`.
- **Inventory Metrics:** Directly aggregated from `inventory` (`low_stock`, `critical_stock`, `out_of_stock`) and `product_variants` (`stock`, `reserved_stock`, `damaged_stock`).
