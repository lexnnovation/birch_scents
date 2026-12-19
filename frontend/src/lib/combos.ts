import { getProducts } from "@/lib/api";

/** One piece of a set, with every scent the customer can pick for it. */
export interface ComboPiece {
  name: string;
  size: string;
  options: ComboOption[];
}

export interface ComboOption {
  variantId: string;
  scent: string;
  imageUrl: string | null;
  categorySlug: string;
}

/**
 * Sets whose scents the customer chooses, keyed by product slug, pieces in
 * order. Checkout checks the choices, so this must match backend/config/combos.php.
 */
const COMBOS: Record<string, { name: string; categorySlug: string; size: string }[]> = {
  "birch-trio": [
    { name: "Reed Diffuser", categorySlug: "reed-diffusers", size: "100ml" },
    { name: "Room & Fabric Spray", categorySlug: "room-sprays", size: "500ml" },
    { name: "Fragrance Oil", categorySlug: "fragrance-oils", size: "30ml" },
  ],
};

export const isCombo = (productSlug: string) => Object.hasOwn(COMBOS, productSlug);

/**
 * The pieces of a set with the scents on sale right now, or null for an
 * ordinary product. Switching a scent off in /bo takes it out of here too.
 */
export async function getComboPieces(productSlug: string): Promise<ComboPiece[] | null> {
  if (!isCombo(productSlug)) return null;
  return Promise.all(
    COMBOS[productSlug].map(async ({ name, categorySlug, size }) => {
      const { data } = await getProducts({ categorySlug, perPage: 100 });
      return {
        name,
        size,
        options: data.flatMap((p) =>
          p.variants
            .filter((v) => v.label === size && v.isActive && v.stock > 0)
            .map((v) => ({
              variantId: v.id,
              scent: p.name,
              imageUrl: p.imageUrl,
              categorySlug: p.categorySlug,
            })),
        ),
      };
    }),
  );
}
