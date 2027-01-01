<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Product;
use App\Models\Stock;
use App\Models\StockMovement;
use App\Models\Warehouse;
use Illuminate\Database\QueryException;
use LogicException;
use Tests\TestCase;

class StockTest extends TestCase
{
    public function test_receipt_increases_stock_and_writes_history(): void
    {
        $warehouse = Warehouse::factory()->create();
        $product = Product::factory()->create();
        $this->actingAs($this->user(Role::Warehouse));

        foreach ([10 => 10, 4 => 14] as $quantity => $balance) {
            $this->postJson('/api/stock-receipts', ['product_id' => $product->id, 'warehouse_id' => $warehouse->id, 'quantity' => $quantity])
                ->assertCreated()->assertJsonPath('data.balance_after', $balance);
        }
        $this->assertSame([14, 0], $this->stock($product, $warehouse));
        $this->getJson("/api/stock-movements?product_id={$product->id}")->assertJsonCount(2, 'data');
    }

    public function test_adjustment_records_the_difference_and_needs_a_reason(): void
    {
        $warehouse = Warehouse::factory()->create();
        $product = $this->productWithStock($warehouse, 10);
        $this->actingAs($this->user(Role::Warehouse));
        $payload = ['product_id' => $product->id, 'warehouse_id' => $warehouse->id, 'counted' => 7];

        $this->postJson('/api/stock-adjustments', $payload)->assertJsonValidationErrors('note');
        $this->postJson('/api/stock-adjustments', [...$payload, 'note' => 'Rusak'])->assertCreated()->assertJsonPath('data.quantity', -3);
        $this->postJson('/api/stock-adjustments', [...$payload, 'note' => 'Ulang'])->assertConflict();
        $this->assertSame([7, 0], $this->stock($product, $warehouse));
    }

    public function test_sales_cannot_change_stock(): void
    {
        $warehouse = Warehouse::factory()->create();
        $product = Product::factory()->create();

        $this->actingAs($this->user(Role::Sales))
            ->postJson('/api/stock-receipts', ['product_id' => $product->id, 'warehouse_id' => $warehouse->id, 'quantity' => 5])->assertForbidden();
        $this->assertSame([0, 0], $this->stock($product, $warehouse));
    }

    public function test_history_is_append_only(): void
    {
        $this->productWithStock(Warehouse::factory()->create(), 5);

        $this->expectException(LogicException::class);
        StockMovement::query()->firstOrFail()->update(['quantity' => 99]);
    }

    public function test_database_itself_rejects_negative_stock(): void
    {
        $this->productWithStock(Warehouse::factory()->create(), 5);

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('stocks_never_negative');
        Stock::query()->update(['on_hand' => -1]);
    }
}
