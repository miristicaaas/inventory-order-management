<?php

namespace App\Policies;

use App\Enums\OrderAction;
use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Models\Order;
use App\Models\User;

/** Siapa yang boleh melakukan apa. Urutan status diperiksa terpisah di OrderStatus. */
class OrderPolicy
{
    public function update(User $user, Order $order): bool
    {
        return $user->hasRole(Role::Admin) || $this->ownsAsSales($user, $order);
    }

    public function transition(User $user, Order $order, OrderAction $action): bool
    {
        return match ($action) {
            OrderAction::Approve => $user->hasRole(Role::Admin),
            OrderAction::Ship => $user->hasRole(Role::Admin, Role::Warehouse),
            OrderAction::Complete => $user->hasRole(Role::Admin) || $this->ownsAsSales($user, $order),
            OrderAction::Cancel => $user->hasRole(Role::Admin)
                || ($order->status === OrderStatus::Draft && $this->ownsAsSales($user, $order)),
        };
    }

    private function ownsAsSales(User $user, Order $order): bool
    {
        return $user->hasRole(Role::Sales) && $order->created_by === $user->id;
    }
}
