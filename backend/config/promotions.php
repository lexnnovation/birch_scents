<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Name Your Price window
    |--------------------------------------------------------------------------
    |
    | Customer-chosen prices are accepted at checkout only between these two
    | moments, read in Accra time (GMT all year). The end is inclusive. Moving
    | or extending the sale is an env change in Coolify, not a code change.
    |
    */

    'name_your_price' => [
        'starts_at' => env('NAME_YOUR_PRICE_STARTS', '2026-12-20 06:00:00'),
        'ends_at' => env('NAME_YOUR_PRICE_ENDS', '2026-12-27 23:59:59'),
        'timezone' => 'Africa/Accra',
        // Most of one item (one scent at one size) per order at a chosen price.
        // Matches MAX_NAME_YOUR_PRICE_QUANTITY in frontend/src/stores/cart.ts.
        'max_quantity' => 5,
    ],

];
