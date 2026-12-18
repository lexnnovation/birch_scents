import type { Metadata } from "next";
import Link from "next/link";
import { getProducts } from "@/lib/api";
import { ProductGrid } from "@/components/product/ProductGrid";

export const metadata: Metadata = {
  title: "Birch Trio Combos",
  description:
    "Birchscents favourites gathered into sets: thoughtful gifts for every room, kindly priced.",
  alternates: { canonical: "/promotions/birch-combos" },
};

// Which combos are on sale changes with admin edits.
export const dynamic = "force-dynamic";

export default async function BirchCombosPage() {
  const { data: products } = await getProducts({ categorySlug: "birch-combos", perPage: 100 });

  return (
    <section className="mx-auto max-w-310 px-4 py-16 md:px-8 md:py-20">
      <nav aria-label="Breadcrumb" className="text-muted-foreground mb-6 text-sm">
        <Link
          href="/promotions"
          className="hover:text-foreground underline-offset-4 hover:underline"
        >
          Promotions
        </Link>{" "}
        / <span aria-current="page">Birch Trio Combos</span>
      </nav>
      <div className="mb-10 max-w-2xl">
        <p className="eyebrow">Birch Trio Combo</p>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Birch Trio Combos</h1>
        <p className="text-muted-foreground mt-3 leading-relaxed">
          Our favourite pieces, gathered into thoughtful sets — a warm welcome for every room,
          kindly priced for the holidays.
        </p>
      </div>

      {products.length === 0 ? (
        <div className="border-border rounded-2xl border p-10 text-center">
          <p className="text-muted-foreground">No combos right now. New sets are on their way.</p>
          <Link href="/promotions" className="mt-4 inline-block text-sm font-semibold underline">
            See other promotions
          </Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </section>
  );
}
