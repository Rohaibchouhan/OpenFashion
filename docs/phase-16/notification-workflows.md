# Phase 16: Notification Workflows

## 1. Overview
Order lifecycle events, customer support replies, and newsletter subscriptions trigger notification records and/or mail dispatch paths in the Laravel backend.

## 2. Notification Channels & Triggers
- **Order Lifecycle Notifications:** `OrderLifecycleService` records `OrderLifecycleNotification` entries on order state transitions (such as cancellation).
- **Customer Notifications API:** Authenticated customers can view and mark notifications as read via `/api/v1/notifications`.
- **Support Reply Notifications:** Admin replies via `POST /api/v1/admin/support-requests/{id}/reply` update the support ticket and notify the customer.
- **Newsletter Subscriptions:** Storefront newsletter signups persist to `newsletter_subscriptions` (verified in Phase 13).

## 3. Environment Limitation
- `.env.example` configures `MAIL_MAILER=log`. In local/test environments, outbound emails are written to the application log rather than delivered via a live SMTP or transactional email provider. Production SMTP credentials must be configured before go-live.
