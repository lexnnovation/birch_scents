import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getComboPieces } from "@/lib/combos";
import { getProductBySlug, getRelatedProducts } from "@/lib/api";
import { ComboGallery } from "@/components/product/ComboGallery";
import { ComboSelectionProvider } from "@/components/product/ComboSelection";
import { ProductGallery } from "@/components/product/ProductGallery";
import { BuyPanel } from "@/components/product/BuyPanel";
import { ProductGrid } from "@/components/product/ProductGrid";
import { JsonLd } from "@/components/seo/JsonLd";
import { productJsonLd, productSearchName } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

// Product data changes live (admin edits, stock changes) — never let Next
// bake a build-time snapshot into static HTML.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Not found" };
  // Own share preview per product (WhatsApp, Instagram, X), otherwise links
  // fall back to the generic site-wide card. Relative image paths resolve
  // against metadataBase in the root layout.
  const image = product.imageUrl ?? product.gallery[0];
  const name = productSearchName(product);
  const shareTitle = `${name} · Birchscents`;
  const images = image ? [{ url: image, alt: product.name }] : undefined;
  return {
    title: name,
    description: `${product.description} Delivered across Ghana.`,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: "website",
      title: shareTitle,
      description: product.tagline || product.description,
      url: `/products/${product.slug}`,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description: product.tagline || product.description,
      images,
    },
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, comboPieces] = await Promise.all([
    getRelatedProducts(product.categorySlug, product.slug, 4),
    getComboPieces(product.slug),
  ]);

  return (
    <div className="mx-auto max-w-310 px-4 py-10 md:px-8">
      <JsonLd data={productJsonLd(product)} />
      <ComboSelectionProvider key={product.slug} pieces={comboPieces}>
        <div className="grid gap-10 md:grid-cols-2">
          {comboPieces ? <ComboGallery product={product} /> : <ProductGallery product={product} />}

          <div>
            <p className="eyebrow">{product.categoryName}</p>
            <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{product.name}</h1>
            <p className="text-muted-foreground mt-2">{product.tagline}</p>

            <BuyPanel product={product} />

            <div className="border-border mt-8 border-t pt-6">
              <p className="eyebrow mb-2">Description</p>
              {/* pre-line keeps line breaks typed into a description, e.g. a combo's item list. */}
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
              {product.scentNotes && (
                <>
                  <p className="eyebrow mt-6 mb-2">Scent notes</p>
                  <p className="text-muted-foreground">{product.scentNotes}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </ComboSelectionProvider>

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-8 text-2xl font-extrabold">Complete the atmosphere</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
