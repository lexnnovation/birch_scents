import { getCategories } from "@/lib/api";
import { PROMOTION_CATEGORY_SLUGS } from "@/lib/promotions";
import { ShopChrome } from "@/components/product/ShopChrome";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  // Promotion categories (Birch Trio Combos) live under /promotions, not here.
  const categories = (await getCategories()).filter(
    (c) => !PROMOTION_CATEGORY_SLUGS.includes(c.slug),
  );
  return <ShopChrome categories={categories}>{children}</ShopChrome>;
}
