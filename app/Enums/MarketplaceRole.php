<?php

namespace App\Enums;

enum MarketplaceRole: string
{
    case SuperAdmin = 'super_admin';
    case Admin = 'admin';
    case Supplier = 'supplier';
}
