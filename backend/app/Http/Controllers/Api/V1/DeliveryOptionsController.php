<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

/** The areas our rider delivers to and their fees, so checkout shows the server's prices. */
class DeliveryOptionsController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $zones = collect(config('checkout.delivery_zones'))
            ->map(fn (array $zone, string $id) => [
                'id' => $id,
                'label' => $zone['label'],
                'feePesewas' => $zone['fee_pesewas'],
            ])
            ->values();

        return response()->json(['data' => ['zones' => $zones]]);
    }
}
