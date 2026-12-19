<?php

namespace App\Services;

use Carbon\CarbonImmutable;

/**
 * Whether the Name Your Price promo is open (config/promotions.php): switched on
 * by hand, until its end date. Checkout refuses customer-chosen prices while it
 * is closed; the storefront reads it to show "opens" / "ends" messaging.
 */
class NameYourPriceWindow
{
    public function isOn(): bool
    {
        return config('promotions.name_your_price.on');
    }

    /** The advertised opening. It does not open the sale: isOn() does. */
    public function startsAt(): CarbonImmutable
    {
        return $this->parse('starts_at');
    }

    public function endsAt(): CarbonImmutable
    {
        return $this->parse('ends_at');
    }

    public function isOpen(?CarbonImmutable $now = null): bool
    {
        $now ??= CarbonImmutable::now();

        return $this->isOn() && $now->lessThanOrEqualTo($this->endsAt());
    }

    private function parse(string $key): CarbonImmutable
    {
        $config = config('promotions.name_your_price');

        return CarbonImmutable::parse($config[$key], $config['timezone'])->utc();
    }
}
