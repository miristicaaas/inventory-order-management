<?php

namespace App\Enums;

enum OrderAction: string
{
    case Approve = 'approve';
    case Ship = 'ship';
    case Complete = 'complete';
    case Cancel = 'cancel';

    public function target(): OrderStatus
    {
        return match ($this) {
            self::Approve => OrderStatus::Approved,
            self::Ship => OrderStatus::Shipped,
            self::Complete => OrderStatus::Completed,
            self::Cancel => OrderStatus::Cancelled,
        };
    }
}
