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
    value: "own_ride",
    title: "Book your own delivery (Uber, Yango, Bolt, etc.)",
    description:
      "We'll call or WhatsApp you when it's ready. You book the ride and pay the rider directly.",
  },
  {
    value: "delivery",
    title: "Delivery (other regions)",
    description: "For orders outside Accra. We send it to you.",
  },
];

/** What the shop has to do for an order, for the back office. */
export const DELIVERY_METHOD_TASK: Record<DeliveryMethod, string> = {
  pickup: "Pickup: contact the customer when it's ready",
  delivery: "Delivery to another region: send it to the address",
  own_ride: "Customer books the ride to the address: contact them when it's ready",
};
