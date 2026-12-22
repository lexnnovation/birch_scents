<?php

namespace App\Services;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Exceptions\CheckoutFailedException;
use App\Models\Order;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Re-prices and validates the cart server-side at checkout time (CLAUDE.md
 * §8, §10) — client-sent prices/totals are never trusted. Stock is only
 * *checked* here, not decremented: decrementing happens exclusively in the
 * Paystack webhook's success handler once payment is verified (CLAUDE.md §9),
 * so an abandoned checkout never leaves stock permanently reserved.
 */
class CheckoutService
{
    public function __construct(
        private readonly PaystackService $paystackService,
        private readonly NameYourPriceWindow $nameYourPriceWindow,
    ) {}

    /**
     * @param  ?User  $user  Null for a guest.
     * @return array{order: Order, orderKey: string, authorizationUrl: string, accessCode: string}
     */
    public function checkout(?User $user, string $email, array $items, array $delivery): array
    {
        return DB::transaction(function () use ($user, $email, $items, $delivery) {
            $variantIds = array_column($items, 'variantId');

            $variants = ProductVariant::query()
                ->whereIn('id', $variantIds)
                ->with('product')
                ->get()
                ->keyBy('id');

            $subtotal = 0;
            $lines = [];
            $quantityByVariant = [];
            $offeredByVariant = [];

            foreach ($items as $item) {
                $variant = $variants->get($item['variantId']);

                if (! $variant || ! $variant->is_active || ! $variant->product?->is_active) {
                    throw new CheckoutFailedException('One or more items in your cart are no longer available.');
                }

                $quantity = (int) $item['quantity'];

                // The same variant can arrive twice — once at the shop price,
                // once as a Name Your Price line — and both draw on one stock.
                $quantityByVariant[$variant->id] = ($quantityByVariant[$variant->id] ?? 0) + $quantity;

                if ($variant->stock < $quantityByVariant[$variant->id]) {
                    throw new CheckoutFailedException(
                        "Insufficient stock for {$variant->product->name} ({$variant->label}).",
                    );
                }

                $offer = $item['offerPesewas'] ?? null;
                $unitPrice = $offer === null ? $variant->price_pesewas : $this->checkedOffer($variant, (int) $offer);

                if ($offer !== null) {
                    // Added up across lines, so splitting them can't get round the limit.
                    $offeredByVariant[$variant->id] = ($offeredByVariant[$variant->id] ?? 0) + $quantity;
                    $limit = config('promotions.name_your_price.max_quantity');

                    if ($offeredByVariant[$variant->id] > $limit) {
                        throw new CheckoutFailedException("You can buy up to {$limit} of {$variant->product->name} ({$variant->label}) at a price you choose. Please lower the quantity in your cart.");
                    }
                }

                $lineTotal = $unitPrice * $quantity;
                $subtotal += $lineTotal;

                $lines[] = [
                    'variant' => $variant,
                    'label' => $this->comboLabel($variant, $item['choices'] ?? [], $quantity) ?? $variant->label,
                    'quantity' => $quantity,
                    'unitPrice' => $unitPrice,
                    'lineTotal' => $lineTotal,
                    'isNameYourPrice' => $offer !== null,
                ];
            }

            [$method, $zone, $deliveryFee] = $this->delivery($delivery);
            $total = $subtotal + $deliveryFee;

            // Lets the buyer, and nobody else, open this order without an account.
            $orderKey = Str::random(40);

            $order = Order::create([
                'order_number' => $this->generateOrderNumber(),
                'user_id' => $user?->id,
                'customer_email' => $email,
                'access_key_hash' => hash('sha256', $orderKey),
                'status' => OrderStatus::Pending,
                'subtotal_pesewas' => $subtotal,
                'delivery_fee_pesewas' => $deliveryFee,
                'total_pesewas' => $total,
                'delivery_name' => $delivery['name'],
                'delivery_phone' => $delivery['phone'],
                'delivery_method' => $method,
                'delivery_zone' => $zone,
                'delivery_address' => $method->needsAddress() ? $delivery['address'] : null,
                'delivery_city' => $method->needsAddress() ? $delivery['city'] : null,
                'delivery_note' => $delivery['note'] ?? null,
            ]);

            foreach ($lines as $line) {
                $order->items()->create([
                    'product_variant_id' => $line['variant']->id,
                    'product_name' => $line['variant']->product->name,
                    'variant_label' => $line['label'],
                    'unit_price_pesewas' => $line['unitPrice'],
                    'quantity' => $line['quantity'],
                    'line_total_pesewas' => $line['lineTotal'],
                    'is_name_your_price' => $line['isNameYourPrice'],
                ]);
            }

            $reference = $this->generatePaymentReference();

            $order->payment()->create([
                'provider' => 'paystack',
                'reference' => $reference,
                'status' => PaymentStatus::Pending,
                'amount_pesewas' => $total,
                'currency' => 'GHS',
            ]);

            // Initialized inside the transaction: if Paystack is unreachable
            // or rejects the request, the whole checkout rolls back rather
            // than leaving an orphaned pending order.
            $callbackUrl = rtrim(config('checkout.frontend_url'), '/')
                .'/checkout/callback?orderNumber='.urlencode($order->order_number).'&key='.$orderKey;

            $init = $this->paystackService->initializeTransaction(
                email: $email,
                amountPesewas: $total,
                reference: $reference,
                callbackUrl: $callbackUrl,
            );

            return [
                'order' => $order->load('items', 'payment'),
                'orderKey' => $orderKey,
                'authorizationUrl' => $init['authorizationUrl'],
                'accessCode' => $init['accessCode'],
            ];
        });
    }

