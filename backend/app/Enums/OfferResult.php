<?php

namespace App\Enums;

/** The answer to a Name Your Price offer. Never says what the minimum is. */
enum OfferResult: string
{
    case Accepted = 'accepted';
    case Close = 'close';
    case Low = 'low';
    case High = 'high';

    /** "Close" is within 10% of the minimum. Integer arithmetic only. */
    public static function for(int $offer, int $minimum, int $regularPrice): self
    {
        return match (true) {
            $offer > $regularPrice => self::High,
            $offer >= $minimum => self::Accepted,
            $offer * 10 >= $minimum * 9 => self::Close,
            default => self::Low,
        };
    }

    public function message(): string
    {
        return match ($this) {
            self::Accepted => 'Congratulations! Your offer has been accepted. Proceed to checkout.',
            self::Close => 'Your offer is a little too low. Please try again.',
            self::Low => 'Offer not accepted. Please name another price.',
            self::High => 'No need to pay more than the regular price.',
        };
    }
}
