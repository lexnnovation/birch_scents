import type { NameYourPriceStatus, OfferAnswer } from "@/types";
import { apiFetch } from "./client";

/** Whether Name Your Price is open. Checkout enforces the same switch server-side. */
export function getNameYourPriceStatus(): Promise<NameYourPriceStatus> {
  return apiFetch<{ data: NameYourPriceStatus }>("/promotions/name-your-price", {
    revalidate: 60,
  }).then((res) => res.data);
}

/**
 * Ask whether an offer is accepted. The minimum is confidential, so only the
 * server can answer. Checkout checks the price again before charging it.
 */
export function submitOffer(variantId: string, offerPesewas: number): Promise<OfferAnswer> {
  return apiFetch<{ data: OfferAnswer }>("/promotions/name-your-price/offers", {
    method: "POST",
    body: { variantId, offerPesewas },
  }).then((res) => res.data);
}
