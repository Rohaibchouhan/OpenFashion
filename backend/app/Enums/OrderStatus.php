<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'Pending';
    case Processing = 'Processing';
    case InTailoring = 'In Tailoring';
    case ReadyForDispatch = 'Ready for Dispatch';
    case Shipped = 'Shipped';
    case Delivered = 'Delivered';
    case Cancelled = 'Cancelled';
    case Refunded = 'Refunded';
}
