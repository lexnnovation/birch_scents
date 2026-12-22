import type { DeliveryMethod } from "@/types";

/** The three ways to get an order, in the order checkout lists them. */
export const DELIVERY_METHODS: {
  value: DeliveryMethod;
  title: string;
  description: string;
}[] = [
  {
    value: "pickup",
    title: "Pickup",
    description: "Collect it from us. We'll call or WhatsApp you when it's ready.",
  },
  {
    value: "delivery",
    title: "Delivery",
    description: "Our rider brings it to your door. Choose your area for the price.",
  },
  {
    value: "own_ride",
    title: "Book your own ride (Uber or Yango)",
    description:
      "We'll call or WhatsApp you when it's ready. You book the ride and pay the rider directly.",
  },
];

/** What the shop has to do for an order, for the back office. */
export const DELIVERY_METHOD_TASK: Record<DeliveryMethod, string> = {
  pickup: "Pickup: contact the customer when it's ready",
  delivery: "Delivery by our rider",
  own_ride: "Customer books the ride: contact them when it's ready",
};
