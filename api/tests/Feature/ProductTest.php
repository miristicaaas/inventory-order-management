<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Product;
use App\Models\Warehouse;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class ProductTest extends TestCase
{
    private const VALID = ['sku' => 'KOPI-01', 'name' => 'Kopi', 'unit' => 'pak', 'price' => 25000, 'reorder_level' => 5];

    public function test_admin_creates_and_updates_product(): void
    {
        $this->actingAs($this->user());
        $id = $this->postJson('/api/products', self::VALID)->assertCreated()->assertJsonPath('data.available', 0)->json('data.id');

        $this->putJson("/api/products/{$id}", [...self::VALID, 'price' => 30000, 'is_active' => false])
            ->assertOk()->assertJsonPath('data.price', 30000)->assertJsonPath('data.is_active', false);
    }

    #[TestWith([Role::Warehouse])]
    #[TestWith([Role::Sales])]
    public function test_other_roles_cannot_change_products(Role $role): void
    {
        $this->actingAs($this->user($role))->postJson('/api/products', self::VALID)->assertForbidden();
        $this->assertDatabaseCount('products', 0);
    }

    public function test_sku_must_be_unique_and_well_formed(): void
    {
        $this->actingAs($this->user());
        Product::factory()->create(['sku' => 'KOPI-01']);

        $this->postJson('/api/products', self::VALID)->assertJsonValidationErrors('sku');
        $this->postJson('/api/products', [...self::VALID, 'sku' => 'kopi 01'])->assertJsonValidationErrors('sku');
        $this->postJson('/api/products', [...self::VALID, 'sku' => 'KOPI-02', 'price' => -1])->assertJsonValidationErrors('price');
    }

    public function test_search_treats_wildcards_as_plain_text(): void
    {
        $this->actingAs($this->user());
        Product::factory()->create(['name' => 'Gula 100% Murni']);
        Product::factory()->create(['name' => 'Garam']);

        $this->getJson('/api/products?search=%25')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Gula 100% Murni');
        $this->getJson('/api/products?search=gAraM')->assertJsonCount(1, 'data');
    }

    public function test_low_stock_adds_up_all_warehouses(): void
    {
        $a = Warehouse::factory()->create();
        $b = Warehouse::factory()->create();
        $enough = $this->productWithStock($a, 3, ['reorder_level' => 5]);
        $this->actingAs($this->user())->postJson('/api/stock-receipts', ['product_id' => $enough->id, 'warehouse_id' => $b->id, 'quantity' => 3]);
        $low = $this->productWithStock($a, 5, ['reorder_level' => 5]);
        $empty = Product::factory()->create(['reorder_level' => 1]);

        $ids = collect($this->getJson('/api/products?low_stock=1')->assertOk()->json('data'))->pluck('id')->sort()->values()->all();
        $this->assertSame([$low->id, $empty->id], $ids);
        $this->getJson('/api/dashboard')->assertOk()->assertJsonPath('low_stock_count', 2);
        $this->getJson("/api/products?search={$enough->sku}&warehouse_id={$b->id}")->assertJsonPath('data.0.available', 3);
    }
}
