<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\CustomerProfile;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\ReturnRequest;
use App\Models\Review;
use App\Models\ShippingMethod;
use App\Models\Subcategory;
use App\Models\User;
use App\Models\Wishlist;
use App\Models\WishlistItem;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $dataPath = database_path('data');

        // 1. Seed Users
        $adminUser = User::create([
            'name' => 'Eleanor Vance',
            'email' => 'admin@velora.com',
            'phone' => '+1 (555) 019-2834',
            'password' => Hash::make('password123'),
            'role' => 'Super Admin',
            'status' => 'Active',
            'avatar' => 'https://lh3.googleusercontent.com/aida-public/AB6AXuAgHQ5NL0MrejrSeQxcJZYw-Nkh1_moifbdLxplj5B92PksW6jhvMioPeczbmXogiBWZjbRRRoPD-PJk1_mUWHj6eYu7Uzw-X26yDsnUSaWDw73YyDjjTSJPWh3yG075xpNfxueWon4M52YnWvilPKKT0fKHgHhtRhlbnKX8yrf_bXA6yJrq6kVc78bDp8bVmmchKl82Iop26nyFxq0CSxNDRpuIIHHbQMn1D_-vNUr',
        ]);

        $managerUser = User::create([
            'name' => 'Marcus Sterling',
            'email' => 'manager@velora.com',
            'phone' => '+1 (555) 432-8765',
            'password' => Hash::make('password123'),
            'role' => 'Store Admin',
            'status' => 'Active',
        ]);

        $customerUser = User::create([
            'name' => 'Elena Vance',
            'email' => 'elena.vance@example.com',
            'phone' => '+1 (555) 234-5678',
            'password' => Hash::make('password123'),
            'role' => 'Customer',
            'status' => 'Active',
            'avatar' => 'https://lh3.googleusercontent.com/aida-public/AB6AXuAgHQ5NL0MrejrSeQxcJZYw-Nkh1_moifbdLxplj5B92PksW6jhvMioPeczbmXogiBWZjbRRRoPD-PJk1_mUWHj6eYu7Uzw-X26yDsnUSaWDw73YyDjjTSJPWh3yG075xpNfxueWon4M52YnWvilPKKT0fKHgHhtRhlbnKX8yrf_bXA6yJrq6kVc78bDp8bVmmchKl82Iop26nyFxq0CSxNDRpuIIHHbQMn1D_-vNUr',
        ]);

        CustomerProfile::create([
            'user_id' => $customerUser->id,
            'membership_tier' => 'Platinum Member',
            'gender_preference' => 'Women',
            'total_spent' => 4820.00,
            'orders_count' => 6,
            'notes' => 'VIP clientele. Prefers express white-glove packaging.',
        ]);

        CustomerAddress::create([
            'user_id' => $customerUser->id,
            'is_default' => true,
            'title' => 'Primary Residence',
            'full_name' => 'Elena Vance',
            'phone' => '+1 (555) 234-5678',
            'street' => '742 Evergreen Terrace, Apt 4B',
            'city' => 'New York',
            'state' => 'NY',
            'postal_code' => '10001',
            'country' => 'United States',
        ]);

        CustomerAddress::create([
            'user_id' => $customerUser->id,
            'is_default' => false,
            'title' => 'Design Studio',
            'full_name' => 'Elena Vance (Studio)',
            'phone' => '+1 (555) 890-1234',
            'street' => '450 West 33rd Street, Floor 12',
            'city' => 'New York',
            'state' => 'NY',
            'postal_code' => '10001',
            'country' => 'United States',
        ]);

        // 2. Seed Categories & Subcategories
        if (file_exists("$dataPath/categories.json")) {
            $categoriesData = json_decode(file_get_contents("$dataPath/categories.json"), true);
            foreach ($categoriesData as $catIndex => $c) {
                $category = Category::create([
                    'id' => $c['id'],
                    'slug' => $c['slug'],
                    'name' => $c['name'],
                    'short_name' => $c['shortName'] ?? null,
                    'description' => $c['description'] ?? null,
                    'image' => $c['image'] ?? null,
                    'badge' => $c['badge'] ?? null,
                    'is_active' => true,
                    'sort_order' => $catIndex,
                ]);

                if (!empty($c['subcategories'])) {
                    foreach ($c['subcategories'] as $subIndex => $sub) {
                        Subcategory::create([
                            'id' => $c['id'] . '-' . $sub['id'],
                            'category_id' => $category->id,
                            'slug' => $sub['slug'],
                            'name' => $sub['name'],
                            'is_active' => true,
                            'sort_order' => $subIndex,
                        ]);
                    }
                }
            }
        }

        // 3. Seed Shipping Methods
        ShippingMethod::create([
            'code' => 'standard',
            'name' => 'Complimentary Standard Luxury Courier',
            'description' => 'Delivery within 3-5 business days. Free on orders $100+',
            'cost' => 15.00,
            'free_threshold' => 100.00,
            'estimated_days' => '3-5 business days',
            'is_active' => true,
        ]);

        ShippingMethod::create([
            'code' => 'express',
            'name' => 'White-Glove Express Overnight Freight',
            'description' => 'Guaranteed next business day delivery with signature confirmation.',
            'cost' => 25.00,
            'free_threshold' => null,
            'estimated_days' => '1 business day',
            'is_active' => true,
        ]);

        // 4. Seed Promotions
        if (file_exists("$dataPath/promotions.json")) {
            $promotionsData = json_decode(file_get_contents("$dataPath/promotions.json"), true);
            foreach ($promotionsData as $p) {
                Promotion::create([
                    'code' => strtoupper($p['code']),
                    'title' => $p['description'] ?? $p['code'],
                    'description' => $p['description'] ?? null,
                    'discount_type' => $p['discountType'],
                    'value' => (float) $p['value'],
                    'min_order' => (float) ($p['minOrder'] ?? 0),
                    'is_active' => true,
                ]);
            }
        }

        // 5. Seed Products & Variants
        if (file_exists("$dataPath/products.json")) {
            $productsData = json_decode(file_get_contents("$dataPath/products.json"), true);
            foreach ($productsData as $p) {
                $product = Product::create([
                    'id' => $p['id'],
                    'slug' => $p['slug'],
                    'name' => $p['name'],
                    'category_id' => $p['category'],
                    'subcategory_id' => !empty($p['subcategory']) ? ($p['category'] . '-' . $p['subcategory']) : null,
                    'gender' => $p['gender'] ?? 'unisex',
                    'price' => (float) $p['price'],
                    'original_price' => !empty($p['originalPrice']) ? (float) $p['originalPrice'] : null,
                    'discount' => (int) ($p['discount'] ?? 0),
                    'rating' => (float) ($p['rating'] ?? 5.0),
                    'review_count' => (int) ($p['reviewCount'] ?? 0),
                    'is_featured' => (bool) ($p['isFeatured'] ?? false),
                    'is_new_arrival' => (bool) ($p['isNewArrival'] ?? false),
                    'is_bestseller' => (bool) ($p['isBestSeller'] ?? false),
                    'is_sale' => (bool) ($p['isSale'] ?? false),
                    'badge' => $p['badge'] ?? null,
                    'short_description' => $p['shortDescription'] ?? null,
                    'description' => $p['description'] ?? null,
                    'details' => $p['details'] ?? [],
                    'variation_type' => $p['variationType'] ?? 'none',
                    'status' => 'active',
                ]);

                // Seed product images
                if (!empty($p['images'])) {
                    foreach ($p['images'] as $imgIndex => $imgUrl) {
                        ProductImage::create([
                            'product_id' => $product->id,
                            'image_url' => $imgUrl,
                            'sort_order' => $imgIndex,
                            'is_primary' => $imgIndex === 0,
                        ]);
                    }
                }

                // Seed variants
                if (!empty($p['variants'])) {
                    foreach ($p['variants'] as $v) {
                        $variant = ProductVariant::create([
                            'product_id' => $product->id,
                            'sku' => $v['sku'],
                            'color' => $v['color'] ?? null,
                            'size' => $v['size'] ?? null,
                            'price' => (float) ($v['price'] ?? $product->price),
                            'original_price' => !empty($v['originalPrice']) ? (float) $v['originalPrice'] : $product->original_price,
                            'stock' => (int) ($v['stock'] ?? 10),
                            'reserved_stock' => 0,
                            'is_active' => true,
                        ]);

                        InventoryMovement::create([
                            'variant_id' => $variant->id,
                            'type' => 'addition',
                            'quantity' => $variant->stock,
                            'stock_before' => 0,
                            'stock_after' => $variant->stock,
                            'reference_type' => 'initial_intake',
                            'reference_id' => 'INIT-' . $variant->sku,
                            'notes' => 'Initial workshop inventory receipt',
                            'user_id' => $adminUser->id,
                        ]);
                    }
                } else {
                    // Create default variant for products without variations
                    $defaultVariant = ProductVariant::create([
                        'product_id' => $product->id,
                        'sku' => 'VEL-' . strtoupper(str_replace('prod-', '', $product->id)) . '-STD',
                        'price' => $product->price,
                        'original_price' => $product->original_price,
                        'stock' => 15,
                        'reserved_stock' => 0,
                        'is_active' => true,
                    ]);

                    InventoryMovement::create([
                        'variant_id' => $defaultVariant->id,
                        'type' => 'addition',
                        'quantity' => 15,
                        'stock_before' => 0,
                        'stock_after' => 15,
                        'reference_type' => 'initial_intake',
                        'reference_id' => 'INIT-' . $defaultVariant->sku,
                        'notes' => 'Initial standard inventory receipt',
                        'user_id' => $adminUser->id,
                    ]);
                }
            }
        }

        // 6. Seed Sample Wishlist for customer
        $wishlist = Wishlist::create(['user_id' => $customerUser->id]);
        WishlistItem::create(['wishlist_id' => $wishlist->id, 'product_id' => 'prod-01']);
        WishlistItem::create(['wishlist_id' => $wishlist->id, 'product_id' => 'prod-02']);

        // 7. Seed Sample Reviews
        Review::create([
            'product_id' => 'prod-01',
            'user_id' => $customerUser->id,
            'author_name' => 'Elena Vance',
            'rating' => 5,
            'title' => 'Impeccable tailoring and magnificent virgin wool',
            'content' => 'The architectural drape of this double-breasted coat is second to none. The Biella wool is luxuriously insulating, and the horn buttons provide an exquisite finishing touch.',
            'is_verified_purchase' => true,
            'status' => 'approved',
            'helpful_count' => 14,
        ]);

        Review::create([
            'product_id' => 'prod-01',
            'user_id' => null,
            'author_name' => 'Alexander Hayes',
            'rating' => 5,
            'title' => 'The definitive overcoat of the season',
            'content' => 'Ordered size 50 / L in Camel. The shoulder line is razor sharp yet comfortable over a heavy knit.',
            'is_verified_purchase' => true,
            'status' => 'approved',
            'helpful_count' => 9,
        ]);

        // 8. Seed Orders from orders.json
        if (file_exists("$dataPath/orders.json")) {
            $ordersData = json_decode(file_get_contents("$dataPath/orders.json"), true);
            foreach ($ordersData as $o) {
                $order = Order::create([
                    'id' => $o['id'],
                    'order_number' => $o['id'],
                    'user_id' => $customerUser->id,
                    'customer_name' => $o['customer']['name'] ?? 'Client',
                    'customer_email' => $o['customer']['email'] ?? 'client@example.com',
                    'customer_phone' => $o['customer']['phone'] ?? null,
                    'subtotal' => (float) ($o['amount'] ?? 0),
                    'discount_amount' => 0.00,
                    'promo_code' => null,
                    'tax_amount' => (float) ($o['tax'] ?? 0),
                    'shipping_fee' => (float) ($o['shippingFee'] ?? 0),
                    'total_amount' => (float) ($o['total'] ?? $o['amount'] ?? 0),
                    'currency' => $o['currency'] ?? 'USD',
                    'status' => $o['status'] ?? 'Processing',
                    'payment_status' => $o['paymentStatus'] ?? 'Paid - Credit Card',
                    'payment_method' => $o['paymentMethod'] ?? 'card',
                    'shipping_method' => $o['shippingMethod'] ?? 'standard',
                    'tracking_number' => $o['trackingNumber'] ?? null,
                    'customer_notes' => $o['customerNotes'] ?? null,
                    'shipping_address' => $o['customer']['address'] ?? [
                        'street' => '742 Evergreen Terrace, Apt 4B',
                        'city' => 'New York',
                        'postalCode' => '10001',
                        'country' => 'United States'
                    ],
                    'billing_address' => $o['customer']['address'] ?? null,
                    'timeline' => $o['timeline'] ?? [
                        ['timestamp' => now()->subDays(2)->format('M d, H:i'), 'event' => 'Order placed on velorafashion.com'],
                        ['timestamp' => now()->subDays(2)->format('M d, H:i'), 'event' => 'Payment confirmed via Credit Card'],
                    ],
                ]);

                if (!empty($o['items'])) {
                    foreach ($o['items'] as $item) {
                        OrderItem::create([
                            'order_id' => $order->id,
                            'title' => $item['title'] ?? $item['name'] ?? 'Luxury Garment',
                            'sku' => $item['sku'] ?? 'VEL-SKU-001',
                            'color' => $item['color'] ?? null,
                            'size' => $item['size'] ?? null,
                            'price' => (float) ($item['price'] ?? 0),
                            'original_price' => (float) ($item['price'] ?? 0),
                            'quantity' => (int) ($item['quantity'] ?? 1),
                            'total' => (float) ($item['price'] ?? 0) * (int) ($item['quantity'] ?? 1),
                            'image' => $item['image'] ?? null,
                        ]);
                    }
                }

                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'status' => $order->status,
                    'notes' => 'Status initialized from atelier operations',
                    'created_at' => now(),
                ]);
            }
        }

        // 9. Seed Returns from returns.json
        if (file_exists("$dataPath/returns.json")) {
            $returnsData = json_decode(file_get_contents("$dataPath/returns.json"), true);
            foreach ($returnsData as $r) {
                ReturnRequest::create([
                    'id' => $r['id'],
                    'order_id' => $r['orderId'],
                    'user_id' => $customerUser->id,
                    'customer_name' => $r['customerName'] ?? ($r['customer']['name'] ?? 'Client'),
                    'customer_email' => $r['customer']['email'] ?? 'client@example.com',
                    'customer_phone' => $r['customer']['phone'] ?? null,
                    'product_name' => $r['productName'] ?? ($r['product']['name'] ?? 'Garment'),
                    'sku' => $r['product']['sku'] ?? 'VEL-SKU-RET',
                    'color' => $r['product']['color'] ?? null,
                    'size' => $r['product']['size'] ?? null,
                    'quantity' => (int) ($r['product']['quantity'] ?? 1),
                    'refund_amount' => (float) ($r['refundAmountRaw'] ?? 100.00),
                    'status' => $r['status'] ?? 'Pending Review',
                    'requested_action' => $r['returnInfo']['requestedAction'] ?? 'Refund',
                    'reason' => $r['returnInfo']['reason'] ?? 'Size Exchange',
                    'customer_explanation' => $r['returnInfo']['customerExplanation'] ?? null,
                    'inspection_notes' => null,
                    'return_method' => $r['returnInfo']['returnMethod'] ?? 'White-Glove Courier Pickup',
                    'carrier' => $r['returnInfo']['shippingInfo']['carrier'] ?? null,
                    'tracking_number' => $r['returnInfo']['shippingInfo']['trackingNumber'] ?? null,
                    'is_restocked' => false,
                    'customer_address' => $r['customer']['shippingAddress'] ?? null,
                ]);
            }
        }
    }
}
