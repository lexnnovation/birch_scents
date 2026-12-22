<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Delivery areas
    |--------------------------------------------------------------------------
    |
    | Where we deliver, and the fee for each, in pesewas (CLAUDE.md §8:
    | integers only). Customers in Accra pick up or book their own ride, so
    | delivery is only for other regions. With one area, checkout shows no
    | area list. Pickup and own ride are free. To change a price, edit it
    | here and redeploy.
    |
    */

    'delivery_zones' => [
        'other-regions' => [
            'label' => 'Other regions',
            'fee_pesewas' => 7000,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Paystack callback base
    |--------------------------------------------------------------------------
    |
    | The storefront URL Paystack redirects the customer back to after
    | checkout (CLAUDE.md §9) — never marks anything paid, just a UX bounce.
    |
    */

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),

];
