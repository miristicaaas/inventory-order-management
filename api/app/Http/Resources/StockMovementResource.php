<?php

namespace App\Http\Resources;

use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockMovement */
class StockMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'quantity' => $this->quantity,
            'balance_after' => $this->balance_after,
            'note' => $this->note,
            'product' => $this->product->only(['id', 'sku', 'name', 'unit']),
            'warehouse' => $this->warehouse->only(['id', 'code', 'name']),
            'order' => $this->order?->only(['id', 'number']),
            'user' => $this->user->name,
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
