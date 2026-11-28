# VELORA – Production Deployment Guide

## 1. Prerequisites
- PHP 8.2+, Composer, MySQL 8.0+, Node.js 18+/20+, SSL/TLS reverse proxy (Nginx/Caddy).

## 2. Backend Deployment (`backend/`)
1. Configure `backend/.env` from `backend/.env.example` with `APP_ENV=production`, `APP_DEBUG=false`, HTTPS `APP_URL`, production MySQL credentials, `CORS_ALLOWED_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS`, `SESSION_SECURE_COOKIE=true`, `MAIL_MAILER`, and `STRIPE_*` secrets.
2. Install dependencies & optimize:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan key:generate
   php artisan migrate --force
   php artisan db:seed --class=RolePermissionSeeder --force
   php artisan storage:link
   php artisan config:cache && php artisan route:cache && php artisan view:cache
   ```
3. Run queue worker (Supervisor/systemd) for queued notifications & jobs:
   ```bash
   php artisan queue:work --sleep=3 --tries=3 --max-time=3600
   ```
4. Configure cron scheduler (`* * * * * php /path/to/backend/artisan schedule:run >> /dev/null 2>&1`) for `checkout:release-expired-reservations` and `carts:cleanup-expired`.

## 3. Frontend Deployment (root `/`)
1. Set `NEXT_PUBLIC_API_URL` to the HTTPS Laravel `/api/v1` origin.
2. Build and start:
   ```bash
   npm ci
   npm run build
   npm run start
   ```

## 4. SSL, Backups & Recovery
- Terminate TLS at Nginx/load balancer with HTTPS forced for both Next.js and Laravel API so Sanctum `HttpOnly` + `Secure` cookies work across subdomains.
- Schedule daily automated `mysqldump --single-transaction` backups + offsite encrypted retention, and test restore drills before launch.
