# VELORA – Security Audit

## Verified Controls
- **Authentication**: Laravel Sanctum (`statefulApi()` cookie sessions + bearer tokens). Customer registration enforces `role = 'Customer'` regardless of payload (`Phase2AuthAndUsersTest`, `Phase9EndToEndAuditTest`).
- **RBAC & Privilege Escalation Protection**: `admin` middleware blocks non-admin roles (`403`), `permission:*` middleware enforces granular module permissions (`403`), and the last active `Super Admin` cannot be deleted or demoted (`Phase2AuthAndUsersTest`).
- **Resource Ownership**: Customers cannot access, modify, or cancel other customers' orders, addresses, returns, exchanges, reviews, notifications, or support tickets (`403` verified across Phases 5–9).
- **Rate Limiting**: Throttling applied to `login`, `password-reset`, `verification`, `coupon`, `checkout`, and `/api/v1/*`.
- **Payment & Shipping Webhooks**: `StripeGateway` and `SandboxGateway` verify HMAC signatures and deduplicate `event_id`; CSRF exemption in `bootstrap/app.php` is scoped strictly to `api/v1/payments/webhooks/*` and `api/v1/shipping/webhooks/*`.
- **File Uploads & Mass Assignment**: Upload validation restricts image MIME types & sizes; models define explicit `$fillable` allowlists; secrets (`password`, tokens) are hidden in serialization.
- **CORS & Cookies**: `config/cors.php` uses `CORS_ALLOWED_ORIGINS` with `supports_credentials => true`; `.env.example` documents `SESSION_SECURE_COOKIE` and `SANCTUM_STATEFUL_DOMAINS`.
