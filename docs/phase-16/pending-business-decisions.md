# Phase 16: Pending Business Decisions

The following business policy decisions were intentionally **not** invented or hardcoded during Phase 16 and require stakeholder sign-off before production launch:

1. **Exchange Price Difference Settlement Policy:** `ExchangeService::createExchangeRequest` computes `original_unit_price`, `replacement_unit_price`, `price_difference`, and `price_difference_policy_note`, but automated collection (for upgrades) or partial refund (for downgrades) requires a business rule decision.
2. **Customer Cancellation Auto-Refund vs. Manual Refund:** `OrderLifecycleService::cancelOrder` restocks paid unshipped orders and transitions them to `Cancelled`, while `PaymentService::issueRefund` handles refunds separately. Stakeholders must confirm whether customer-initiated cancellations of paid unshipped orders should trigger automatic gateway refunds or remain admin-approved.
3. **Tax Calculation Policy:** `tax_amount` currently defaults to `0` unless configured. Stakeholders must define regional/jurisdictional tax rules (e.g., VAT-inclusive vs. tax-exclusive calculation).
4. **Return Window & Return Shipping Payer Defaults:** `store_settings` parameters (`return_window_days`, `return_shipping_payer`) need final business policy values.
5. **Live Payment & Shipping Provider Onboarding:** Live Stripe (`STRIPE_SECRET`) and live DHL Express (`DHL_API_KEY`) production credentials must be provisioned and verified in a staging/production environment.
6. **Per-SKU Weights & Dimensions:** Shipping weight calculation currently falls back to `0.5 kg/unit`; product catalog weights and box dimensions should be populated per SKU for accurate live carrier quoting.
