<?php

/*
|--------------------------------------------------------------------------
| Combos with a choice of scents
|--------------------------------------------------------------------------
|
| Keyed by product slug: the pieces in the set, in order. The customer picks
| one active product for each, and the set keeps its own single price. Must
| match COMBOS in frontend/src/lib/combos.ts.
|
*/

return [

    'birch-trio' => [
        ['name' => 'Reed Diffuser', 'category' => 'reed-diffusers', 'label' => '100ml'],
        ['name' => 'Room & Fabric Spray', 'category' => 'room-sprays', 'label' => '500ml'],
        ['name' => 'Fragrance Oil', 'category' => 'fragrance-oils', 'label' => '30ml'],
    ],

];
