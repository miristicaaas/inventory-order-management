<?php

namespace App\Models;

use App\Enums\MovementType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/** Buku besar stok: hanya bisa ditambah, tidak bisa diubah atau dihapus lewat model. */
class StockMovement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['product_id', 'warehouse_id', 'order_id', 'user_id', 'type', 'quantity', 'balance_after', 'note'];

    protected function casts(): array
    {
        return ['type' => MovementType::class, 'quantity' => 'integer', 'balance_after' => 'integer'];
    }

    protected static function booted(): void
    {
        $immutable = fn () => throw new LogicException('Riwayat stok tidak boleh diubah. Buat penyesuaian baru.');
        static::updating($immutable);
        static::deleting($immutable);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
