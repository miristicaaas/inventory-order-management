<?php

namespace App\Http\Controllers;

use App\Enums\OrderAction;
use App\Enums\OrderStatus;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orders) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'search' => ['nullable', 'string', 'max:100'],
        ]);
        $pattern = '%'.addcslashes(trim($filters['search'] ?? ''), '%_\\').'%';

        return OrderResource::collection(
            Order::query()->with(['warehouse', 'creator'])
                ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
                ->when($filters['search'] ?? null, fn ($q) => $q->where(
                    fn ($w) => $w->where('number', 'ilike', $pattern)->orWhere('customer_name', 'ilike', $pattern)
                ))
                ->orderByDesc('id')
                ->paginate(20)
        );
    }

    public function show(Order $order): OrderResource
    {
        return $this->detail($order);
    }

    public function store(Request $request): JsonResponse
    {
        $order = $this->orders->create($request->validate($this->rules()), $request->user());

        return $this->detail($order)->response()->setStatusCode(201);
    }

    public function update(Request $request, Order $order): OrderResource
    {
        Gate::authorize('update', $order);

        return $this->detail($this->orders->update($order, $request->validate($this->rules())));
    }

    public function transition(Request $request, Order $order, OrderAction $action): OrderResource
    {
        return $this->detail($this->orders->transition($order, $action, $request->user()));
    }

    private function detail(Order $order): OrderResource
    {
        return new OrderResource(Order::query()->with(['warehouse', 'creator', 'items.product', 'histories.user'])->findOrFail($order->id));
    }

    /** @return array<string, mixed> */
    private function rules(): array
    {
        return [
            'customer_name' => ['required', 'string', 'max:150'],
            'warehouse_id' => ['required', 'integer', Rule::exists('warehouses', 'id')],
            'note' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'between:1,50'],
            'items.*.product_id' => ['required', 'integer', 'distinct', Rule::exists('products', 'id')->where('is_active', true)],
            'items.*.quantity' => ['required', 'integer', 'between:1,100000'],
        ];
    }
}
