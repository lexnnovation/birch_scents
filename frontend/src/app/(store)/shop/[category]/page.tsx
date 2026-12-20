import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCategoryBySlug, getProducts } from "@/lib/api";
import { PROMOTION_CATEGORIES } from "@/lib/promotions";
import { CategorySizeToggle } from "@/components/product/CategorySizeToggle";
import { parsePage } from "@/components/product/Pagination";

type Params = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ size?: string; page?: string }>;
};

// Product/category data changes live (admin edits, stock changes) — never
// let Next bake a build-time snapshot into static HTML.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Pick<Params, "params">): Promise<Metadata> {
  const { category } = await params;
  const cat = await getCategoryBySlug(category);
  if (!cat) return { title: "Not found" };
  return {
    title: `${cat.name} in Ghana`,
    description: `${cat.description} Delivered across Ghana by Birchscents.`,
    alternates: { canonical: `/shop/${cat.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Params) {
  const { category } = await params;
  // A promotion category has its own page under /promotions.
  const promotionHref = PROMOTION_CATEGORIES[category];
  if (promotionHref) redirect(promotionHref);
  const { size, page } = await searchParams;
  const [cat, products] = await Promise.all([
    getCategoryBySlug(category),
    getProducts({ categorySlug: category, perPage: 100 }),
  ]);
  if (!cat) notFound();

  // A category is small enough to load whole: the size filter and the
  // paging both work over the full list (see CategorySizeToggle).
  return (
    <CategorySizeToggle
      products={products.data}
      categorySlug={category}
      size={size}
      page={parsePage(page)}
    />
  );
}
