<?php

namespace App\Enums;

enum MovementType: string
{
    case Receipt = 'receipt';
    case Adjustment = 'adjustment';
    case Shipment = 'shipment';
}
