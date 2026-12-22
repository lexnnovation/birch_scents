import type { Product } from "@/types";
import { PROMOTION_CATEGORIES } from "@/lib/promotions";
import { SITE_URL } from "@/lib/site";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";

/** What each kind of product is called on its own, for titles. */
const PRODUCT_KIND: Record<string, string> = {
  "reed-diffusers": "Reed Diffuser",
  "room-sprays": "Room & Fabric Spray",
  "fragrance-oils": "Fragrance Oil",
};

/**
 * A product's name as people search for it: "Snow Melon Reed Diffuser 100ml"
 * rather than "Snow Melon". Names that already say what they are stay as they are.
 */
export function productSearchName(product: Product): string {
  const kind = PRODUCT_KIND[product.categorySlug];
  const sizes = product.variants.filter((v) => v.isActive).map((v) => v.label);
  const size = sizes.length === 1 && sizes[0] !== "Standard" ? sizes[0] : null;
  return [product.name, kind, size].filter(Boolean).join(" ");
}

/** "7800" pesewas → "78.00", without floating-point maths. */
function pesewasToDecimal(pesewas: number): string {
  return `${Math.floor(pesewas / 100)}.${String(pesewas % 100).padStart(2, "0")}`;
}

const absolute = (path: string) => new URL(path, SITE_URL).toString();

/** Where a category lives on the site: promotions have their own page. */
const categoryPath = (slug: string) => PROMOTION_CATEGORIES[slug] ?? `/shop/${slug}`;

const STORE_ID = `${SITE_URL}/#store`;

/** The business itself, for search engines and AI answers. */
export function storeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        "@id": STORE_ID,
        name: "Birchscents",
        alternateName: "Birch",
        url: SITE_URL,
        logo: absolute("/icon.png"),
        slogan: "Inhale and Feel the Difference",
        description:
          "Ghana's leading premium home fragrance brand. Shop FDA-approved, long-lasting reed diffusers, room and fabric sprays and fragrance oils, delivered across Ghana.",
        address: { "@type": "PostalAddress", addressLocality: "Accra", addressCountry: "GH" },
        areaServed: { "@type": "Country", name: "Ghana" },
        currenciesAccepted: "GHS",
        paymentAccepted: "Visa, Mastercard, MTN MoMo, Telecel Cash, AT Money",
        ...(WHATSAPP_NUMBER ? { telephone: `+${WHATSAPP_NUMBER}` } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Birchscents",
        url: SITE_URL,
        publisher: { "@id": STORE_ID },
        potentialAction: {
          "@type": "SearchAction",
          target: `${absolute("/shop")}?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

/**
 * One product with its prices and stock. Only the regular price: a Name Your
 * Price minimum is confidential and never goes here.
 */
export function productJsonLd(product: Product) {
  const url = absolute(`/products/${product.slug}`);
  const images = [product.imageUrl, ...product.gallery].filter((src): src is string => !!src);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: productSearchName(product),
        description: product.description,
        url,
        ...(images.length > 0 ? { image: images.map(absolute) } : {}),
        brand: { "@type": "Brand", name: "Birchscents" },
        category: product.categoryName,
        offers: product.variants
          .filter((v) => v.isActive)
          .map((v) => ({
            "@type": "Offer",
            sku: v.sku,
            name: v.label === "Standard" ? product.name : `${product.name} ${v.label}`,
            price: pesewasToDecimal(v.pricePesewas),
            priceCurrency: "GHS",
            availability:
              v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            url,
            seller: { "@id": STORE_ID },
          })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { name: "Home", path: "/" },
          { name: product.categoryName, path: categoryPath(product.categorySlug) },
          { name: product.name, path: `/products/${product.slug}` },
        ].map((crumb, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: crumb.name,
          item: absolute(crumb.path),
        })),
      },
    ],
  };
}
