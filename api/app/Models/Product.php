<?php

namespace App\Models;

use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    protected $fillable = ['sku', 'name', 'unit', 'price', 'reorder_level', 'is_active', 'photo_path'];

    protected $attributes = ['is_active' => true, 'reorder_level' => 0];

    protected function casts(): array
    {
        return ['price' => 'integer', 'reorder_level' => 'integer', 'is_active' => 'boolean'];
    }

    /** Alamat berganti setiap kali foto diganti, jadi browser aman menyimpannya lama. */
    public function photoUrl(): ?string
    {
        return $this->photo_path === null ? null : "/api/products/{$this->id}/photo?v=".substr(basename($this->photo_path), 0, 8);
    }

    /** @return array<string, mixed> Ringkasan untuk ditampilkan di pesanan dan riwayat. */
    public function summary(): array
    {
        return [...$this->only(['id', 'sku', 'name', 'unit']), 'photo_url' => $this->photoUrl()];
    }

    public function stocks(): HasMany
    {
        return $this->hasMany(Stock::class);
    }

    /** Menambahkan jumlah fisik dan jumlah tersedia, dari semua gudang atau satu gudang saja. */
    public function scopeWithStockTotals(Builder $query, ?int $warehouseId = null): void
    {
        $totals = DB::table('stocks')
            ->select('product_id', DB::raw('SUM(on_hand) AS on_hand'), DB::raw('SUM(on_hand - reserved) AS available'))
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->groupBy('product_id');

        $query->leftJoinSub($totals, 'stock_totals', 'stock_totals.product_id', '=', 'products.id')
            ->select('products.*')
            ->selectRaw('COALESCE(stock_totals.on_hand, 0)::bigint AS on_hand')
            ->selectRaw('COALESCE(stock_totals.available, 0)::bigint AS available');
    }

    /** Hanya dipakai setelah withStockTotals(). */
    public function scopeLowStock(Builder $query): void
    {
        $query->where('products.is_active', true)
            ->where('products.reorder_level', '>', 0)
            ->whereRaw('COALESCE(stock_totals.available, 0) <= products.reorder_level');
    }

    public function scopeSearch(Builder $query, ?string $term): void
    {
        if ($term === null || trim($term) === '') {
            return;
        }
        $pattern = '%'.addcslashes(trim($term), '%_\\').'%';
        $query->where(fn (Builder $q) => $q->where('products.name', 'ilike', $pattern)->orWhere('products.sku', 'ilike', $pattern));
    }
}
