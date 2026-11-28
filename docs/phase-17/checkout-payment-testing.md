# Phase 17: Checkout & Payment Testing

## 1. Multi-Step Checkout Flow (`/checkout`)
Completed all 5 checkout steps in Chrome DevTools MCP as guest `Browser QA Guest`:
1. **Step 1 (Customer Details):** Full name, email (`browser.qa.guest@velora.com`), phone.
2. **Step 2 (Shipping Address):** `720 Fifth Avenue, New York, 10019, United States`.
3. **Step 3 (Delivery):** `Complimentary Standard Luxury Courier`.
4. **Step 4 (Payment):** Selected `Cash on Delivery (COD)`.
5. **Step 5 (Review & Submit):** Clicked `COMPLETE ORDER ($778)`.

## 2. Order Confirmation (`/order-confirmation`)
- Redirected to `/order-confirmation` displaying `Thank You for Your Order`, `Order Reference: VEL-MCBT1546`, `Cash on Delivery (COD)`, `Status: Pending Payment Confirmation`, and `TRACK CONSIGNMENT` link.
- Sandbox Stripe/webhook scenarios (succeeded, failed, retry, duplicate webhook, invalid signature) are verified in `Phase6OrdersAndPaymentsTest` and `Phase16BusinessWorkflowsTest`.
