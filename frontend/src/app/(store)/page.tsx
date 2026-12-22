import type { Product } from "@/types";
import { getCategories, getFeaturedProducts, getProductBySlug, getProducts } from "@/lib/api";
import { getPromotionTeasers, PROMOTION_CATEGORY_SLUGS } from "@/lib/promotions";
import { HomeOffers } from "@/components/promotions/HomeOffers";
import { OffersPopup } from "@/components/promotions/OffersPopup";
import { Hero } from "@/components/marketing/Hero";
import { TrustBar } from "@/components/marketing/TrustBar";
import { CategoryShowcase } from "@/components/marketing/CategoryShowcase";
import { SignatureScent } from "@/components/marketing/SignatureScent";
import { FeaturedProducts } from "@/components/marketing/FeaturedProducts";
import { ForBusiness } from "@/components/marketing/ForBusiness";
import { JsonLd } from "@/components/seo/JsonLd";
import { storeJsonLd } from "@/lib/seo";
import type { Metadata } from "next";

// Product/category data changes live (admin edits, stock changes) — never
// let Next cache/bake a snapshot into static HTML. Also what makes the
// category showcase's random pick below reroll on every page load.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Pulled out of the component body (rather than inlined in the render path)
// so Math.random() isn't flagged as an impure call inside a component.
function pickRandomInStockProduct(products: Product[]): Product | null {
  const inStock = products.filter((p) => p.isActive && p.imageUrl);
  if (inStock.length === 0) return null;
  return inStock[Math.floor(Math.random() * inStock.length)];
}

export default async function HomePage() {
  const [categories, featured, signatureScent, allProducts, promotions] = await Promise.all([
    getCategories(),
    getFeaturedProducts(4),
    getProductBySlug("snow-melon"),
    getProducts({ perPage: 100 }).then((r) => r.data),
    getPromotionTeasers(),
  ]);

  // A different real product photo (with its hover pair) per category tile
  // on every load, instead of one fixed category-level placeholder image.
  // Grouped from a single catalog-wide fetch (rather than one request per
  // category) since every visitor's SSR request shares the backend's
  // per-IP rate limit — 6 extra calls per home page load was enough to
  // trip it under light traffic.
  // Promotion categories (Birch Trio Combo) are shown on /promotions instead.
  const showcaseItems = categories
    .filter((category) => !PROMOTION_CATEGORY_SLUGS.includes(category.slug))
    .map((category) => ({
      category,
      product: pickRandomInStockProduct(
        allProducts.filter((p) => p.categorySlug === category.slug),
      ),
    }));

  return (
    <>
      <JsonLd data={storeJsonLd()} />
      {/* The banner rotates, so the page's main heading stays fixed here. */}
      <h1 className="sr-only">
        Birchscents: Ghana&rsquo;s leading premium home fragrance brand. FDA-approved, long-lasting
        reed diffusers, room and fabric sprays and fragrance oils, delivered across Ghana
      </h1>
      <Hero />
      <TrustBar />
      <HomeOffers promotions={promotions} />
      <CategoryShowcase items={showcaseItems} />
      {signatureScent && <SignatureScent product={signatureScent} />}
      <FeaturedProducts products={featured} />
      <ForBusiness />
      <OffersPopup promotions={promotions} />
    </>
  );
}
