import type { CartItem, DeliveryDetails, DeliveryZone } from "@/types";
import { apiFetch } from "./client";

/**
 * The areas our rider delivers to, with the server's own fees, for the
 * checkout preview. The charge itself is always worked out server-side
 * from the chosen area (CLAUDE.md §8).
 */
export function getDeliveryZones(): Promise<DeliveryZone[]> {
  return apiFetch<{ data: { zones: DeliveryZone[] } }>("/delivery-options").then(
    (res) => res.data.zones,
  );
}

export interface CheckoutResult {
  authorizationUrl: string;
  /** Resumes the same server-initialized transaction in Paystack's inline popup — see checkout/page.tsx. */
  accessCode: string;
  reference: string;
  orderNumber: string;
  /** Secret key that opens this order's confirmation without an account. */
  orderKey: string;
}

/**
 * Submits the cart for server-side re-pricing/validation and Paystack
 * initialization (CLAUDE.md §8, §9). The server recomputes every price and
 * the total. A shop-price line sends only variantId/quantity. A Name Your
 * Price line also sends the customer's offer, which the server checks
 * against the variant's minimum. A combo line sends its chosen scents. No account is needed.
 */
export function checkout(
  items: CartItem[],
  email: string,
  delivery: DeliveryDetails,
): Promise<CheckoutResult> {
  return apiFetch<{ data: CheckoutResult }>("/checkout", {
    method: "POST",
    body: {
      email,
      items: items.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
        ...(i.isNameYourPrice ? { offerPesewas: i.unitPricePesewas } : {}),
        ...(i.choices ? { choices: i.choices } : {}),
      })),
      delivery,
    },
  }).then((res) => res.data);
}
