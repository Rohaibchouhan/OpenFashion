# Phase 16: Customer Support Workflow

## 1. Overview
Customers can submit support inquiries and track responses, while administrators manage and reply to tickets from the admin operations workflow.

## 2. Workflow Steps
1. **Ticket Creation:** Customers submit requests via `POST /api/v1/support-requests`.
2. **Admin Triage & Reply:** Authorized staff view tickets and post responses via `POST /api/v1/admin/support-requests/{id}/reply`.
3. **Status Tracking:** Support request status and admin replies are persisted in MySQL and accessible to the customer and admin dashboard.
