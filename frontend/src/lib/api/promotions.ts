import type { PromotionWindow } from "@/types";
import { apiFetch } from "./client";

/** When Name Your Price runs. Checkout enforces the same window server-side. */
export function getNameYourPriceWindow(): Promise<PromotionWindow> {
  return apiFetch<{ data: PromotionWindow }>("/promotions/name-your-price", {
    revalidate: 60,
  }).then((res) => res.data);
}
