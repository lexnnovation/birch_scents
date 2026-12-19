<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Name Your Price
    |--------------------------------------------------------------------------
    |
    | The sale is opened and closed by hand: NAME_YOUR_PRICE_ON=true in Coolify,
    | then redeploy the backend. Unset means off. It also closes by itself at
    | the end date (inclusive). The start date is only what shoppers are told;
    | it opens nothing. Both dates are read in Accra time (GMT all year).
    |
    */

    'name_your_price' => [
        'on' => filter_var(env('NAME_YOUR_PRICE_ON', false), FILTER_VALIDATE_BOOLEAN),
        'starts_at' => env('NAME_YOUR_PRICE_STARTS', '2026-12-20 06:00:00'),
        'ends_at' => env('NAME_YOUR_PRICE_ENDS', '2026-12-27 23:59:59'),
        'timezone' => 'Africa/Accra',
        // Most of one item (one scent at one size) per order at a chosen price.
        // Matches MAX_NAME_YOUR_PRICE_QUANTITY in frontend/src/stores/cart.ts.
        'max_quantity' => 5,
    ],

];
