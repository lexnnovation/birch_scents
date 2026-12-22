<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Delivery areas
    |--------------------------------------------------------------------------
    |
    | Where our rider delivers, and the fee for each, in pesewas (CLAUDE.md §8:
    | integers only). Checkout lists them in this order. Pickup and Book your
    | own ride are free. To change a price, edit it here and redeploy.
    |
    */

    'delivery_zones' => [
        'within-accra' => [
            'label' => 'Within Accra',
            'fee_pesewas' => 5000,
        ],
        'tema-adenta' => [
            'label' => 'Ashaiman, Tema, Adenta (Frafra, Oyibi, Dodowa, Afienya), Michel Camp',
            'fee_pesewas' => 6000,
        ],
        'outside-accra' => [
            'label' => 'Outside Accra',
            'fee_pesewas' => 6000,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Old flat delivery fee
    |--------------------------------------------------------------------------
    |
    | Only for a checkout that doesn't say how the order is delivered: the
    | storefront from before delivery areas. Remove once it is no longer live.
    |
    */

    'delivery_fee_pesewas' => (int) env('CHECKOUT_DELIVERY_FEE_PESEWAS', 2000),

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
