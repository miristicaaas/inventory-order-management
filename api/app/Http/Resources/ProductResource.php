<?php

namespace App\Http\Resources;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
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
            'photo_url' => $this->photoUrl(),
            'on_hand' => (int) $this->on_hand,
            'available' => (int) $this->available,
        ];
    }
}
