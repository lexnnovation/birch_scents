<?php

namespace App\Enums;

/** The answer to a Name Your Price offer. Never says what the minimum is. */
enum OfferResult: string
{
    case Accepted = 'accepted';
    case Low = 'low';

    /**
     * The highest offer taken, GH₵ 200 an item, whatever its regular price.
     * Below that, paying more than the regular price is welcome.
     */
    public const MAX_PESEWAS = 20_000;

    public const MAX_MESSAGE = 'Please enter an offer of GH₵ 200 or less.';

    public static function for(int $offer, int $minimum): self
    {
        return $offer >= $minimum ? self::Accepted : self::Low;
    }

    public function message(): string
    {
        return match ($this) {
            self::Accepted => 'Congratulations! Your offer has been accepted. Proceed to checkout.',
            self::Low => 'Your offer is a little too low. Please try again.',
        };
    }
}
