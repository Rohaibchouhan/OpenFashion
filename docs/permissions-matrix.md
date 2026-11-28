# VELORA – Permissions Matrix

Permissions are seeded by `Database\Seeders\RolePermissionSeeder` and enforced via `auth:sanctum`, `admin`, and `permission:<slug>` middleware.

| Module | Permission Slugs |
|---|---|
| Dashboard | `dashboard.view` |
| Analytics | `analytics.view` |
| Products | `products.view`, `products.create`, `products.update`, `products.delete` |
| Categories | `categories.view`, `categories.create`, `categories.update`, `categories.delete` |
| Inventory | `inventory.view`, `inventory.adjust`, `inventory.receive`, `inventory.damage`, `inventory.history`, `inventory.thresholds` |
| Orders | `orders.view`, `orders.update`, `orders.cancel` |
| Customers | `customers.view`, `customers.create`, `customers.update`, `customers.delete` |
| Discounts | `discounts.view`, `discounts.create`, `discounts.update`, `discounts.delete` |
| Reviews | `reviews.view`, `reviews.approve`, `reviews.reject`, `reviews.moderate`, `reviews.delete` |
| Returns | `returns.view`, `returns.manage`, `returns.approve`, `returns.inspect`, `returns.process` |
| Exchanges | `exchanges.view`, `exchanges.manage` |
| Support | `support.view`, `support.manage`, `support.reply` |
| Shipping | `shipping.view`, `shipping.create`, `shipping.update`, `shipping.dispatch`, `shipping.cancel`, `shipping.methods`, `shipping.labels`, `shipping.tracking` |
| Users & Roles | `users.view`, `users.create`, `users.update`, `users.delete`, `roles.view`, `roles.manage`, `permissions.manage` |
| Settings | `settings.view`, `settings.update` |

- **Super Admin (`super-admin`)**: All permissions; protected against last-account deletion/demotion.
- **Admin / Store Admin**: All operational permissions except `roles.manage` and `permissions.manage`.
- **Customer (`customer`)**: Zero admin permissions; blocked from `/api/v1/admin/*` with HTTP `403`.
