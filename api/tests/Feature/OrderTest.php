<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Product;
use App\Models\User;
use App\Models\Warehouse;
use Tests\TestCase;

class OrderTest extends TestCase
{
    private Warehouse $warehouse;

    private Product $product;

    private User $admin;

    private User $keeper;

    private User $sales;

    protected function setUp(): void
    {
        parent::setUp();
        $this->warehouse = Warehouse::factory()->create();
        $this->product = $this->productWithStock($this->warehouse, 10, ['price' => 15000]);
        $this->admin = $this->user();
        $this->keeper = $this->user(Role::Warehouse);
        $this->sales = $this->user(Role::Sales);
    }

    private function payload(int $quantity = 4, ?Product $product = null): array
    {
        return [
            'customer_name' => 'Kedai Uji',
            'warehouse_id' => $this->warehouse->id,
            'items' => [['product_id' => ($product ?? $this->product)->id, 'quantity' => $quantity]],
        ];
    }

    private function draft(int $quantity = 4): int
    {
        return $this->actingAs($this->sales)->postJson('/api/orders', $this->payload($quantity))->assertCreated()->json('data.id');
    }

    private function act(User $user, int $order, string $action)
    {
        return $this->actingAs($user)->postJson("/api/orders/{$order}/{$action}");
    }

    public function test_full_flow_moves_stock_at_the_right_moments(): void
    {
        $id = $this->draft();
        $this->assertSame([10, 0], $this->stock($this->product, $this->warehouse), 'Draf tidak menyentuh stok.');

        $this->act($this->admin, $id, 'approve')->assertOk()->assertJsonPath('data.status', 'approved');
        $this->assertSame([10, 4], $this->stock($this->product, $this->warehouse), 'Disetujui: stok dialokasikan.');

        $this->act($this->keeper, $id, 'ship')->assertOk();
        $this->assertSame([6, 0], $this->stock($this->product, $this->warehouse), 'Dikirim: stok fisik berkurang.');
        $this->assertDatabaseHas('stock_movements', ['order_id' => $id, 'type' => 'shipment', 'quantity' => -4, 'balance_after' => 6]);

        $this->act($this->sales, $id, 'complete')->assertOk()->assertJsonPath('data.actions', [])->assertJsonCount(4, 'data.histories');
    }

    public function test_price_comes_from_the_server_and_is_frozen(): void
    {
        $payload = $this->payload(2);
        $payload['items'][0]['unit_price'] = 1;
        $payload['total'] = 1;
        $id = $this->actingAs($this->sales)->postJson('/api/orders', $payload)->assertCreated()->assertJsonPath('data.total', 30000)->json('data.id');

        $this->product->update(['price' => 99000]);
        $this->getJson("/api/orders/{$id}")->assertJsonPath('data.total', 30000)->assertJsonPath('data.items.0.unit_price', 15000);
    }

