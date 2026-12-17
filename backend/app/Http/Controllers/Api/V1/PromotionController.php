<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\NameYourPriceWindow;
use Illuminate\Http\JsonResponse;

/** Public promo timing, so the storefront can show "starts" / "ends" messaging. */
class PromotionController extends Controller
{
    public function nameYourPrice(NameYourPriceWindow $window): JsonResponse
    {
        return response()->json(['data' => [
            'startsAt' => $window->startsAt()->toIso8601ZuluString(),
            'endsAt' => $window->endsAt()->toIso8601ZuluString(),
        ]])->header('Cache-Control', 'public, max-age=60, s-maxage=300');
    }
}
