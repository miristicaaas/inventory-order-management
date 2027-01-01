<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'low_stock' => ['nullable', 'boolean'],
            'active' => ['nullable', 'boolean'],
            'warehouse_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $products = Product::query()->withStockTotals(isset($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null)
            ->search($filters['search'] ?? null)
            ->when($request->boolean('low_stock'), fn ($q) => $q->lowStock())
            ->when($request->boolean('active'), fn ($q) => $q->where('products.is_active', true))
            ->orderBy('products.name')->orderBy('products.id')
            ->paginate($filters['per_page'] ?? 20);

        return ProductResource::collection($products);
    }

    public function show(Product $product): ProductResource
    {
        return $this->present($product);
    }

    public function store(Request $request): JsonResponse
    {
        $product = Product::create($request->validate($this->rules()));

        return $this->present($product)->response()->setStatusCode(201);
    }

    /** Produk tidak dihapus karena dipakai riwayat; cukup dinonaktifkan lewat is_active. */
    public function update(Request $request, Product $product): ProductResource
    {
        $product->update($request->validate($this->rules($product)));

        return $this->present($product);
    }

    private function present(Product $product): ProductResource
    {
        return new ProductResource(Product::query()->withStockTotals()->findOrFail($product->id));
    }

    /** @return array<string, mixed> */
    private function rules(?Product $product = null): array
    {
        return [
            'sku' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9][A-Z0-9-]*$/', Rule::unique('products')->ignore($product)],
            'name' => ['required', 'string', 'max:150'],
            'unit' => ['required', 'string', 'max:20'],
            'price' => ['required', 'integer', 'between:0,1000000000'],
            'reorder_level' => ['required', 'integer', 'between:0,1000000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
