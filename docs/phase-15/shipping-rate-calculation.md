# Phase 15 – Shipping Rate Calculation

## Pricing Separation Policy
- **Store-Configured Rates (`shipping_methods`):** Flat-rate and free-over-threshold rules configured by admins in `shipping_methods` (`GET /api/v1/shipping/methods`, used by `CheckoutService::submitCheckout`).
- **Live Courier Quotations (`POST /api/v1/shipping/rates`):** Queries `DhlCourierGateway::getRates()` when `provider=dhl` and DHL credentials are configured.
  - **No Fabricated Rates:** If live courier credentials are missing or the provider times out, the endpoint never invents courier rates or delivery dates — it returns `courierQuotesAvailable: false` with an honest notice and the store-configured methods.
- **Package Weight Fallback Policy:**
  - `products` and `product_variants` tables do not currently store per-SKU physical dimensions/weights (only `shipments.weight_kg` exists at fulfillment time).
  - Until per-variant `weight_kg` / `dimensions` columns are added in a future catalog enhancement, rate requests use `0.5 kg` per garment unit (minimum `0.5 kg`) and standard apparel parcel dimensions (`35 x 25 x 10 cm`), clearly flagged in the rate quote response (`weightEstimated: true`).
