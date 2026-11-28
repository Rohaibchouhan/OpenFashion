<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\CustomerAddress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerAddressV1Controller extends Controller
{
    protected function transform(CustomerAddress $addr): array
    {
        return [
            'id' => $addr->id,
            'isDefault' => (bool) $addr->is_default,
            'title' => $addr->title,
            'fullName' => $addr->full_name,
            'street' => $addr->street,
            'city' => $addr->city,
            'state' => $addr->state,
            'postalCode' => $addr->postal_code,
            'country' => $addr->country,
            'phone' => $addr->phone,
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $addresses = $request->user()
            ->addresses()
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get()
            ->map(fn (CustomerAddress $a) => $this->transform($a))
            ->values();

        return ApiResponse::success(['addresses' => $addresses], 'Customer addresses retrieved successfully.');
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'title' => 'required|string|max:100',
            'full_name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:30',
            'street' => 'required|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'nullable|string|max:100',
            'postal_code' => 'required|string|max:20',
            'country' => 'required|string|max:100',
            'is_default' => 'sometimes|boolean',
        ]);

        $address = DB::transaction(function () use ($user, $validated) {
            if (!empty($validated['is_default'])) {
                $user->addresses()->update(['is_default' => false]);
            }

            return $user->addresses()->create($validated);
        });

        return ApiResponse::success([
            'address' => $this->transform($address),
        ], 'Address saved successfully.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $address = CustomerAddress::findOrFail($id);
        if ((int) $address->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to modify this address.', 403);
        }

        $validated = $request->validate([
            'title' => 'sometimes|string|max:100',
            'full_name' => 'sometimes|string|max:255',
            'phone' => 'sometimes|nullable|string|max:30',
            'street' => 'sometimes|string|max:255',
            'city' => 'sometimes|string|max:100',
            'state' => 'sometimes|nullable|string|max:100',
            'postal_code' => 'sometimes|string|max:20',
            'country' => 'sometimes|string|max:100',
            'is_default' => 'sometimes|boolean',
        ]);

        DB::transaction(function () use ($request, $address, $validated) {
            if (!empty($validated['is_default'])) {
                $request->user()->addresses()->where('id', '!=', $address->id)->update(['is_default' => false]);
            }
            $address->update($validated);
        });

        return ApiResponse::success([
            'address' => $this->transform($address->fresh()),
        ], 'Address updated successfully.');
    }

    public function setDefault(Request $request, int $id): JsonResponse
    {
        $address = CustomerAddress::findOrFail($id);
        if ((int) $address->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to modify this address.', 403);
        }

        DB::transaction(function () use ($request, $address) {
            $request->user()->addresses()->update(['is_default' => false]);
            $address->update(['is_default' => true]);
        });

        return ApiResponse::success([
            'address' => $this->transform($address->fresh()),
        ], 'Default address updated.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $address = CustomerAddress::findOrFail($id);
        if ((int) $address->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to delete this address.', 403);
        }

        $address->delete();

        return ApiResponse::success([], 'Address deleted successfully.');
    }
}
