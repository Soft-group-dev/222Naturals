<?php

return [
    'commission_basis_points' => env('MARKETPLACE_COMMISSION_BASIS_POINTS', 0),
    'checkout' => [
        'payme_enabled' => env('MARKETPLACE_CHECKOUT_PAYME_ENABLED', false),
        'click_enabled' => env('MARKETPLACE_CHECKOUT_CLICK_ENABLED', false),
        'bank_details' => env('MARKETPLACE_CHECKOUT_BANK_DETAILS'),
        'pickup_address' => env('MARKETPLACE_CHECKOUT_PICKUP_ADDRESS'),
    ],
];
