<?php

namespace App\Http\Controllers;

use App\Http\Resources\StockMovementResource;
use App\Models\Product;
use App\Models\Stock;
use App\Models\StockMovement;
use App\Models\Warehouse;
use App\Services\StockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class StockController extends Controller
{
    public function __construct(private readonly StockService $stock) {}

    public function warehouses(): JsonResponse
    {
        return response()->json(['data' => Warehouse::query()->orderBy('code')->get(['id', 'code', 'name'])]);
    }

    /** Rincian stok satu produk per gudang. */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['product_id' => ['required', 'integer', Rule::exists('products', 'id')]]);
        $stocks = Stock::query()->where('product_id', $data['product_id'])->get()->keyBy('warehouse_id');

        return response()->json(['data' => Warehouse::query()->orderBy('code')->get()->map(fn (Warehouse $warehouse) => [
            'warehouse' => $warehouse->only(['id', 'code', 'name']),
            'on_hand' => $stocks->get($warehouse->id)?->on_hand ?? 0,
            'reserved' => $stocks->get($warehouse->id)?->reserved ?? 0,
            'available' => $stocks->get($warehouse->id)?->available() ?? 0,
        ])]);
    }

    public function movements(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'product_id' => ['nullable', 'integer'],
            'warehouse_id' => ['nullable', 'integer'],
            'type' => ['nullable', Rule::in(['receipt', 'adjustment', 'shipment'])],
        ]);

        return StockMovementResource::collection(
            StockMovement::query()->with(['product', 'warehouse', 'user', 'order'])
                ->where(array_filter($filters))
                ->orderByDesc('id')
                ->paginate(20)
        );
    }

    public function receive(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->targetRules(),
            'quantity' => ['required', 'integer', 'between:1,1000000'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $movement = $this->stock->receive($data['product_id'], $data['warehouse_id'], $data['quantity'], $request->user(), $data['note'] ?? null);

        return $this->created($movement);
    }

    public function adjust(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->targetRules(),
            'counted' => ['required', 'integer', 'between:0,10000000'],
            'note' => ['required', 'string', 'max:255'], // Penyesuaian wajib punya alasan.
        ]);
        $movement = $this->stock->adjust($data['product_id'], $data['warehouse_id'], $data['counted'], $request->user(), $data['note']);

        return $this->created($movement);
    }

    /** @return array<string, mixed> */
    private function targetRules(): array
    {
        return [
            'product_id' => ['required', 'integer', Rule::exists(Product::class, 'id')],
            'warehouse_id' => ['required', 'integer', Rule::exists(Warehouse::class, 'id')],
        ];
    }

    private function created(StockMovement $movement): JsonResponse
    {
        return (new StockMovementResource($movement->load(['product', 'warehouse', 'user', 'order'])))->response()->setStatusCode(201);
    }
}
