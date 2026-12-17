<?php

namespace App\Services;

use Carbon\CarbonImmutable;

/**
 * When the Name Your Price promo is open (config/promotions.php). Checkout
 * refuses customer-chosen prices outside this window; the storefront reads it
 * to show "starts" / "ends" messaging.
 */
class NameYourPriceWindow
{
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

        return $now->betweenIncluded($this->startsAt(), $this->endsAt());
    }

    private function parse(string $key): CarbonImmutable
    {
        $config = config('promotions.name_your_price');

        return CarbonImmutable::parse($config[$key], $config['timezone'])->utc();
    }
}
