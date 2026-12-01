<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'pending';
    case EscrowHeld = 'escrow_held';
    case InProduction = 'in_production';
    case Shipped = 'shipped';
    case Delivered = 'delivered';
    case Disputed = 'disputed';
    case Completed = 'completed';
    case Refunded = 'refunded';
}
