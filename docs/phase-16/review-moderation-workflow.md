# Phase 16: Review & Moderation Workflow

## 1. Overview
Product reviews allow customers to submit ratings and feedback for products while giving administrators moderation control before public display.

## 2. Workflow Steps
1. **Submission:** Authenticated customers submit reviews via `POST /api/v1/products/{slug}/reviews`.
2. **Moderation:** Admins review and moderate submissions via `PATCH /api/v1/admin/reviews/{id}/moderation` (approving or rejecting).
3. **Public Display:** Approved reviews are exposed on product detail endpoints for storefront display.

## 3. Known Frontend Gap
- Customer self-service review editing/deletion endpoints (`updateReview`, `deleteReview`, `reviews/mine`) exist in the backend/API client layer, but are not wired into `app/account/page.tsx` (preserved untouched per Phase 16 UI restrictions).
