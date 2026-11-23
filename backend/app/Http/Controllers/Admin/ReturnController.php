<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReturnController extends Controller
{
    public function __construct(protected InventoryService $inventoryService) {}

    /**
     * List returns matching the simplified table columns.
     */
    public function index(Request $request): JsonResponse
    {
        $query = ReturnRequest::query();

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', "%{$search}%")
                  ->orWhere('order_id', 'like', "%{$search}%")
                  ->orWhere('customer_name', 'like', "%{$search}%")
                  ->orWhere('product_name', 'like', "%{$search}%");
            });
        }

        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $paginated = $query->orderBy('created_at', 'desc')->paginate($perPage);

        $items = collect($paginated->items())->map(function ($r) {
            return [
                'id' => $r->id,
                'orderId' => $r->order_id,
                'customerName' => $r->customer_name,
                'productName' => $r->product_name,
                'refundAmount' => '$' . number_format((float) $r->refund_amount, 2),
                'refundAmountRaw' => (float) $r->refund_amount,
                'status' => $r->status,
                'date' => $r->created_at->format('Y-m-d'),
                'sku' => $r->sku,
                'reason' => $r->reason,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Return details page data.
     */
    public function show(string $id): JsonResponse
    {
        $r = ReturnRequest::with('order.items')->findOrFail($id);

        return response()->json([
            'success' => true,
            'return' => [
                'id' => $r->id,
                'orderId' => $r->order_id,
                'status' => $r->status,
                'date' => $r->created_at->format('Y-m-d'),
                'customerName' => $r->customer_name,
                'refundAmount' => '$' . number_format((float) $r->refund_amount, 2),
                'refundAmountRaw' => (float) $r->refund_amount,
                'customer' => [
                    'id' => 'CUST-' . ($r->user_id ?? '089'),
                    'name' => $r->customer_name,
                    'email' => $r->customer_email,
                    'phone' => $r->customer_phone ?? '+33 1 42 68 55 12',
                    'type' => 'VIP Patron (Platinum)',
                    'billingAddress' => $r->customer_address ?? [
                        'street' => '14 Boulevard Saint-Germain, Apt 5',
                        'city' => 'Paris',
                        'postalCode' => '75005',
                        'country' => 'France',
                    ],
                    'shippingAddress' => $r->customer_address ?? [
                        'street' => '14 Boulevard Saint-Germain, Apt 5',
                        'city' => 'Paris',
                        'postalCode' => '75005',
                        'country' => 'France',
                    ],
                ],
                'product' => [
                    'name' => $r->product_name,
                    'sku' => $r->sku,
                    'category' => 'Outerwear & Tailoring',
                    'size' => $r->size ?? 'M / 38',
                    'color' => $r->color ?? 'Warm Ivory',
                    'quantity' => $r->quantity,
                    'originalPrice' => (float) $r->refund_amount,
                    'discount' => 0.00,
                    'finalPrice' => (float) $r->refund_amount,
                    'image' => 'https://images.unsplash.com/photo-1539533018447-63fcce667883?q=80&w=800&auto=format&fit=crop',
                ],
                'returnInfo' => [
                    'reason' => $r->reason,
                    'customerExplanation' => $r->customer_explanation,
                    'requestedAction' => $r->requested_action,
                    'requestedDate' => $r->created_at->format('Y-m-d'),
                    'returnMethod' => $r->return_method ?? 'Maison White-Glove Chauffeur Pickup',
                    'shippingInfo' => [
                        'carrier' => $r->carrier ?? 'Maison White-Glove Courier',
                        'trackingNumber' => $r->tracking_number ?? 'VEL-RET-PAR-8912',
                        'service' => 'Personal Diplomatic Chauffeur',
                        'status' => 'Delivered to Atelier Workshop',
                    ],
                    'customerNotes' => 'Please inspect pristine condition upon arrival.',
                    'evidenceImages' => [
                        'https://images.unsplash.com/photo-1539533018447-63fcce667883?q=80&w=800&auto=format&fit=crop'
                    ],
                ],
                'financial' => [
                    'originalPaymentMethod' => 'Visa Centurion •••• 4242',
                    'paidAmount' => (float) $r->refund_amount,
                    'requestedRefund' => (float) $r->refund_amount,
                    'restockingFee' => 0.00,
                    'netRefund' => (float) $r->refund_amount,
                    'refundDestination' => 'Original Payment Method',
                ],
                'isRestocked' => (bool) $r->is_restocked,
            ],
        ]);
    }

    /**
     * Update return status and optionally restock inventory.
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $r = ReturnRequest::findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|string|in:Pending Review,Inspection Passed,Approved & Refunded,Rejected',
            'inspectionNotes' => 'nullable|string|max:1000',
            'restock' => 'nullable|boolean',
        ]);

        $r->status = $validated['status'];
        if (!empty($validated['inspectionNotes'])) {
            $r->inspection_notes = $validated['inspectionNotes'];
        }

        // Restock variant if approved and requested
        if ($validated['status'] === 'Approved & Refunded' && !empty($validated['restock']) && !$r->is_restocked) {
            $variant = ProductVariant::where('sku', $r->sku)->first();
            if ($variant) {
                $this->inventoryService->restockVariant(
                    $variant->id,
                    $r->quantity,
                    "Return {$r->id} approved - garment restocked to atelier inventory",
                    $r->id,
                    $request->user()->id
                );
                $r->is_restocked = true;
            }
        }

        $r->save();

        return response()->json([
            'success' => true,
            'message' => "Return status updated to {$validated['status']}.",
            'return' => $r,
        ]);
    }
}
