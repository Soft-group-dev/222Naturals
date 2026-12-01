<?php

namespace App\Support;

use Brick\Math\BigDecimal;
use Illuminate\Validation\ValidationException;

class MarketplaceMoney
{
    public const FORMAT = '/\A[0-9]{1,20}(?:\.[0-9]{1,4})?\z/';

    public static function parse(string $amount, string $field): BigDecimal
    {
        if (preg_match(self::FORMAT, $amount) !== 1) {
            throw ValidationException::withMessages([$field => 'Summani o‘nlik son shaklida kiriting.']);
        }

        return BigDecimal::of($amount)->toScale(4);
    }

    public static function forStorage(BigDecimal $amount, string $field): string
    {
        return (string) self::parse((string) $amount->toScale(4), $field);
    }
}
