<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'name' => $this->name,
            'unit' => $this->unit,
            'price' => $this->price,
            'reorder_level' => $this->reorder_level,
            'is_active' => $this->is_active,
            'on_hand' => (int) $this->on_hand,
            'available' => (int) $this->available,
        ];
    }
}
