<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\OfferResult;
use App\Http\Controllers\Controller;
use App\Http\Requests\NameYourPriceOfferRequest;
use App\Services\CatalogCache;
use App\Services\NameYourPriceWindow;
use Illuminate\Http\JsonResponse;

/** Public promo timing, and answers to Name Your Price offers. */
class PromotionController extends Controller
{
    public function nameYourPrice(NameYourPriceWindow $window): JsonResponse
    {
        return response()->json(['data' => [
            'startsAt' => $window->startsAt()->toIso8601ZuluString(),
            'endsAt' => $window->endsAt()->toIso8601ZuluString(),
        ]])->header('Cache-Control', 'public, max-age=60, s-maxage=300');
    }

    /**
     * Answers an offer without revealing the minimum. Only during the sale, so
     * nobody can work the minimum out beforehand. This is guidance for the
     * shopper: CheckoutService checks the price again before charging it.
     */
    public function offer(
        NameYourPriceOfferRequest $request,
        NameYourPriceWindow $window,
        CatalogCache $catalog,
    ): JsonResponse {
        abort_unless($window->isOpen(), 409, 'Name Your Price is not open right now.');

        $range = $catalog->offerRange($request->validated('variantId'));
        abort_if($range === null, 409, 'This one is no longer on Name Your Price. Please choose another scent.');

        $result = OfferResult::for(
            (int) $request->validated('offerPesewas'),
            $range['minimum'],
            $range['price'],
        );

        return response()->json(['data' => [
            'result' => $result->value,
            'message' => $result->message(),
        ]]);
    }
}
