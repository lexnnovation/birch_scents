<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\OfferResult;
use App\Http\Controllers\Controller;
use App\Http\Requests\NameYourPriceOfferRequest;
use App\Services\CatalogCache;
use Illuminate\Http\JsonResponse;

/** Whether Name Your Price is open, and answers to Name Your Price offers. */
class PromotionController extends Controller
{
    public function nameYourPrice(): JsonResponse
    {
        return response()->json(['data' => [
            'isOn' => config('promotions.name_your_price.on'),
        ]])->header('Cache-Control', 'public, max-age=60, s-maxage=60');
    }

    /**
     * Answers an offer without revealing the minimum. Only while it is open, so
     * nobody can work the minimum out beforehand. This is guidance for the
     * shopper: CheckoutService checks the price again before charging it.
     */
    public function offer(
        NameYourPriceOfferRequest $request,
        CatalogCache $catalog,
    ): JsonResponse {
        abort_unless(config('promotions.name_your_price.on'), 409, 'Name Your Price is not open right now.');

        $minimum = $catalog->minimumOffer($request->validated('variantId'));
        abort_if($minimum === null, 409, 'This one is no longer on Name Your Price. Please choose another scent.');

        $result = OfferResult::for((int) $request->validated('offerPesewas'), $minimum);

        return response()->json(['data' => [
            'result' => $result->value,
            'message' => $result->message(),
        ]]);
    }
}
