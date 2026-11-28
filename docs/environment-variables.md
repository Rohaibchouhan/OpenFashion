# VELORA – Environment Variables Reference

Never commit real secrets or production credentials into source control.

## Frontend (`.env.local.example`)
| Variable | Description | Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of Laravel v1 API | `https://api.velora.example/api/v1` |

## Backend (`backend/.env.example`)
| Variable | Description | Production Guidance |
|---|---|---|
| `APP_ENV`, `APP_DEBUG`, `APP_KEY`, `APP_URL` | App mode & encryption key | `APP_ENV=production`, `APP_DEBUG=false`, generated `APP_KEY`, HTTPS `APP_URL` |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | MySQL connection | Dedicated non-root MySQL user & strong password |
| `CORS_ALLOWED_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS` | Allowed SPA domains | Exact production storefront/admin origins |
| `SESSION_DRIVER`, `SESSION_SECURE_COOKIE`, `SESSION_SAME_SITE` | Session & cookie security | `database`, `SESSION_SECURE_COOKIE=true`, `lax` |
| `QUEUE_CONNECTION`, `CACHE_STORE` | Background queues & cache | `database` or `redis` with active worker |
| `MAIL_MAILER`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS` | Transactional mail | Real SMTP/SES/Postmark (required for `mail` notification channel) |
| `PAYMENT_PROVIDER`, `PAYMENT_FRONTEND_CALLBACK_URL`, `STRIPE_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, `SANDBOX_PAYMENT_WEBHOOK_SECRET` | Payment gateway | `PAYMENT_PROVIDER=stripe` + live Stripe keys in production |
| `SHIPPING_PROVIDER`, `DHL_*`, `FEDEX_*`, `UPS_*`, `SANDBOX_SHIPPING_WEBHOOK_SECRET` | Courier integration | Configure carrier API credentials if using live courier booking |
