<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'pending';
    case Paid = 'paid';
    case Processing = 'processing';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    /** @return list<self> */
    public function allowedTransitions(): array
    {
        return match ($this) {
            // Only a verified Paystack payment marks an order paid (the
            // webhook), never a person: a mistake or a stolen admin login
            // could otherwise ship goods nobody paid for.
            self::Pending => [self::Cancelled],
            self::Paid => [self::Processing, self::Cancelled],
            self::Processing => [self::Delivered, self::Cancelled],
            self::Delivered, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedTransitions(), strict: true);
    }
}
