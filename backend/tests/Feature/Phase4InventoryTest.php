<?php

namespace Tests\Feature;

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Notification;
use App\Models\ProductVariant;
use App\Models\Role;
use App\Models\User;
use App\Services\InventoryService;
use Exception;
use Illuminate\Support\Facades\Hash;
use LogicException;
use Tests\TestCase;

class Phase4InventoryTest extends TestCase
{
    protected function adminToken(): string
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();

        return $admin->createToken('phase4_admin')->plainTextToken;
    }

    public function test_inventory_created_automatically_for_variantless_and_variant_products(): void
    {
        $token = $this->adminToken();

        // 1. Product without variants
        $noVarRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Atelier Silk Scarf',
                'sku' => 'VEL-SCARF-P4',
                'category_id' => 'accessories',
                'gender' => 'unisex',
                'price' => 140.00,
                'variation_type' => 'none',
                'stock' => 15,
                'low_stock_threshold' => 4,
            ]);

        $noVarRes->assertStatus(201)
            ->assertJsonPath('data.product.totalStock', 15)
            ->assertJsonPath('data.product.availableStock', 15)
            ->assertJsonPath('data.product.inStock', true);

        $noVarProdId = $noVarRes->json('data.product.id');
        $variant = ProductVariant::where('product_id', $noVarProdId)->firstOrFail();
        $inv = Inventory::where('variant_id', $variant->id)->firstOrFail();

        $this->assertSame(15, $variant->stock);
        $this->assertSame(4, $inv->low_stock_threshold);
        $this->assertSame('in_stock', $inv->stock_status);
        $this->assertDatabaseHas('inventory_movements', [
            'inventory_id' => $inv->id,
            'variant_id' => $variant->id,
            'type' => 'stock_received',
            'quantity' => 15,
            'stock_before' => 0,
            'stock_after' => 15,
        ]);

        // 2. Product with size + color variants
        $multiVarRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Wool Atelier Blazer',
                'sku' => 'VEL-BLZ-P4',
                'category_id' => 'men',
                'gender' => 'men',
                'price' => 520.00,
                'variants' => [
                    [
                        'sku' => 'VEL-BLZ-P4-BLK-M',
                        'color' => 'Black',
                        'color_hex' => '#111111',
                        'size' => 'M',
                        'stock' => 10,
                    ],
                    [
                        'sku' => 'VEL-BLZ-P4-NVY-L',
                        'color' => 'Navy',
                        'color_hex' => '#1e293b',
                        'size' => 'L',
                        'stock' => 0,
                    ],
                ],
            ]);

        $multiVarRes->assertStatus(201)
            ->assertJsonPath('data.product.totalStock', 10)
            ->assertJsonPath('data.product.availableStock', 10);

        $multiProdId = $multiVarRes->json('data.product.id');
        $variants = ProductVariant::where('product_id', $multiProdId)->get();
        $this->assertCount(2, $variants);
        foreach ($variants as $v) {
            $this->assertDatabaseHas('inventory', ['variant_id' => $v->id]);
        }

        // Editing variant attributes preserves inventory ID and movement history
        $blkVariant = $variants->firstWhere('sku', 'VEL-BLZ-P4-BLK-M');
        $blkInvId = $blkVariant->inventory->id;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson("/api/v1/admin/products/{$multiProdId}", [
                'variants' => [
                    [
                        'id' => $blkVariant->id,
                        'sku' => 'VEL-BLZ-P4-BLK-M',
                        'color' => 'Obsidian Black',
                        'size' => 'M',
                        'stock' => 10,
                    ],
                ],
            ])
            ->assertStatus(200);

        $blkVariant->refresh();
        $this->assertSame($blkInvId, $blkVariant->inventory->id);
        $this->assertGreaterThan(0, InventoryMovement::where('inventory_id', $blkInvId)->count());
    }

    public function test_stock_adjustments_receive_damage_correction_and_available_calculation(): void
    {
        $token = $this->adminToken();

        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Cashmere Crewneck',
                'sku' => 'VEL-CASH-P4',
                'category_id' => 'women',
                'gender' => 'women',
                'price' => 295.00,
                'variants' => [
                    ['sku' => 'VEL-CASH-P4-CRM-S', 'color' => 'Cream', 'size' => 'S', 'stock' => 10],
                ],
            ])->assertStatus(201);

        $slug = $create->json('data.product.slug');
        $invId = $create->json('data.product.variants.0.inventoryId');
        $this->assertNotNull($invId);

        // Set incoming stock = 6 (must NOT count toward availableStock)
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/v1/admin/inventory/{$invId}/thresholds", [
                'low_stock_threshold' => 5,
                'critical_stock_threshold' => 2,
                'incoming_stock' => 6,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.incomingStock', 6)
            ->assertJsonPath('data.item.availableStock', 10);

        // Receive 4 units -> onHand 14, incoming decrements to 2, available 14
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/receive", [
                'quantity' => 4,
                'reason' => 'Supplier batch #104 delivered',
                'reference_id' => 'PO-104',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 14)
            ->assertJsonPath('data.item.incomingStock', 2)
            ->assertJsonPath('data.item.availableStock', 14);

        // Manual addition +3 -> onHand 17, available 17
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_addition',
                'quantity' => 3,
                'reason' => 'Found extra atelier units on shelf B',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 17)
            ->assertJsonPath('data.item.availableStock', 17);

        // Manual reduction -5 -> onHand 12, available 12
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_reduction',
                'quantity' => 5,
                'reason' => 'Showroom display sample transfer',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 12)
            ->assertJsonPath('data.item.availableStock', 12);

        // Damaged stock: 3 units -> onHand remains 12, damaged becomes 3, available becomes 9
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/damage", [
                'damage_type' => 'damaged',
                'quantity' => 3,
                'reason' => 'Water stain during steamer pressing',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 12)
            ->assertJsonPath('data.item.damagedStock', 3)
            ->assertJsonPath('data.item.availableStock', 9);

        // Future order reservation readiness: reserve 2 units -> available = 12 - 2 - 3 = 7
        $inventoryService = app(InventoryService::class);
        $variantId = Inventory::findOrFail($invId)->variant_id;
        $inventoryService->reserveStock($variantId, 2, 'ORD-RES-1');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson("/api/v1/admin/inventory/{$invId}")
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 12)
            ->assertJsonPath('data.item.reservedStock', 2)
            ->assertJsonPath('data.item.damagedStock', 3)
            ->assertJsonPath('data.item.availableStock', 7);

        // Public catalog detail must reflect exact same availableStock = 7
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/products/{$slug}")
            ->assertStatus(200)
            ->assertJsonPath('data.product.availableStock', 7)
            ->assertJsonPath('data.product.variants.0.availableStock', 7);

        // Stock correction: set onHand to 15 -> available = 15 - 2 - 3 = 10
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'stock_correction',
                'quantity' => 15,
                'reason' => 'Quarterly full physical cycle count',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.onHandStock', 15)
            ->assertJsonPath('data.item.availableStock', 10);

        // Release reservation (2 units) -> available becomes 12
        $inventoryService->releaseReservation($variantId, 2, 'ORD-RES-1');

        // Verify immutable movement ledger cannot be modified or deleted
        $movementsRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson("/api/v1/admin/inventory/{$invId}/movements");
        $movementsRes->assertStatus(200);
        $types = collect($movementsRes->json('data.movements'))->pluck('type')->all();

        $this->assertContains('stock_received', $types);
        $this->assertContains('manual_addition', $types);
        $this->assertContains('manual_reduction', $types);
        $this->assertContains('damaged_stock', $types);
        $this->assertContains('order_reservation', $types);
        $this->assertContains('stock_correction', $types);
        $this->assertContains('reservation_release', $types);

        $movementModel = InventoryMovement::where('inventory_id', $invId)->firstOrFail();
        $this->expectException(LogicException::class);
        $movementModel->update(['notes' => 'Tampered']);
    }

    public function test_low_stock_critical_out_of_stock_alerts_and_deduplication(): void
    {
        $token = $this->adminToken();

        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Leather Atelier Belt',
                'sku' => 'VEL-BLT-P4',
                'category_id' => 'accessories',
                'gender' => 'unisex',
                'price' => 180.00,
                'stock' => 8,
                'low_stock_threshold' => 5,
                'critical_stock_threshold' => 2,
            ])->assertStatus(201);

        $slug = $create->json('data.product.slug');
        $invId = $create->json('data.product.variants.0.inventoryId');

        // Reduce by 4 -> available = 4 (<= low 5, > critical 2) => Low Stock Alert (1 alert emitted)
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_reduction',
                'quantity' => 4,
                'reason' => 'Boutique transfer',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.stockStatus', 'low_stock');

        $alertCountAfterLow = Notification::where('notifiable_type', Inventory::class)
            ->where('notifiable_id', $invId)
            ->where('type', 'inventory.stock_alert')
            ->count();
        $this->assertSame(1, $alertCountAfterLow);

        // Reading inventory endpoints multiple times MUST NOT generate duplicate alerts
        $this->withHeader('Authorization', 'Bearer ' . $token)->getJson("/api/v1/admin/inventory/{$invId}")->assertStatus(200);
        $this->withHeader('Authorization', 'Bearer ' . $token)->getJson('/api/v1/admin/inventory/low-stock')->assertStatus(200);
        $this->withHeader('Authorization', 'Bearer ' . $token)->getJson('/api/v1/admin/inventory/summary')->assertStatus(200);

        $this->assertSame(
            1,
            Notification::where('notifiable_type', Inventory::class)
                ->where('notifiable_id', $invId)
                ->where('type', 'inventory.stock_alert')
                ->count()
        );

        // Reduce by 4 -> available = 0 => Out of Stock, and public product filter excludes when in_stock=true
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_reduction',
                'quantity' => 4,
                'reason' => 'Stock depleted',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.stockStatus', 'out_of_stock')
            ->assertJsonPath('data.item.status', 'Out of Stock');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/admin/inventory/out-of-stock')
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/products/{$slug}")
            ->assertStatus(200)
            ->assertJsonPath('data.product.inStock', false)
            ->assertJsonPath('data.product.availableStock', 0);

        $inStockOnly = $this->getJson('/api/v1/products?search=VEL-BLT-P4&in_stock=true')->assertStatus(200);
        $this->assertCount(0, $inStockOnly->json('data'));

        // Restocking back above low threshold resolves unread alerts
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/receive", [
                'quantity' => 10,
                'reason' => 'Restock shipment received',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.item.stockStatus', 'in_stock')
            ->assertJsonPath('data.item.alertState', 'resolved');

        $unreadAlerts = Notification::where('notifiable_type', Inventory::class)
            ->where('notifiable_id', $invId)
            ->whereNull('read_at')
            ->count();
        $this->assertSame(0, $unreadAlerts);
    }

    public function test_invalid_quantities_missing_reason_and_negative_stock_prevention(): void
    {
        $token = $this->adminToken();

        $create = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/admin/products', [
                'name' => 'Structured Wool Coat',
                'sku' => 'VEL-COAT-P4',
                'category_id' => 'women',
                'gender' => 'women',
                'price' => 450.00,
                'variants' => [
                    ['sku' => 'VEL-COAT-P4-S', 'size' => 'S', 'stock' => 4],
                ],
            ])->assertStatus(201);

        $invId = $create->json('data.product.variants.0.inventoryId');
        $variantId = Inventory::findOrFail($invId)->variant_id;

        // Reserve 2 units (available = 2)
        app(InventoryService::class)->reserveStock($variantId, 2, 'ORD-LOCK-1');

        // Silent reduction without reason rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_reduction',
                'quantity' => 1,
                'reason' => '',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reason']);

        // Negative quantity rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/receive", [
                'quantity' => -3,
            ])
            ->assertStatus(422);

        // Reduction greater than availableStock (3 > 2) rejected -> prevents negative available stock
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'manual_reduction',
                'quantity' => 3,
                'reason' => 'Attempt excessive reduction',
            ])
            ->assertStatus(422);

        // Correction below reserved floor (1 < 2) rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/adjustments", [
                'adjustment_type' => 'stock_correction',
                'quantity' => 1,
                'reason' => 'Invalid undercount below reserved',
            ])
            ->assertStatus(422);

        // Damage greater than availableStock (3 > 2) rejected
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson("/api/v1/admin/inventory/{$invId}/damage", [
                'damage_type' => 'damaged',
                'quantity' => 3,
                'reason' => 'Overstated damage',
            ])
            ->assertStatus(422);

        // Concurrent/atomic reservation oversell guard throws exception and leaves stock untouched
        try {
            app(InventoryService::class)->reserveStock($variantId, 3, 'ORD-OVERSELL');
            $this->fail('Expected oversell reservation exception was not thrown.');
        } catch (Exception $e) {
            $this->assertStringContainsString('Insufficient available stock', $e->getMessage());
        }

        $variant = ProductVariant::findOrFail($variantId);
        $this->assertSame(4, $variant->stock);
        $this->assertSame(2, $variant->reserved_stock);
        $this->assertSame(2, $variant->available_stock);
    }

    public function test_inventory_rbac_authorization_and_filtering_pagination(): void
    {
        $inv = Inventory::firstOrFail();

        // 1. Unauthenticated blocked
        $this->getJson('/api/v1/admin/inventory')->assertStatus(401);

        // 2. Customer blocked
        $customer = User::where('role', 'Customer')->firstOrFail();
        $custToken = $customer->createToken('cust_inv')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $custToken)
            ->getJson('/api/v1/admin/inventory')
            ->assertStatus(403);

        // 3. Staff has inventory.view ONLY -> can list, CANNOT adjust/receive/damage/thresholds/history
        $staff = User::create([
            'name' => 'Inventory Viewer Staff',
            'email' => 'inv.staff.' . uniqid() . '@velora.com',
            'password' => Hash::make('StaffPass123'),
            'role' => 'Staff',
            'status' => 'Active',
        ]);
        if ($staffRole = Role::where('slug', 'staff')->first()) {
            $staff->roles()->sync([$staffRole->id]);
        }
        $staffToken = $staff->createToken('staff_inv')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->getJson('/api/v1/admin/inventory?per_page=5&page=1')
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['items'], 'meta' => ['current_page', 'last_page', 'per_page', 'total']]);

        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->postJson("/api/v1/admin/inventory/{$inv->id}/adjustments", [
                'adjustment_type' => 'manual_addition',
                'quantity' => 1,
                'reason' => 'Unauthorized attempt',
            ])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->postJson("/api/v1/admin/inventory/{$inv->id}/receive", ['quantity' => 1])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->postJson("/api/v1/admin/inventory/{$inv->id}/damage", [
                'quantity' => 1,
                'reason' => 'Unauthorized',
            ])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->getJson("/api/v1/admin/inventory/{$inv->id}/movements")
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->patchJson("/api/v1/admin/inventory/{$inv->id}/thresholds", ['low_stock_threshold' => 10])
            ->assertStatus(403);

        // 4. Inventory Manager has all 6 inventory permissions
        $invMgr = User::create([
            'name' => 'Atelier Inventory Manager',
            'email' => 'inv.mgr.' . uniqid() . '@velora.com',
            'password' => Hash::make('MgrPass123!'),
            'role' => 'Inventory Manager',
            'status' => 'Active',
        ]);
        if ($mgrRole = Role::where('slug', 'inventory-manager')->first()) {
            $invMgr->roles()->sync([$mgrRole->id]);
        }
        $mgrToken = $invMgr->createToken('mgr_inv')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $mgrToken)
            ->getJson('/api/v1/admin/inventory/summary')
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['summary' => ['totalValuation', 'totalUnits', 'availableUnits', 'reservedUnits', 'damagedUnits', 'incomingUnits', 'lowStockCount', 'outOfStockCount']]]);

        $this->withHeader('Authorization', 'Bearer ' . $mgrToken)
            ->getJson("/api/v1/admin/inventory/{$inv->id}/movements")
            ->assertStatus(200);

        $this->withHeader('Authorization', 'Bearer ' . $mgrToken)
            ->postJson("/api/v1/admin/inventory/{$inv->id}/receive", [
                'quantity' => 1,
                'reason' => 'Authorized inventory manager receipt',
            ])
            ->assertStatus(200);
    }
}
