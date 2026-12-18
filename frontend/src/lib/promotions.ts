import { getNameYourPriceWindow, getProducts, type GetProductsParams } from "@/lib/api";
import { discountPercent, formatPesewas } from "@/lib/money";
import type { Product, PromotionWindow } from "@/types";

/**
 * Every promotion on /promotions. A promotion shows only while it has at
 * least one active product: switch its products off in /bo and its card
 * disappears with no code change.
 */
export interface Promotion {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  href: string;
  /**
   * Wide banner photos: products on the right, dark space on the left for the
   * copy. Without them the banner falls back to the first product's photo.
   */
  image?: { desktop: string; mobile: string };
  /** Which products belong to this promotion. */
  query: GetProductsParams;
  /** For a time-limited promotion: when it runs. It disappears once ended. */
  getWindow?: () => Promise<PromotionWindow>;
}

/**
 * Categories that live under /promotions instead of the shop: they stay out
 * of the /shop grid, its category chips and the homepage category tiles.
 */
export const PROMOTION_CATEGORIES: Record<string, string> = {
  "birch-combos": "/promotions/birch-combos",
};
export const PROMOTION_CATEGORY_SLUGS = Object.keys(PROMOTION_CATEGORIES);

export const PROMOTIONS: Promotion[] = [
  {
    slug: "name-your-price",
    eyebrow: "Limited offer",
    title: "Name Your Price Sales Promo",
    description:
      "Choose what you pay for a selection of our scents, from a gentle minimum up to the usual price.",
    href: "/promotions/name-your-price",
    image: { desktop: "/hero/1-desktop.webp", mobile: "/hero/1-mobile.webp" },
    query: { nameYourPrice: true },
    getWindow: getNameYourPriceWindow,
  },
  {
    slug: "birch-combos",
    eyebrow: "Birch Trio Combo",
    title: "Birch Trio Combos",
    description:
      "Our favourite pieces, gathered into thoughtful sets — a warm welcome for every room, kindly priced for the holidays.",
    href: "/promotions/birch-combos",
    image: { desktop: "/hero/2-desktop.webp", mobile: "/hero/2-mobile.webp" },
    query: { categorySlug: "birch-combos" },
  },
];

/* ----------------------------- Sale windows ----------------------------- */

export type WindowStatus = "upcoming" | "live" | "ended";

const DAY_MS = 24 * 60 * 60 * 1000;
// Promotions run on Accra time, which is GMT all year: UTC calendar days are
// Accra calendar days, so plain UTC arithmetic below is correct.
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "Africa/Accra",
});
const WEEKDAY_DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Accra",
});

export function windowStatus(w: PromotionWindow, now = Date.now()): WindowStatus {
  if (now < Date.parse(w.startsAt)) return "upcoming";
  return now <= Date.parse(w.endsAt) ? "live" : "ended";
}

/** "20 December" */
export const formatDayMonth = (iso: string) => DAY_MONTH.format(new Date(iso));

/** "Saturday 20 December" */
export const formatWeekdayDayMonth = (iso: string) => WEEKDAY_DAY_MONTH.format(new Date(iso));

/** "20–27 December", or "30 December – 2 January" across months. */
export function formatWindowRange(w: PromotionWindow): string {
  const [startDay, startMonth] = formatDayMonth(w.startsAt).split(" ");
  const [endDay, endMonth] = formatDayMonth(w.endsAt).split(" ");
  return startMonth === endMonth
    ? `${startDay}–${endDay} ${endMonth}`
    : `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}

/** "Ends today" / "Ends tomorrow" / "Ends in 3 days", by calendar day. */
export function endsInLabel(w: PromotionWindow, now = Date.now()): string {
  const days = Math.floor(Date.parse(w.endsAt) / DAY_MS) - Math.floor(now / DAY_MS);
  if (days <= 0) return "Ends today";
  return days === 1 ? "Ends tomorrow" : `Ends in ${days} days`;
}

/* --------------------------- Active promotions -------------------------- */

export interface ActivePromotion {
  promotion: Promotion;
  products: Product[];
  /** The banner label: the dates for a time-limited promotion. */
  eyebrow: string;
  cta: string;
}

/**
 * Promotions to show, in the order listed above: each needs at least one
 * active product, and a time-limited one must not have ended.
 */
export async function getActivePromotions(): Promise<ActivePromotion[]> {
  const results = await Promise.all(
    PROMOTIONS.map(async (promotion): Promise<ActivePromotion | null> => {
      const [page, window] = await Promise.all([
        getProducts({ ...promotion.query, perPage: 100 }),
        promotion.getWindow?.(),
      ]);
      if (page.data.length === 0) return null;
      const base = { promotion, products: page.data };
      if (!window) return { ...base, eyebrow: promotion.eyebrow, cta: "View offer" };

      switch (windowStatus(window)) {
        case "ended":
          return null;
        case "upcoming":
          return {
            ...base,
            eyebrow: `Starts ${formatDayMonth(window.startsAt)}`,
            cta: "Preview offer",
          };
        case "live":
          return {
            ...base,
            eyebrow: `${formatWindowRange(window)} · ${endsInLabel(window)}`,
            cta: "View offer",
          };
      }
    }),
  );
  return results.filter((r): r is ActivePromotion => r !== null);
}

/**
 * The eye-catching figure on a promotion's banner: the lowest Name Your
 * Price minimum, else the deepest "was"-price discount. Null when neither
 * applies, and the banner simply leaves it out.
 */
export function promotionHighlight(products: Product[]): string | null {
  const variants = products.flatMap((p) => p.variants.filter((v) => v.isActive));

  const minOffers = variants.flatMap((v) =>
    v.minOfferPesewas === null ? [] : [v.minOfferPesewas],
  );
  if (minOffers.length > 0) return `From ${formatPesewas(Math.min(...minOffers))}`;

  const discounts = variants.flatMap((v) => {
    const pct = discountPercent(v.pricePesewas, v.compareAtPesewas);
    return pct === null ? [] : [pct];
  });
  if (discounts.length > 0) return `Up to ${Math.max(...discounts)}% off`;

  return null;
}