    /**
     * How the order is delivered, the area's name and the fee, from our own
     * price list: the browser only says which option and area it chose.
     *
     * @return array{DeliveryMethod, ?string, int}
     */
    private function delivery(array $delivery): array
    {
        $method = DeliveryMethod::tryFrom($delivery['method'] ?? '');

        if ($method === null) {
            // The older storefront, which offered only delivery at a flat fee.
            return [DeliveryMethod::Delivery, null, config('checkout.delivery_fee_pesewas')];
        }

        if ($method !== DeliveryMethod::Delivery) {
            return [$method, null, 0];
        }

        $zone = config('checkout.delivery_zones')[$delivery['zone']];

        return [$method, $zone['label'], $zone['fee_pesewas']];
    }

    /**
     * A customer-chosen unit price is only accepted for a variant on the Name
     * Your Price promo, and only from its minimum up. Paying more than the
     * regular price is allowed. The minimum is read from the database here,
     * never from the request.
     */
    private function checkedOffer(ProductVariant $variant, int $offer): int
    {
        $name = "{$variant->product->name} ({$variant->label})";

        if (! $this->nameYourPriceWindow->isOpen()) {
            throw new CheckoutFailedException("The Name Your Price Sales Promo is not open right now, so {$name} can't be bought at a price you choose. Please remove it from your cart.");
        }

        if (! $variant->isNameYourPrice()) {
            throw new CheckoutFailedException("{$name} is no longer available at a price you choose. Please remove it and add it again.");
        }

        if ($offer < $variant->min_offer_pesewas) {
            throw new CheckoutFailedException("The price you chose for {$name} is too low. Please remove it and make a new offer.");
        }

        return $offer;
    }

    /**
     * For a combo whose scents the customer picks (config/combos.php): checks
     * there is one scent on sale for every piece, and names them for whoever
     * packs the order. Null for any other product.
     *
     * @param  list<int|string>  $choices  Variant ids, in the combo's order.
     */
    private function comboLabel(ProductVariant $combo, array $choices, int $quantity): ?string
    {
        $pieces = config('combos')[$combo->product->slug] ?? null;

        if ($pieces === null) {
            return null;
        }

        $chosen = ProductVariant::query()->whereIn('id', $choices)->with('product.category')->get()->keyBy('id');
        $names = [];

        foreach ($pieces as $i => $piece) {
            $scent = $chosen->get($choices[$i] ?? null);

            if ($scent?->label !== $piece['label'] || $scent->product->category->slug !== $piece['category']) {
                throw new CheckoutFailedException("Please remove {$combo->product->name} from your cart, then add it again and choose a scent for each item.");
            }

            if (! $scent->is_active || ! $scent->product->is_active || $scent->stock < $quantity) {
                throw new CheckoutFailedException("{$scent->product->name} {$piece['name']} is no longer available in {$combo->product->name}. Please remove the set from your cart and choose another scent.");
            }

            $names[] = "{$scent->product->name} {$piece['name']}";
        }

        return implode(', ', $names);
    }

    private function generateOrderNumber(): string
    {
        $year = now()->year;

        do {
            $sequence = str_pad((string) random_int(1, 999999), 6, '0', STR_PAD_LEFT);
            $candidate = "BS-{$year}-{$sequence}";
        } while (Order::where('order_number', $candidate)->exists());

        return $candidate;
    }

    private function generatePaymentReference(): string
    {
        do {
            $candidate = 'bs_'.Str::random(24);
        } while (Payment::where('reference', $candidate)->exists());

        return $candidate;
    }
}
