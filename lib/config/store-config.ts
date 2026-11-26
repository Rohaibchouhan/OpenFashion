/**
 * Shared frontend store configuration for VELORA.
 *
 * Assumption (Phase 7): The storefront cart & checkout currently use $100
 * as the complimentary shipping threshold. This shared constant aligns
 * Admin Settings with the storefront until backend configuration is built.
 */
export const STORE_CONFIG = {
  freeShippingThreshold: 100,
  standardShippingFee: 15,
} as const;
