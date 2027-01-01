<?php

namespace App\Http\Resources;

use App\Enums\OrderAction;
use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number,
            'customer_name' => $this->customer_name,
            'status' => $this->status->value,
            'total' => $this->total,
            'note' => $this->note,
            'warehouse' => $this->warehouse->only(['id', 'code', 'name']),
            'created_by' => $this->creator->name,
            'created_at' => $this->created_at->toIso8601String(),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'product' => $item->product->only(['id', 'sku', 'name', 'unit']),
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal' => $item->quantity * $item->unit_price,
            ])),
            'histories' => $this->whenLoaded('histories', fn () => $this->histories->map(fn ($history) => [
                'from' => $history->from_status?->value,
                'to' => $history->to_status->value,
                'user' => $history->user->name,
                'at' => $history->created_at->toIso8601String(),
            ])),
            // Tampilan web hanya menggambar tombol dari daftar ini, jadi aturan izin tidak ditulis dua kali.
            'actions' => $this->whenLoaded('items', fn () => $this->availableActions($request)),
        ];
    }

    /** @return list<string> */
    private function availableActions(Request $request): array
    {
        $actions = array_values(array_filter(
            OrderAction::cases(),
            fn (OrderAction $action) => $this->status->canBecome($action->target())
                && $request->user()->can('transition', [$this->resource, $action])
        ));
        $names = array_map(fn (OrderAction $action) => $action->value, $actions);

        return $this->status === OrderStatus::Draft && $request->user()->can('update', $this->resource)
            ? ['edit', ...$names]
            : $names;
    }
}
