<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\CustomerResource;
use App\Http\Resources\V1\ExchangeResource;
use App\Http\Resources\V1\OrderResource;
use App\Http\Resources\V1\ReturnResource;
use App\Models\CustomerProfile;
use App\Models\Exchange;
use App\Models\Order;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminCustomerV1Controller extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', ''));
        $tier = trim((string) $request->query('tier', ''));
        $activity = trim((string) $request->query('activity', ''));
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');
        $sort = (string) $request->query('sort', 'newest');

        $query = User::query()
            ->where('role', 'Customer')
            ->with(['profile', 'addresses'])
            ->withCount([
                'orders as completed_orders_count' => fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']),
            ])
            ->withSum([
                'orders as paid_spend_sum' => fn ($q) => $q->whereIn('payment_status', ['Paid', 'Partially Refunded']),
            ], 'total_amount')
            ->withMax([
                'orders as last_order_at' => fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']),
            ], 'created_at');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($status !== '' && in_array($status, ['Active', 'Inactive', 'Suspended'], true)) {
            $query->where('status', $status);
        }

        if ($tier !== '' && in_array($tier, ['VIP', 'Regular'], true)) {
            $query->whereHas('profile', fn ($q) => $q->where('membership_tier', $tier));
        }

        if ($dateFrom) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }
        if ($dateTo) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        if ($activity === 'with_orders') {
            $query->whereHas('orders', fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']));
        } elseif ($activity === 'no_orders') {
            $query->whereDoesntHave('orders', fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']));
        } elseif ($activity === 'repeat') {
            $query->has('orders', '>=', 2);
        }

        match ($sort) {
            'oldest' => $query->orderBy('created_at', 'asc'),
            'name_asc' => $query->orderBy('name', 'asc'),
            'name_desc' => $query->orderBy('name', 'desc'),
            'spend_desc' => $query->orderByDesc('paid_spend_sum'),
            'orders_desc' => $query->orderByDesc('completed_orders_count'),
            default => $query->orderByDesc('created_at'),
        };

        $paginated = $query->paginate($perPage);

        $totalCustomers = User::where('role', 'Customer')->count();
        $activeCount = User::where('role', 'Customer')->where('status', 'Active')->count();
        $vipCount = User::where('role', 'Customer')
            ->whereHas('profile', fn ($q) => $q->where('membership_tier', 'VIP'))
            ->count();

        return ApiResponse::success([
            'customers' => $paginated->getCollection()
                ->map(fn (User $u) => (new CustomerResource($u))->toArray($request))
                ->values(),
            'summary' => [
                'total' => $totalCustomers,
                'activeCount' => $activeCount,
                'vipCount' => $vipCount,
                'regularCount' => max(0, $totalCustomers - $vipCount),
            ],
        ], 'Customers retrieved successfully.', 200, [
            'current_page' => $paginated->currentPage(),
            'last_page' => $paginated->lastPage(),
            'per_page' => $paginated->perPage(),
            'total' => $paginated->total(),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $customer = User::where('role', 'Customer')
            ->with([
                'profile',
                'addresses',
                'orders' => fn ($q) => $q->with(['items', 'payments', 'refunds'])->orderByDesc('created_at')->limit(20),
            ])
            ->withCount([
                'orders as completed_orders_count' => fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']),
            ])
            ->withSum([
                'orders as paid_spend_sum' => fn ($q) => $q->whereIn('payment_status', ['Paid', 'Partially Refunded']),
            ], 'total_amount')
            ->withMax([
                'orders as last_order_at' => fn ($q) => $q->whereNotIn('status', ['Cancelled', 'Failed']),
            ], 'created_at')
            ->findOrFail($id);

        $returns = ReturnRequest::with(['items.orderItem'])
            ->where('user_id', $customer->id)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn ($r) => (new ReturnResource($r, true))->toArray($request))
            ->values();

        $exchanges = Exchange::with(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant'])
            ->where('user_id', $customer->id)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn ($e) => (new ExchangeResource($e, true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'customer' => (new CustomerResource($customer, true))->toArray($request),
            'returns' => $returns,
            'exchanges' => $exchanges,
        ], 'Customer details retrieved successfully.');
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $customer = User::where('role', 'Customer')->with('profile')->findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'phone' => 'nullable|string|max:30',
            'membership_tier' => 'sometimes|required|string|in:Regular,VIP',
            'gender_preference' => 'nullable|string|max:50',
            'notes' => 'nullable|string|max:2000',
        ]);

        $before = [
            'name' => $customer->name,
            'phone' => $customer->phone,
            'membership_tier' => $customer->profile?->membership_tier,
            'notes' => $customer->profile?->notes,
        ];

        DB::transaction(function () use ($customer, $validated) {
            $userUpdates = [];
            if (array_key_exists('name', $validated)) {
                $userUpdates['name'] = $validated['name'];
            }
            if (array_key_exists('phone', $validated)) {
                $userUpdates['phone'] = $validated['phone'];
            }
            if (!empty($userUpdates)) {
                $customer->update($userUpdates);
            }

            $profileUpdates = [];
            foreach (['membership_tier', 'gender_preference', 'notes'] as $field) {
                if (array_key_exists($field, $validated)) {
                    $profileUpdates[$field] = $validated[$field];
                }
            }
            if (!empty($profileUpdates)) {
                CustomerProfile::updateOrCreate(
                    ['user_id' => $customer->id],
                    $profileUpdates
                );
            }
        });

        $customer->refresh()->load(['profile', 'addresses']);
        ActivityLogger::log(
            $request,
            'customer.updated',
            $customer,
            "Updated customer profile for {$customer->email}",
            ['before' => $before, 'after' => $validated]
        );

        return ApiResponse::success([
            'customer' => (new CustomerResource($customer))->toArray($request),
        ], 'Customer updated successfully.');
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $customer = User::where('role', 'Customer')->findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|string|in:Active,Inactive,Suspended',
            'reason' => 'nullable|string|max:500',
        ]);

        $oldStatus = $customer->status;
        $newStatus = $validated['status'];

        DB::transaction(function () use ($customer, $newStatus) {
            $customer->update(['status' => $newStatus]);
            if ($newStatus !== 'Active') {
                $customer->tokens()->delete();
            }
        });

        ActivityLogger::log(
            $request,
            'customer.status_updated',
            $customer,
            "Changed customer {$customer->email} status from {$oldStatus} to {$newStatus}",
            ['before' => ['status' => $oldStatus], 'after' => ['status' => $newStatus], 'reason' => $validated['reason'] ?? null]
        );

        return ApiResponse::success([
            'customer' => (new CustomerResource($customer->fresh(['profile', 'addresses'])))->toArray($request),
            'status' => $newStatus,
        ], "Customer status updated to {$newStatus}.");
    }

    public function orders(Request $request, int $id): JsonResponse
    {
        $customer = User::where('role', 'Customer')->findOrFail($id);
        $perPage = max(1, min(50, (int) $request->query('per_page', 15)));

        $orders = Order::with(['items', 'payments', 'refunds'])
            ->where('user_id', $customer->id)
            ->orderByDesc('created_at')
            ->paginate($perPage);

        return ApiResponse::success([
            'orders' => $orders->getCollection()
                ->map(fn (Order $o) => (new OrderResource($o, true))->toArray($request))
                ->values(),
        ], 'Customer orders retrieved successfully.', 200, [
            'current_page' => $orders->currentPage(),
            'last_page' => $orders->lastPage(),
            'per_page' => $orders->perPage(),
            'total' => $orders->total(),
        ]);
    }

    public function addresses(int $id): JsonResponse
    {
        $customer = User::where('role', 'Customer')->with('addresses')->findOrFail($id);

        return ApiResponse::success([
            'addresses' => $customer->addresses->map(fn ($addr) => [
                'id' => $addr->id,
                'label' => $addr->label,
                'recipientName' => $addr->full_name ?? $addr->recipient_name,
                'phone' => $addr->phone,
                'street' => $addr->street,
                'city' => $addr->city,
                'state' => $addr->state,
                'postalCode' => $addr->postal_code,
                'country' => $addr->country,
                'isDefault' => (bool) $addr->is_default,
            ])->values(),
        ], 'Customer addresses retrieved successfully.');
    }
}
