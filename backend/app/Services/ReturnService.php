<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\ReturnItem;
use App\Models\ReturnRequest;
use App\Models\ReturnStatusHistory;
use App\Models\StoreSetting;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class ReturnService
{
    public const STATUSES = [
        'Requested',
        'Under Review',
        'Approved',
        'Rejected',
        'Awaiting Shipment',
        'In Transit',
        'Received',
        'Inspection',
        'Accepted',
        'Declined After Inspection',
        'Refund Pending',
        'Completed',
        'Cancelled',
    ];

    public const ALLOWED_TRANSITIONS = [
        'Requested' => ['Under Review', 'Approved', 'Rejected', 'Cancelled'],
        'Under Review' => ['Approved', 'Rejected', 'Cancelled'],
        'Approved' => ['Awaiting Shipment', 'In Transit', 'Received', 'Cancelled'],
        'Awaiting Shipment' => ['In Transit', 'Received', 'Cancelled'],
        'In Transit' => ['Received', 'Inspection'],
        'Received' => ['Inspection'],
        'Inspection' => ['Accepted', 'Declined After Inspection'],
        'Accepted' => ['Refund Pending', 'Completed'],
        'Refund Pending' => ['Completed', 'Accepted'],
        'Declined After Inspection' => [],
        'Rejected' => [],
        'Completed' => [],
        'Cancelled' => [],
    ];

    public const CUSTOMER_CANCELLABLE = [
        'Requested',
        'Under Review',
        'Approved',
        'Awaiting Shipment',
    ];

    public const INSPECTION_OUTCOMES = [
        'Resellable',
        'Damaged',
        'Defective',
        'Incomplete',
        'Not Eligible',
    ];

    public const REASONS = [
        'wrong_size' => 'Wrong size',
        'wrong_product' => 'Wrong product received',
        'damaged' => 'Damaged product',
        'defective' => 'Defective product',
        'not_as_described' => 'Product does not match description',
        'changed_mind' => 'Changed mind',
        'other' => 'Other',
    ];

    public function __construct(
        protected InventoryService $inventoryService,
        protected PaymentService $paymentService
    ) {}

    public function createReturnRequest(User $customer, array $data, array $uploadedImages = []): ReturnRequest
    {
        $idempotencyKey = !empty($data['idempotency_key']) ? trim((string) $data['idempotency_key']) : null;
        if ($idempotencyKey !== null) {
            $existing = ReturnRequest::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                throw new ConflictHttpException("Duplicate return submission detected ({$existing->id}).");
            }
        }

        $orderRef = trim((string) ($data['order_number'] ?? $data['order_id'] ?? ''));
        $order = Order::with('items')
            ->where('order_number', $orderRef)
            ->orWhere('id', $orderRef)
            ->firstOrFail();

        if ((int) $order->user_id !== (int) $customer->id) {
            throw new AccessDeniedHttpException('You do not have permission to request a return for this order.');
        }

        if ($order->status !== 'Delivered') {
            throw ValidationException::withMessages([
                'order' => ["Only delivered orders are eligible for returns (current order status: {$order->status})."],
            ]);
        }

        $windowDays = (int) StoreSetting::getValue('return_window_days', 30);
        $anchorDate = $order->delivered_at ?? $order->created_at ?? now();
        if ($windowDays > 0 && Carbon::parse($anchorDate)->addDays($windowDays)->lt(now())) {
            throw ValidationException::withMessages([
                'order' => ["The {$windowDays}-day return eligibility window for order {$order->order_number} has expired."],
            ]);
        }

        return DB::transaction(function () use ($customer, $order, $data, $idempotencyKey, $uploadedImages) {
            $lockedOrder = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            // Compute already requested/active returned quantities per order_item_id
            $activeReturnItems = ReturnItem::whereHas('returnRequest', function ($q) use ($lockedOrder) {
                $q->where('order_id', $lockedOrder->id)
                    ->whereNotIn('status', ['Rejected', 'Cancelled', 'Declined After Inspection']);
            })->get();

            $returnedByOrderItem = [];
            foreach ($activeReturnItems as $ri) {
                if ($ri->order_item_id) {
                    $returnedByOrderItem[$ri->order_item_id] = ($returnedByOrderItem[$ri->order_item_id] ?? 0) + (int) $ri->quantity;
                }
            }

            $requestedLines = $data['items'] ?? null;
            if (!is_array($requestedLines) || empty($requestedLines)) {
                $requestedLines = [[
                    'order_item_id' => $data['order_item_id'] ?? null,
                    'sku' => $data['sku'] ?? null,
                    'quantity' => (int) ($data['quantity'] ?? 1),
                ]];
            }

            $itemsById = $lockedOrder->items->keyBy('id');
            $selectedLines = [];
            $totalLineRefundCents = 0;
            $totalQty = 0;

            foreach ($requestedLines as $line) {
                $orderItem = null;
                if (!empty($line['order_item_id'])) {
                    $orderItem = $itemsById->get((int) $line['order_item_id']);
                } elseif (!empty($line['sku'])) {
                    $orderItem = $lockedOrder->items->firstWhere('sku', $line['sku']);
                }

                if (!$orderItem) {
                    throw ValidationException::withMessages([
                        'items' => ['Specified item does not belong to this order.'],
                    ]);
                }

                $qty = (int) ($line['quantity'] ?? 0);
                if ($qty <= 0) {
                    throw ValidationException::withMessages([
                        'quantity' => ['Return quantity must be at least 1.'],
                    ]);
                }

                $alreadyQty = $returnedByOrderItem[$orderItem->id] ?? 0;
                $remainingEligible = max(0, (int) $orderItem->quantity - $alreadyQty);

                if ($qty > $remainingEligible) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Requested return quantity ({$qty}) for '{$orderItem->title}' exceeds remaining eligible quantity ({$remainingEligible})."],
                    ]);
                }

                $returnedByOrderItem[$orderItem->id] = $alreadyQty + $qty;
                $lineAmountCents = (int) round((float) $orderItem->price * 100) * $qty;
                $totalLineRefundCents += $lineAmountCents;
                $totalQty += $qty;

                $selectedLines[] = [
                    'order_item' => $orderItem,
                    'quantity' => $qty,
                    'refund_amount' => round($lineAmountCents / 100, 2),
                ];
            }

            // Cap calculated maximum eligible refund by remaining refundable balance on order payments
            $remainingOrderRefundableCents = max(0, (int) round(((float) $lockedOrder->total_amount - (float) ($lockedOrder->refunded_amount ?? 0)) * 100));
            $cappedRefundAmount = round(min($totalLineRefundCents, $remainingOrderRefundableCents) / 100, 2);

            $returnId = $this->generateUniqueId();

            $storedImageUrls = [];
            foreach ($uploadedImages as $img) {
                if ($img instanceof UploadedFile) {
                    $path = Storage::disk('public')->putFile("returns/{$returnId}", $img);
                    if ($path) {
                        $storedImageUrls[] = Storage::disk('public')->url($path);
                    }
                }
            }

            $firstItem = $selectedLines[0]['order_item'];
            $payerDefault = (string) StoreSetting::getValue('return_shipping_payer', 'merchant');
            $reasonRaw = trim((string) $data['reason']);
            $reasonLabel = self::REASONS[$reasonRaw] ?? $reasonRaw;

            $returnReq = ReturnRequest::create([
                'id' => $returnId,
                'idempotency_key' => $idempotencyKey,
                'order_id' => $lockedOrder->id,
                'user_id' => $customer->id,
                'customer_name' => $lockedOrder->customer_name,
                'customer_email' => $lockedOrder->customer_email,
                'customer_phone' => $lockedOrder->customer_phone,
                'product_name' => count($selectedLines) > 1
                    ? "{$firstItem->title} (+" . (count($selectedLines) - 1) . " more)"
                    : $firstItem->title,
                'sku' => $firstItem->sku,
                'color' => $firstItem->color,
                'size' => $firstItem->size,
                'quantity' => $totalQty,
                'refund_amount' => $cappedRefundAmount,
                'refunded_amount' => 0.00,
                'status' => 'Requested',
                'requested_action' => $data['requested_action'] ?? 'Refund',
                'reason' => $reasonLabel,
                'customer_explanation' => $data['customer_explanation'] ?? null,
                'supporting_images' => !empty($storedImageUrls) ? $storedImageUrls : null,
                'return_method' => $data['return_method'] ?? null,
                'return_shipping_paid_by' => $payerDefault,
                'is_restocked' => false,
                'customer_address' => $lockedOrder->shipping_address,
            ]);

            foreach ($selectedLines as $line) {
                /** @var OrderItem $oi */
                $oi = $line['order_item'];
                ReturnItem::create([
                    'return_request_id' => $returnReq->id,
                    'order_item_id' => $oi->id,
                    'product_id' => $oi->product_id,
                    'variant_id' => $oi->variant_id,
                    'sku' => $oi->sku,
                    'product_name' => $oi->title,
                    'quantity' => $line['quantity'],
                    'refund_amount' => $line['refund_amount'],
                    'restocked' => false,
                ]);
            }

            ReturnStatusHistory::create([
                'return_request_id' => $returnReq->id,
                'previous_status' => null,
                'status' => 'Requested',
                'notes' => "Return submitted for reason: {$reasonLabel}",
                'changed_by' => $customer->id,
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $lockedOrder,
                'return.requested',
                "Return Request {$returnReq->id} Received",
                "We have received your return request {$returnReq->id} for order {$lockedOrder->order_number}.",
                ['return_id' => $returnReq->id]
            );

            return $returnReq->fresh(['items', 'statusHistory', 'order', 'refunds']);
        });
    }

    public function cancelByCustomer(ReturnRequest $returnReq, User $customer, ?string $reason = null): ReturnRequest
    {
        if ((int) $returnReq->user_id !== (int) $customer->id) {
            throw new AccessDeniedHttpException('You do not have permission to cancel this return request.');
        }

        if (!in_array($returnReq->status, self::CUSTOMER_CANCELLABLE, true)) {
            throw ValidationException::withMessages([
                'status' => ["Return in status '{$returnReq->status}' can no longer be cancelled by the customer."],
            ]);
        }

        return DB::transaction(function () use ($returnReq, $customer, $reason) {
            $locked = ReturnRequest::where('id', $returnReq->id)->lockForUpdate()->firstOrFail();
            $prev = $locked->status;
            $locked->update(['status' => 'Cancelled']);

            ReturnStatusHistory::create([
                'return_request_id' => $locked->id,
                'previous_status' => $prev,
                'status' => 'Cancelled',
                'notes' => $reason ?: 'Cancelled by customer',
                'changed_by' => $customer->id,
                'created_at' => now(),
            ]);

            return $locked->fresh(['items', 'statusHistory', 'order', 'refunds']);
        });
    }

    public function transitionStatus(
        ReturnRequest $returnReq,
        string $targetStatus,
        ?string $notes,
        User $admin,
        array $shippingUpdates = []
    ): ReturnRequest {
        if (!in_array($targetStatus, self::STATUSES, true)) {
            throw ValidationException::withMessages([
                'status' => ["Invalid return status '{$targetStatus}'."],
            ]);
        }

        return DB::transaction(function () use ($returnReq, $targetStatus, $notes, $admin, $shippingUpdates) {
            $locked = ReturnRequest::with(['order', 'items'])->where('id', $returnReq->id)->lockForUpdate()->firstOrFail();
            $prev = $locked->status;

            if ($prev !== $targetStatus) {
                $allowed = self::ALLOWED_TRANSITIONS[$prev] ?? [];
                if (!in_array($targetStatus, $allowed, true)) {
                    throw ValidationException::withMessages([
                        'status' => ["Return cannot transition from '{$prev}' to '{$targetStatus}'."],
                    ]);
                }
            }

            $updates = ['status' => $targetStatus];
            if (array_key_exists('carrier', $shippingUpdates)) {
                $updates['carrier'] = $shippingUpdates['carrier'];
            }
            if (array_key_exists('tracking_number', $shippingUpdates)) {
                $updates['tracking_number'] = $shippingUpdates['tracking_number'];
            }
            if (array_key_exists('return_shipment_status', $shippingUpdates)) {
                $updates['return_shipment_status'] = $shippingUpdates['return_shipment_status'];
            }
            if (array_key_exists('return_tracking_url', $shippingUpdates)) {
                $updates['return_tracking_url'] = $shippingUpdates['return_tracking_url'];
            }
            if (array_key_exists('return_shipping_paid_by', $shippingUpdates)) {
                $updates['return_shipping_paid_by'] = $shippingUpdates['return_shipping_paid_by'];
            }

            $locked->update($updates);

            ReturnStatusHistory::create([
                'return_request_id' => $locked->id,
                'previous_status' => $prev,
                'status' => $targetStatus,
                'notes' => $notes ?: "Status updated from {$prev} to {$targetStatus}",
                'changed_by' => $admin->id,
                'created_at' => now(),
            ]);

            if ($locked->order) {
                $eventMap = [
                    'Approved' => ['return.approved', "Return {$locked->id} Approved", "Your return request {$locked->id} has been approved."],
                    'Rejected' => ['return.rejected', "Return {$locked->id} Rejected", "Your return request {$locked->id} was declined" . ($notes ? ": {$notes}" : '.')],
                    'Received' => ['return.received', "Return {$locked->id} Received", "Our warehouse has received your returned item(s) for {$locked->id}."],
                ];
                if (isset($eventMap[$targetStatus])) {
                    [$evKey, $title, $msg] = $eventMap[$targetStatus];
                    OrderLifecycleNotification::dispatchForOrder($locked->order, $evKey, $title, $msg, ['return_id' => $locked->id]);
                }
            }

            return $locked->fresh(['items', 'statusHistory', 'order', 'refunds']);
        });
    }

    /**
     * Record physical inspection outcome and optionally restock resellable units idempotently.
     */
    public function recordInspection(ReturnRequest $returnReq, array $data, User $admin): ReturnRequest
    {
        $outcome = trim((string) ($data['inspection_outcome'] ?? ''));
        if (!in_array($outcome, self::INSPECTION_OUTCOMES, true)) {
            throw ValidationException::withMessages([
                'inspection_outcome' => ['Invalid inspection outcome supplied.'],
            ]);
        }

        return DB::transaction(function () use ($returnReq, $data, $outcome, $admin) {
            $locked = ReturnRequest::with(['order', 'items'])->where('id', $returnReq->id)->lockForUpdate()->firstOrFail();

            if (!in_array($locked->status, ['Received', 'Inspection'], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Return {$locked->id} must be in 'Received' or 'Inspection' status before recording inspection."],
                ]);
            }

            $prev = $locked->status;
            $acceptReturn = $outcome === 'Resellable'
                ? ($data['accept_return'] ?? true)
                : (bool) ($data['accept_return'] ?? false);

            $finalStatus = $acceptReturn ? 'Accepted' : 'Declined After Inspection';
            $shouldRestock = $outcome === 'Resellable' && !empty($data['restock']);

            $locked->update([
                'status' => $finalStatus,
                'inspection_outcome' => $outcome,
                'inspection_notes' => $data['inspection_notes'] ?? null,
                'inspected_by' => $admin->id,
                'inspected_at' => now(),
            ]);

            if ($shouldRestock && !$locked->is_restocked) {
                $restockedAny = false;
                foreach ($locked->items as $ri) {
                    if ($ri->restocked) {
                        continue;
                    }
                    $variantId = $ri->variant_id;
                    if (!$variantId && $ri->sku) {
                        $variantId = ProductVariant::where('sku', $ri->sku)->value('id');
                    }
                    if (!$variantId && $ri->product_id) {
                        $variantId = ProductVariant::where('product_id', $ri->product_id)->value('id');
                    }

                    if ($variantId) {
                        $this->inventoryService->restockVariant(
                            variantId: (int) $variantId,
                            quantity: (int) $ri->quantity,
                            reason: "Return {$locked->id} inspected ({$outcome}) and approved for resellable stock",
                            referenceId: $locked->id,
                            userId: $admin->id
                        );
                        $ri->update(['condition' => $outcome, 'restocked' => true]);
                        $restockedAny = true;
                    }
                }

                if ($restockedAny) {
                    $locked->update([
                        'is_restocked' => true,
                        'restocked_at' => now(),
                    ]);
                }
            } elseif (!empty($data['restock']) && $outcome !== 'Resellable') {
                throw ValidationException::withMessages([
                    'restock' => ["Cannot restock inventory when inspection outcome is '{$outcome}'."],
                ]);
            }

            ReturnStatusHistory::create([
                'return_request_id' => $locked->id,
                'previous_status' => $prev,
                'status' => $finalStatus,
                'notes' => "Inspection outcome: {$outcome}" . (!empty($data['inspection_notes']) ? " — {$data['inspection_notes']}" : ''),
                'changed_by' => $admin->id,
                'created_at' => now(),
            ]);

            if ($locked->order) {
                OrderLifecycleNotification::dispatchForOrder(
                    $locked->order,
                    'return.inspection_completed',
                    "Inspection Completed for Return {$locked->id}",
                    "Inspection finished ({$outcome}) for return {$locked->id}. Status: {$finalStatus}.",
                    ['return_id' => $locked->id, 'outcome' => $outcome]
                );
            }

            return $locked->fresh(['items', 'statusHistory', 'order', 'refunds']);
        });
    }

    /**
     * Coordinate verified refund via Phase 6 PaymentService after inspection approval.
     */
    public function processRefund(ReturnRequest $returnReq, array $data, User $admin): ReturnRequest
    {
        $locked = ReturnRequest::with(['order', 'items'])->findOrFail($returnReq->id);

        if (!in_array($locked->status, ['Accepted', 'Refund Pending'], true)) {
            throw ValidationException::withMessages([
                'status' => ["Return {$locked->id} must be 'Accepted' before refund initiation (current: {$locked->status})."],
            ]);
        }

        $order = $locked->order;
        if (!$order) {
            throw ValidationException::withMessages(['order' => ['Associated order not found.']]);
        }

        $returnEligibleRemaining = max(0, round((float) $locked->refund_amount - (float) $locked->refunded_amount, 2));
        $requestedAmount = isset($data['amount']) ? round((float) $data['amount'], 2) : $returnEligibleRemaining;

        if ($requestedAmount <= 0 || $requestedAmount > $returnEligibleRemaining) {
            throw ValidationException::withMessages([
                'amount' => ["Refund amount must be between 0.01 and the eligible return balance (\${$returnEligibleRemaining})."],
            ]);
        }

        $idempotencyKey = !empty($data['idempotency_key'])
            ? trim((string) $data['idempotency_key'])
            : "ret_ref_{$locked->id}_" . number_format($requestedAmount, 2, '', '');

        $prev = $locked->status;
        if ($prev !== 'Refund Pending') {
            $locked->update(['status' => 'Refund Pending']);
            ReturnStatusHistory::create([
                'return_request_id' => $locked->id,
                'previous_status' => $prev,
                'status' => 'Refund Pending',
                'notes' => "Initiated gateway refund of \${$requestedAmount}",
                'changed_by' => $admin->id,
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $order,
                'refund.initiated',
                "Refund Initiated for Return {$locked->id}",
                "A refund of \$" . number_format($requestedAmount, 2) . " has been initiated for return {$locked->id}.",
                ['return_id' => $locked->id, 'amount' => $requestedAmount]
            );
        }

        try {
            $refund = $this->paymentService->issueRefund(
                order: $order,
                amount: $requestedAmount,
                reason: $data['reason'] ?? "Return {$locked->id} settlement",
                adminUserId: $admin->id,
                idempotencyKey: $idempotencyKey
            );

            $refund->update(['return_request_id' => $locked->id]);
        } catch (ConflictHttpException $e) {
            throw $e;
        } catch (\Throwable $e) {
            OrderLifecycleNotification::dispatchForOrder(
                $order,
                'refund.failed',
                "Refund Attempt Failed for Return {$locked->id}",
                "The refund attempt of \$" . number_format($requestedAmount, 2) . " for return {$locked->id} could not be processed.",
                ['return_id' => $locked->id, 'amount' => $requestedAmount]
            );
            throw $e;
        }

        return DB::transaction(function () use ($locked, $refund, $admin, $order) {
            $fresh = ReturnRequest::where('id', $locked->id)->lockForUpdate()->firstOrFail();
            $newRefunded = round((float) $fresh->refunded_amount + (float) $refund->amount, 2);
            $nextStatus = $newRefunded + 0.001 >= (float) $fresh->refund_amount ? 'Completed' : 'Accepted';

            $prev = $fresh->status;
            $fresh->update([
                'refunded_amount' => $newRefunded,
                'status' => $nextStatus,
            ]);

            ReturnStatusHistory::create([
                'return_request_id' => $fresh->id,
                'previous_status' => $prev,
                'status' => $nextStatus,
                'notes' => "Verified refund {$refund->refund_reference} completed (\$" . number_format((float) $refund->amount, 2) . ')',
                'changed_by' => $admin->id,
                'created_at' => now(),
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $order->fresh(),
                'refund.completed',
                "Refund Completed for Return {$fresh->id}",
                "Your refund of \$" . number_format((float) $refund->amount, 2) . " ({$refund->refund_reference}) has been completed.",
                ['return_id' => $fresh->id, 'refund_reference' => $refund->refund_reference]
            );

            return $fresh->fresh(['items', 'statusHistory', 'order', 'refunds']);
        });
    }

    protected function generateUniqueId(): string
    {
        do {
            $id = 'RET-' . strtoupper(Str::random(6));
        } while (ReturnRequest::where('id', $id)->exists());

        return $id;
    }
}
