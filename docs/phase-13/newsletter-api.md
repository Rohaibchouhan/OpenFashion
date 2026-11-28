# Phase 13 – Newsletter Subscription API

## Endpoints (`/api/v1/newsletter/*`)

All endpoints are public and rate-limited by `throttle:newsletter` (`10/min` per IP).

| Method | Endpoint | Controller | Purpose | Request | Response |
|---|---|---|---|---|---|
| `POST` | `/api/v1/newsletter/subscribe` | `NewsletterV1Controller@subscribe` | Subscribe/re-subscribe with non-enumerable response | `{ email }` | `{ emailDelivery: 'dispatched' \| 'not_configured' \| 'failed' }` |
| `GET` | `/api/v1/newsletter/confirm` | `NewsletterV1Controller@confirm` | Confirm subscription via single-use expiring token | `?token=...` | `{ status: 'subscribed' }` |
| `POST` | `/api/v1/newsletter/unsubscribe` | `NewsletterV1Controller@unsubscribe` | Idempotent unsubscribe via hashed token | `{ token }` | `{ status: 'unsubscribed' }` |

## Status Model & Mailer Handling
- Statuses: `pending`, `subscribed`, `unsubscribed`.
- Tokens (`confirmation_token_hash`, `unsubscribe_token_hash`) are stored as SHA-256 hashes (hidden from model serialization); confirmation tokens expire after `24` hours and are cleared upon use.
- When `MAIL_MAILER` is `log` or `array` (no live SMTP), `subscribe` stores `pending` and returns `emailDelivery: 'not_configured'` without falsely claiming a confirmation email was sent.
