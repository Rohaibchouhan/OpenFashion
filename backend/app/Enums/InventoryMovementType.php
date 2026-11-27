<?php

namespace App\Enums;

enum InventoryMovementType: string
{
    case Addition = 'addition';
    case Deduction = 'deduction';
    case Reservation = 'reservation';
    case Release = 'release';
    case Adjustment = 'adjustment';
    case ReturnRestock = 'return_restock';
}
