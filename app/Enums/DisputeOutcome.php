<?php

namespace App\Enums;

enum DisputeOutcome: string
{
    case Release = 'release';
    case Refund = 'refund';
}
