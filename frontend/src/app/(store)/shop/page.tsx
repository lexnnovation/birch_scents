import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProducts } from "@/lib/api";
import { PROMOTION_CATEGORY_SLUGS } from "@/lib/promotions";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Pagination, STORE_PAGE_SIZE, parsePage } from "@/components/product/Pagination";

export const metadata: Metadata = {
  title: "Shop home fragrance in Ghana",
  description:
    "Ghana's leading premium home fragrance brand. Shop FDA-approved, long-lasting reed diffusers, room and fabric sprays and fragrance oils, delivered across Ghana.",
  alternates: { canonical: "/shop" },
};

// Product/category data changes live (admin edits, stock changes) — never
// let Next bake a build-time snapshot into static HTML.
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; page?: string }> };

export default async function ShopPage({ searchParams }: Props) {
  const { q, page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  // Promotion products (Birch Trio Combo) live under /promotions, so the "All
  // fragrances" grid leaves them out. A search still finds them.
  const result = await getProducts({
    search: q,
    excludeCategorySlugs: q ? undefined : PROMOTION_CATEGORY_SLUGS,
    page,
    perPage: STORE_PAGE_SIZE,
  });

  // A stale link to a page that no longer exists lands on the last real one.
  if (page > result.meta.lastPage && result.meta.total > 0) {
    const params = new URLSearchParams({ ...(q ? { q } : {}), page: String(result.meta.lastPage) });
    redirect(`/shop?${params}`);
  }

  return (
    <>
      <ProductGrid
        products={result.data}
        emptyMessage={q ? `No fragrances match “${q}”.` : undefined}
      />
      <Pagination page={page} lastPage={result.meta.lastPage} pathname="/shop" query={{ q }} />
    </>
  );
}
