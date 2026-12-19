"use client";

import { useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product, ProductVariant } from "@/types";
import { Button } from "@/components/ui/button";
import { ComboPicker } from "@/components/product/ComboPicker";
import type { ComboPiece } from "@/lib/combos";
import { formatPesewas, discountPercent } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";

/**
 * Purchase panel — size selector, quantity, price, and add-to-cart. A combo
 * also gets a scent menu per piece, and needs all of them picked.
 */
export function BuyPanel({
  product,
  comboPieces,
}: {
  product: Product;
  comboPieces: ComboPiece[] | null;
}) {
  const firstActive =
    product.variants.find((v) => v.isActive && v.stock > 0) ?? product.variants[0];
  const [variant, setVariant] = useState<ProductVariant>(firstActive);
  const [qty, setQty] = useState(1);
  const [chosen, setChosen] = useState<string[]>(() => comboPieces?.map(() => "") ?? []);
  const [showMissing, setShowMissing] = useState(false);
  const addItem = useCart((s) => s.add);

  const pct = discountPercent(variant.pricePesewas, variant.compareAtPesewas);
  const outOfStock =
    !variant.isActive ||
    variant.stock <= 0 ||
    !!comboPieces?.some((piece) => piece.options.length === 0);

  function add() {
    if (chosen.includes("")) {
      setShowMissing(true);
      return;
    }
    // e.g. "Cloud 9 Reed Diffuser, Orchid Room & Fabric Spray, ...", as the order will say.
    const scents = comboPieces
      ?.map((piece, i) => {
        const option = piece.options.find((o) => o.variantId === chosen[i]);
        return `${option?.scent} ${piece.name}`;
      })
      .join(", ");
    addItem(
      {
        variantId: variant.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        categorySlug: product.categorySlug,
        variantLabel: scents ?? variant.label,
        imageUrl: product.imageUrl,
        unitPricePesewas: variant.pricePesewas,
        ...(comboPieces ? { choices: chosen } : {}),
      },
      qty,
    );
    toast.success(
      `Added ${qty} × ${product.name}${comboPieces ? "" : ` (${variant.label})`} to cart`,
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="text-2xl font-extrabold tabular-nums">
          {formatPesewas(variant.pricePesewas)}
        </span>
        {variant.compareAtPesewas !== null && (
          <span className="text-muted-foreground tabular-nums line-through">
            {formatPesewas(variant.compareAtPesewas)}
          </span>
        )}
        {pct !== null && (
          <span className="bg-brand text-brand-foreground rounded-md px-2 py-0.5 text-xs font-bold">
            {pct}% OFF
          </span>
        )}
      </div>

      {product.variants.length > 1 && (
        <div className="mt-6">
          <p className="eyebrow mb-2">Size</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Size">
            {product.variants.map((v) => {
              const disabled = !v.isActive || v.stock <= 0;
              const selected = v.id === variant.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => setVariant(v)}
                  className={cn(
                    "rounded-full border px-5 py-2.5 text-sm transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-muted",
                    disabled && "cursor-not-allowed line-through opacity-40",
                  )}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {comboPieces && (
        <ComboPicker
          pieces={comboPieces}
          chosen={chosen}
          onChoose={(index, variantId) =>
            setChosen((c) => c.map((id, i) => (i === index ? variantId : id)))
          }
          showMissing={showMissing}
        />
      )}

      <div className="mt-6 flex items-center gap-4">
        <div className="border-border flex items-center rounded-full border">
          <button
            aria-label="Decrease quantity"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="p-3"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-8 text-center tabular-nums">{qty}</span>
          <button
            aria-label="Increase quantity"
            onClick={() => setQty((q) => q + 1)}
            className="p-3"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <Button
          variant="cta"
          size="pill"
          className="h-12 flex-1 gap-2"
          disabled={outOfStock}
          onClick={add}
        >
          {outOfStock ? (
            "Out of stock"
          ) : (
            <>
              <ShoppingBag className="size-4" aria-hidden="true" />
              Add to cart
            </>
          )}
        </Button>
      </div>
      {showMissing && chosen.includes("") && (
        <p role="alert" className="text-destructive mt-3 text-sm">
          Choose a scent for each item to add this set to your cart.
        </p>
      )}
    </div>
  );
}
