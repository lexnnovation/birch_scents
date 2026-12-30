import { cache } from "react";
import { getNameYourPriceStatus, getProducts, type GetProductsParams } from "@/lib/api";
import { discountPercent, formatPesewas } from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";
import type { NameYourPriceStatus, Product } from "@/types";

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
   * The announcement bar line, given the promotion's active products.
   */
  announcement?: (products: Product[]) => string;
  /**
   * Wide banner photos: products on the right, dark space on the left for the
   * copy. Without them the banner falls back to the first product's photo.
   */
  image?: { desktop: string; mobile: string };
  /** Which products belong to this promotion. */
  query: GetProductsParams;
  /** For a promotion with an on/off switch. While off it still shows, blurred and marked as ended. */
  getStatus?: () => Promise<NameYourPriceStatus>;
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
    announcement: () => "Name Your Price Sales Promo: choose your own price on selected scents",
    getStatus: getNameYourPriceStatus,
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

/* --------------------------- Active promotions -------------------------- */

export interface ActivePromotion {
  promotion: Promotion;
  products: Product[];
  /** Switched off: its banner stays, blurred and marked as ended. */
  isEnded: boolean;
  /** The banner label. */
  eyebrow: string;
  cta: string;
  /** The line for the announcement bar above the header. */
  announcement: string;
}

/**
 * Promotions to show, in the order listed above: each needs at least one
 * active product. Cached per request, as the announcement bar and the page often both ask for it.
 */
export const getActivePromotions = cache(async (): Promise<ActivePromotion[]> => {
  const results = await Promise.all(
    PROMOTIONS.map(async (promotion): Promise<ActivePromotion | null> => {
      const [page, status] = await Promise.all([
        getProducts({ ...promotion.query, perPage: 100 }),
        promotion.getStatus?.(),
      ]);
      if (page.data.length === 0) return null;
      const isEnded = status !== undefined && !status.isOn;
      return {
        promotion,
        products: page.data,
        isEnded,
        eyebrow: isEnded ? "This promo has ended" : promotion.eyebrow,
        cta: isEnded ? "View promo" : "View offer",
        announcement: promotion.announcement?.(page.data) ?? promotion.title,
      };
    }),
  );
  return results.filter((r): r is ActivePromotion => r !== null);
});

/** What the homepage needs to advertise a promotion. Safe to send to the browser. */
export interface PromotionTeaser {
  slug: string;
  title: string;
  description: string;
  isEnded: boolean;
  eyebrow: string;
  cta: string;
  href: string;
  image: { desktop: string; mobile: string };
}

/** Every promotion, ended ones included, ready for the homepage. Never takes the page down. */
export async function getPromotionTeasers(): Promise<PromotionTeaser[]> {
  const active = await getActivePromotions().catch(() => []);
  return active.map(({ promotion: p, products: [cover], isEnded, eyebrow, cta }) => {
    const photo = cover.imageUrl ?? getCategoryImage(cover.categorySlug);
    return {
      slug: p.slug,
      title: p.title,
      description: p.description,
      isEnded,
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
