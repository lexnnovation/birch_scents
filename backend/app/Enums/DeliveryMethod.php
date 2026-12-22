<?php

namespace App\Enums;

/** How an order reaches the customer, chosen at checkout. */
enum DeliveryMethod: string
{
    /** The customer collects it from us. Free. */
    case Pickup = 'pickup';

    /** We send it to the customer, priced by area (config/checkout.php). */
    case Delivery = 'delivery';

    /** We contact the customer when it is ready; they book and pay their own Uber, Yango, Bolt or similar. Free. */
    case OwnRide = 'own_ride';

    /** Where it goes: our delivery, or the rider the customer books. Only pickup needs none. */
    public function needsAddress(): bool
    {
        return $this !== self::Pickup;
    }
}
