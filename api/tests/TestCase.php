<?php

namespace Tests;

use App\Enums\Role;
use App\Models\Product;
use App\Models\Stock;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\StockService;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use LazilyRefreshDatabase;

    protected function user(Role $role = Role::Admin): User
    {
        return User::factory()->role($role)->create();
    }

    protected function productWithStock(Warehouse $warehouse, int $quantity, array $attributes = []): Product
    {
        $product = Product::factory()->create($attributes);
        if ($quantity > 0) {
            app(StockService::class)->receive($product->id, $warehouse->id, $quantity, $this->user(), null);
        }

        return $product;
    }

    protected function stock(Product $product, Warehouse $warehouse): array
    {
        $stock = Stock::query()->where(['product_id' => $product->id, 'warehouse_id' => $warehouse->id])->first();

        return [$stock?->on_hand ?? 0, $stock?->reserved ?? 0];
    }
}
