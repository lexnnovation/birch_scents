import type { Metadata } from "next";
import Link from "next/link";
import { getNameYourPriceWindow, getProducts } from "@/lib/api";
import {
  endsInLabel,
  formatDayMonth,
  formatWeekdayDayMonth,
  formatWindowRange,
  windowStatus,
} from "@/lib/promotions";
import type { Product } from "@/types";
import { NameYourPricePicker, type OfferGroup } from "@/components/promotions/NameYourPricePicker";

export const metadata: Metadata = {
  title: "Name Your Price Sales Promo",
  description: "Make an offer on a selection of Birchscents products.",
  alternates: { canonical: "/promotions/name-your-price" },
};

// Which products are on the offer changes with admin edits.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ type?: string; scent?: string }> };

/** Every product on the offer, however many pages that takes. */
async function getOfferProducts(): Promise<Product[]> {
  const products: Product[] = [];
  for (let page = 1; ; page++) {
    const res = await getProducts({ nameYourPrice: true, page, perPage: 100 });
    products.push(...res.data);
    if (page >= res.meta.lastPage) return products;
  }
}

/** One chip per category + size, e.g. "Reed Diffusers · 100ml": scents in stock A–Z, then sold-out ones. */
function groupOffers(products: Product[]): OfferGroup[] {
  const groups = new Map<string, OfferGroup>();
  for (const product of products) {
    for (const variant of product.variants) {
      if (!variant.isActive || !variant.isNameYourPrice) continue;
      const key = `${product.categorySlug}-${variant.label}`.toLowerCase();
      const group = groups.get(key) ?? {
        key,
        categoryName: product.categoryName,
        size: variant.label,
        items: [],
      };
      group.items.push({ product, variant });
      groups.set(key, group);
    }
  }
  return [...groups.values()]
    .map((g) => ({
      ...g,
      items: g.items.sort(
        (a, b) =>
          Number(b.variant.stock > 0) - Number(a.variant.stock > 0) ||
          a.product.name.localeCompare(b.product.name),
      ),
    }))
    .sort(
      (a, b) =>
        a.categoryName.localeCompare(b.categoryName) || parseInt(a.size, 10) - parseInt(b.size, 10),
    );
}

export default async function NameYourPricePage({ searchParams }: Props) {
  const [{ type, scent }, products, window] = await Promise.all([
    searchParams,
    getOfferProducts(),
    getNameYourPriceWindow(),
  ]);
  const groups = groupOffers(products);
  const status = windowStatus(window);

  return (
    <section className="mx-auto max-w-310 px-4 py-16 md:px-8 md:py-20">
      <nav aria-label="Breadcrumb" className="text-muted-foreground mb-6 text-sm">
        <Link
          href="/promotions"
          className="hover:text-foreground underline-offset-4 hover:underline"
        >
          Promotions
        </Link>{" "}
        / <span aria-current="page">Name Your Price Sales Promo</span>
      </nav>
      <div className="mb-10 max-w-2xl">
        <p className="eyebrow">
          {status === "live"
            ? `${formatWindowRange(window)} · ${endsInLabel(window)}`
            : formatWindowRange(window)}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Name Your Price Sales Promo</h1>
        <p className="text-muted-foreground mt-3 leading-relaxed">
          Choose a type, make your pick, then tell us what you would like to pay. If we accept your
          offer, it is yours at that price.
        </p>
      </div>

      {status === "upcoming" && groups.length > 0 && (
        <p
          role="status"
          className="border-brand/40 bg-brand/10 mb-10 rounded-2xl border px-5 py-4 text-sm"
        >
          <strong className="font-semibold">A preview.</strong> The Name Your Price Sales Promo
          opens on {formatWeekdayDayMonth(window.startsAt)} and runs until{" "}
          {formatWeekdayDayMonth(window.endsAt)}. Look around and choose your favourites now.
        </p>
      )}

      {status === "paused" && groups.length > 0 && (
        <p
          role="status"
          className="border-brand/40 bg-brand/10 mb-10 rounded-2xl border px-5 py-4 text-sm"
        >
          The Name Your Price Sales Promo is not open right now. Please check back soon.
        </p>
      )}

      {status === "ended" || groups.length === 0 ? (
        <div className="border-border rounded-2xl border p-10 text-center">
          <p className="text-muted-foreground">This offer has ended. Thank you for joining us.</p>
          <Link href="/promotions" className="mt-4 inline-block text-sm font-semibold underline">
            See other promotions
          </Link>
        </div>
      ) : (
        <NameYourPricePicker
          groups={groups}
          initialType={type}
          initialScent={scent}
          opensLabel={
            status === "upcoming"
              ? `Opens ${formatDayMonth(window.startsAt)}`
              : status === "paused"
                ? "Not open right now"
                : undefined
          }
        />
      )}
    </section>
  );
}