    public function test_approval_fails_without_enough_stock_and_changes_nothing(): void
    {
        $other = $this->productWithStock($this->warehouse, 1);
        $payload = $this->payload(4);
        $payload['items'][] = ['product_id' => $other->id, 'quantity' => 2];
        $id = $this->actingAs($this->sales)->postJson('/api/orders', $payload)->json('data.id');

        $this->act($this->admin, $id, 'approve')->assertConflict()
            ->assertJsonCount(1, 'details')->assertJsonPath('details.0.sku', $other->sku)->assertJsonPath('details.0.available', 1);
        $this->assertSame([10, 0], $this->stock($this->product, $this->warehouse));
        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'draft']);
    }

    public function test_reserved_stock_is_not_sold_twice(): void
    {
        $first = $this->draft(7);
        $second = $this->draft(4);

        $this->act($this->admin, $first, 'approve')->assertOk();
        $this->act($this->admin, $second, 'approve')->assertConflict()->assertJsonPath('details.0.available', 3);

        $this->act($this->admin, $first, 'cancel')->assertOk();
        $this->assertSame([10, 0], $this->stock($this->product, $this->warehouse));
        $this->act($this->admin, $second, 'approve')->assertOk();
    }

    public function test_adjustment_cannot_go_below_reserved_stock(): void
    {
        $this->act($this->admin, $this->draft(6), 'approve')->assertOk();

        $this->postJson('/api/stock-adjustments', [
            'product_id' => $this->product->id, 'warehouse_id' => $this->warehouse->id, 'counted' => 5, 'note' => 'Hilang',
        ])->assertConflict();
        $this->assertSame([10, 6], $this->stock($this->product, $this->warehouse));
    }

    public function test_steps_cannot_be_skipped_or_repeated(): void
    {
        $id = $this->draft();
        $this->act($this->admin, $id, 'ship')->assertConflict();
        $this->act($this->admin, $id, 'approve')->assertOk();
        $this->act($this->admin, $id, 'approve')->assertConflict();
        $this->assertSame([10, 4], $this->stock($this->product, $this->warehouse), 'Klik ganda tidak mengalokasikan dua kali.');
        $this->act($this->admin, $id, 'ship')->assertOk();
        $this->act($this->admin, $id, 'cancel')->assertConflict();
    }

    public function test_each_role_only_gets_its_own_actions(): void
    {
        $id = $this->draft();
        $this->getJson("/api/orders/{$id}")->assertJsonPath('data.actions', ['edit', 'cancel']);
        $this->act($this->sales, $id, 'approve')->assertForbidden();
        $this->act($this->keeper, $id, 'approve')->assertForbidden();
        $this->actingAs($this->keeper)->postJson('/api/orders', $this->payload())->assertForbidden();

        $this->act($this->admin, $id, 'approve')->assertOk()->assertJsonPath('data.actions', ['ship', 'cancel']);
        $this->act($this->sales, $id, 'ship')->assertForbidden();
        $this->act($this->sales, $id, 'cancel')->assertForbidden();
    }

    public function test_sales_cannot_edit_or_cancel_a_colleagues_order(): void
    {
        $id = $this->draft();
        $colleague = $this->user(Role::Sales);

        $this->actingAs($colleague)->putJson("/api/orders/{$id}", $this->payload(1))->assertForbidden();
        $this->act($colleague, $id, 'cancel')->assertForbidden();
    }

    public function test_only_drafts_can_be_edited(): void
    {
        $id = $this->draft(4);
        $this->actingAs($this->sales)->putJson("/api/orders/{$id}", $this->payload(2))->assertOk()->assertJsonPath('data.total', 30000);
        $this->act($this->admin, $id, 'approve')->assertOk();

        $this->actingAs($this->sales)->putJson("/api/orders/{$id}", $this->payload(9))->assertConflict();
        $this->assertSame([10, 2], $this->stock($this->product, $this->warehouse));
    }

    public function test_invalid_items_are_rejected(): void
    {
        $this->actingAs($this->sales);
        $duplicate = $this->payload();
        $duplicate['items'][] = $duplicate['items'][0];
        $inactive = Product::factory()->create(['is_active' => false]);

        $this->postJson('/api/orders', $duplicate)->assertJsonValidationErrors('items.0.product_id');
        $this->postJson('/api/orders', $this->payload(1, $inactive))->assertJsonValidationErrors('items.0.product_id');
        $this->postJson('/api/orders', $this->payload(0))->assertJsonValidationErrors('items.0.quantity');
        $this->postJson('/api/orders', [...$this->payload(), 'items' => []])->assertJsonValidationErrors('items');
    }

    public function test_dashboard_counts_shipped_orders_today(): void
    {
        $id = $this->draft(2);
        $this->act($this->admin, $id, 'approve');
        $this->act($this->admin, $id, 'ship');

        $this->getJson('/api/dashboard')->assertOk()
            ->assertJsonPath('orders_by_status.shipped', 1)
            ->assertJsonPath('stock_value', 8 * 15000)
            ->assertJsonCount(14, 'shipped_per_day')
            ->assertJsonPath('shipped_per_day.13.total', 30000);
    }
}
