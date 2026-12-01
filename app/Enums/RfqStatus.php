<?php

namespace App\Enums;

enum RfqStatus: string
{
    case Open = 'open';
    case Awarded = 'awarded';
    case Closed = 'closed';
    case Cancelled = 'cancelled';
}
