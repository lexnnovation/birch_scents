<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Name Your Price
    |--------------------------------------------------------------------------
    |
    | Opened and closed only by hand: NAME_YOUR_PRICE_ON=true in Coolify, then
    | redeploy the backend. Unset means off. There is no end date. While off the
    | promo stays on the site, blurred and marked as ended, and takes no offers.
    |
    */

    'name_your_price' => [
        'on' => filter_var(env('NAME_YOUR_PRICE_ON', false), FILTER_VALIDATE_BOOLEAN),
        // Most of one item (one scent at one size) per order at a chosen price.
        // Matches MAX_NAME_YOUR_PRICE_QUANTITY in frontend/src/stores/cart.ts.
        'max_quantity' => 5,
    ],

];
