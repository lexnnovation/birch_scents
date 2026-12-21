import { cache } from "react";
import { getNameYourPriceWindow, getProducts, type GetProductsParams } from "@/lib/api";
import { ordinal } from "@/lib/dates";
import { discountPercent, formatPesewas } from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";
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
   * The announcement bar line, given the promotion's active products. A
   * time-limited promotion builds its own from its dates (see
   * getActivePromotions), so this is for the others.
   */
  announcement?: (products: Product[]) => string;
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
  "birch-combos": "/promotions/birch-trio",
};
export const PROMOTION_CATEGORY_SLUGS = Object.keys(PROMOTION_CATEGORIES);

export const PROMOTIONS: Promotion[] = [
  {
    slug: "name-your-price",
    eyebrow: "Limited offer",
    title: "Name Your Price Sales Promo",
    description:
      "Pick a scent and tell us what you would like to pay. If we accept your offer, it is yours at that price.",
    href: "/promotions/name-your-price",
    image: { desktop: "/hero/2-desktop.webp", mobile: "/hero/2-mobile.webp" },
    query: { nameYourPrice: true },
    getWindow: getNameYourPriceWindow,
  },
  {
    slug: "birch-combos",
    eyebrow: "For the season",
    title: "Birch Trio Combo",
    description: "Our best-loved pieces in one set, at a special price for the holidays.",
    href: "/promotions/birch-trio",
    announcement: (products) =>
      `Birch Trio Combo: our best-loved pieces in one set, ${priceLabel(products)}`,
    image: { desktop: "/hero/1-desktop.webp", mobile: "/hero/1-mobile.webp" },
    query: { categorySlug: "birch-combos" },
  },
];

/* ----------------------------- Sale windows ----------------------------- */

export type WindowStatus = "upcoming" | "live" | "paused" | "ended";

const DAY_MS = 24 * 60 * 60 * 1000;
// Promotions run on Accra time, which is GMT all year: UTC calendar days are
// Accra calendar days, so plain UTC arithmetic below is correct.
const ACCRA_DATE = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Accra",
});

/** The weekday, ordinal day and month of an instant, on Accra time. */
function accraParts(iso: string) {
  const parts = ACCRA_DATE.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return { weekday: part("weekday"), day: ordinal(Number(part("day"))), month: part("month") };
}

/**
 * The switch decides when a promotion is live, not the start date. While off it
 * is "upcoming" through its advertised opening day, and "paused" after that.
 */
export function windowStatus(w: PromotionWindow, now = Date.now()): WindowStatus {
  if (now > Date.parse(w.endsAt)) return "ended";
  if (w.isOn) return "live";
  // Accra is on UTC all year, so UTC days are Accra days.
  return Math.floor(now / DAY_MS) <= Math.floor(Date.parse(w.startsAt) / DAY_MS)
    ? "upcoming"
    : "paused";
}

/** "20th December" */
export function formatDayMonth(iso: string): string {
  const { day, month } = accraParts(iso);
  return `${day} ${month}`;
}

/** "Sunday 20th December" */
export function formatWeekdayDayMonth(iso: string): string {
  const { weekday, day, month } = accraParts(iso);
  return `${weekday} ${day} ${month}`;
}

/** "20th–27th December", or "30th December – 2nd January" across months. */
export function formatWindowRange(w: PromotionWindow): string {
  const start = accraParts(w.startsAt);
  const end = accraParts(w.endsAt);
  return start.month === end.month
    ? `${start.day}–${end.day} ${end.month}`
    : `${start.day} ${start.month} – ${end.day} ${end.month}`;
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
  /** The line for the announcement bar above the header. */
  announcement: string;
}

/**
 * Promotions to show, in the order listed above: each needs at least one
 * active product, and a time-limited one must not have ended. Cached
 * per request, as the announcement bar and the page often both ask for it.
 */
export const getActivePromotions = cache(async (): Promise<ActivePromotion[]> => {
  const results = await Promise.all(
    PROMOTIONS.map(async (promotion): Promise<ActivePromotion | null> => {
      const [page, window] = await Promise.all([
        getProducts({ ...promotion.query, perPage: 100 }),
        promotion.getWindow?.(),
      ]);
      if (page.data.length === 0) return null;
      const base = { promotion, products: page.data };
      if (!window) {
        return {
          ...base,
          eyebrow: promotion.eyebrow,
          cta: "View offer",
          announcement: promotion.announcement?.(page.data) ?? promotion.title,
        };
      }

      switch (windowStatus(window)) {
        case "ended":
          return null;
        case "upcoming":
          return {
            ...base,
            eyebrow: `Starts ${formatDayMonth(window.startsAt)}`,
            cta: "Preview offer",
            announcement: `${promotion.title}: choose your own price on selected scents, from ${formatDayMonth(window.startsAt)}`,
          };
        // Paused still shows: the sale stays on the site until it ends, and
        // its own page says when offers are not being taken.
        case "paused":
        case "live":
          return {
            ...base,
            eyebrow: `${formatWindowRange(window)} · ${endsInLabel(window)}`,
            cta: "View offer",
            announcement: `${promotion.title}: choose your own price on selected scents, until ${formatDayMonth(window.endsAt)}`,
          };
      }
    }),
  );
  return results.filter((r): r is ActivePromotion => r !== null);
});

/** What the homepage needs to advertise a promotion. Safe to send to the browser. */
export interface PromotionTeaser {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  cta: string;
  href: string;
  image: { desktop: string; mobile: string };
}

/** Every running promotion, ready for the homepage. Never takes the page down. */
export async function getPromotionTeasers(): Promise<PromotionTeaser[]> {
  const active = await getActivePromotions().catch(() => []);
  return active.map(({ promotion: p, products: [cover], eyebrow, cta }) => {
    const photo = cover.imageUrl ?? getCategoryImage(cover.categorySlug);
    return {
      slug: p.slug,
      title: p.title,
      description: p.description,
      eyebrow,
      cta,
      href: p.href,
      image: p.image ?? { desktop: photo, mobile: photo },
    };
  });
}

/**
 * The eye-catching figure on a promotion's banner: the deepest "was"-price
 * discount. Null when there is none, and for Name Your Price, whose minimum is
 * confidential. The banner then simply leaves it out.
 */
export function promotionHighlight(products: Product[]): string | null {
  const variants = products.flatMap((p) => p.variants.filter((v) => v.isActive));

  if (variants.some((v) => v.isNameYourPrice)) return null;

  const discounts = variants.flatMap((v) => {
    const pct = discountPercent(v.pricePesewas, v.compareAtPesewas);
    return pct === null ? [] : [pct];
  });
  if (discounts.length > 0) return `Up to ${Math.max(...discounts)}% off`;

  return null;
}

/**
 * "now GH₵ 160.00", or "from GH₵ 160.00" when the products differ in price,
 * read from the live catalog so a price change in /bo shows up here too.
 */
function priceLabel(products: Product[]): string {
  const prices = products.flatMap((p) =>
    p.variants.filter((v) => v.isActive).map((v) => v.pricePesewas),
  );
  if (prices.length === 0) return "at a special price";
  const lowest = Math.min(...prices);
  const word = prices.every((price) => price === lowest) ? "now" : "from";
  return `${word} ${formatPesewas(lowest)}`;
}
