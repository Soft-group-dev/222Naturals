<?php

namespace App\Enums;

enum Incoterm: string
{
    case EXW = 'EXW';
    case FOB = 'FOB';
    case CIF = 'CIF';
    case DDP = 'DDP';
}
