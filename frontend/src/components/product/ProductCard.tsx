"use client";

import { ShoppingBag } from "lucide-react";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import type { Product, ProductVariant } from "@/types";
import { isCombo } from "@/lib/combos";
import { formatPesewas, discountPercent } from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";
import { useCart } from "@/stores/cart";
import { cn } from "@/lib/utils";
import { hoverLift } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Wraps card content in a real link when in stock; a plain, non-navigating div otherwise. */
function CardLink({
  href,
  disabled,
  className,
  children,
}: {
  href: string;
  disabled: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return <div className={className}>{children}</div>;
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/** Storefront product card — grey rounded tile, sale/flagship pills, from-price, quick-add. */
export function ProductCard({ product }: { product: Product }) {
  const cheapest = product.variants.reduce(
    (a, b) => (b.pricePesewas < a.pricePesewas ? b : a),
    product.variants[0],
  );
  const pct = discountPercent(cheapest.pricePesewas, cheapest.compareAtPesewas);
  const multi = product.variants.length > 1;
  const inStock = product.variants.some((v) => v.isActive && v.stock > 0);
  const reducedMotion = useReducedMotion();
  const hoverImage = product.gallery[0] ?? null;

  return (
    <motion.div
      className="group"
      initial="rest"
      whileHover="hover"
      variants={hoverLift}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.25, ease: "easeOut" }}
    >
      <CardLink href={`/products/${product.slug}`} disabled={!inStock} className="block">
        <div className="bg-secondary relative mb-3 aspect-square overflow-hidden rounded-xl">
          <Image
            src={product.imageUrl ?? getCategoryImage(product.categorySlug)}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 23vw, (min-width: 768px) 31vw, 47vw"
            className={cn(
              "object-cover transition-transform duration-500",
              inStock ? "group-hover:scale-[1.04]" : "opacity-40",
            )}
          />
          {hoverImage && inStock && (
            <Image
              src={hoverImage}
              alt=""
              aria-hidden="true"
              fill
              sizes="(min-width: 1024px) 23vw, (min-width: 768px) 31vw, 47vw"
              className="object-cover opacity-0 transition-opacity duration-300 group-hover:scale-[1.04] group-hover:opacity-100 motion-reduce:transition-none"
            />
          )}
          {!inStock ? (
            <span className="bg-foreground text-background absolute top-2.5 left-2.5 rounded-md px-2.5 py-1.5 text-xs font-bold tracking-[0.08em] uppercase">
              Out of stock
            </span>
          ) : (
            <>
              {product.isFeatured && (
                <span className="bg-primary text-primary-foreground absolute top-2.5 left-2.5 rounded-md px-2 py-1 text-[9px] font-semibold tracking-[0.12em] uppercase">
                  Flagship
                </span>
              )}
              {pct !== null && (
                <span className="bg-brand text-brand-foreground absolute bottom-2.5 left-2.5 rounded-md px-2 py-1 text-[11px] font-bold">
                  {pct}% OFF
                </span>
              )}
            </>
          )}
        </div>
        <p className="eyebrow">{product.categoryName}</p>
      </CardLink>

      {/* Name links to the PDP too, but sits outside the image's <Link> so
          it can share this block with the price without nesting an anchor
          inside another anchor. Always stacked (name, then price) at every
          breakpoint — sharing a row got cramped once a discount adds a
          third price element ("From" + price + struck-through compare
          price) right next to the name. */}
      <CardLink
        href={`/products/${product.slug}`}
        disabled={!inStock}
        className="mt-1 flex flex-col gap-1"
      >
        <h3
          className={cn(
            "truncate text-[15px] leading-snug font-semibold tracking-tight",
            !inStock && "text-muted-foreground",
          )}
        >
          {product.name}
        </h3>
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {multi && <span className="text-muted-foreground text-xs">From</span>}
          <span
            className={cn(
              "text-[15px] font-semibold tabular-nums",
              !inStock && "text-muted-foreground",
            )}
          >
            {formatPesewas(cheapest.pricePesewas)}
          </span>
          {cheapest.compareAtPesewas !== null && (
            <span className="text-muted-foreground ml-1 text-[13px] tabular-nums line-through">
              {formatPesewas(cheapest.compareAtPesewas)}
            </span>
          )}
        </span>
      </CardLink>

      {/* Sits where the price row used to be — a plain sibling, not wrapped
          in the PDP <Link>, since it's interactive. */}
      {inStock && (
        <div className="mt-1.5">
          <QuickAdd product={product} />
        </div>
      )}
    </motion.div>
  );
}

/** Mirrors `BuyPanel`'s size pills + Add to cart button, just compact enough for a card row. */
function QuickAdd({ product }: { product: Product }) {
  const addItem = useCart((s) => s.add);
  const [open, setOpen] = useState(false);
  const firstActive =
    product.variants.find((v) => v.isActive && v.stock > 0) ?? product.variants[0];
  const [variant, setVariant] = useState<ProductVariant>(firstActive);

  function add(v: ProductVariant) {
    addItem(
      {
        variantId: v.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        categorySlug: product.categorySlug,
        variantLabel: v.label,
        imageUrl: product.imageUrl,
        unitPricePesewas: v.pricePesewas,
      },
      1,
    );
    toast.success(`Added ${product.name} (${v.label}) to cart`);
    setOpen(false);
  }

  const detailButton = (
    <Button
      asChild
      type="button"
      variant="outline"
      size="sm"
      className="h-auto flex-1 rounded-full px-4 py-2 tracking-wide uppercase"
    >
      <Link href={`/products/${product.slug}`}>More detail</Link>
    </Button>
  );

  // A set can't be added from here: its scents are picked on its own page.
  if (isCombo(product.slug)) {
    return (
      <Button
        asChild
        variant="cta"
        size="sm"
        className="h-auto w-full rounded-full px-4 py-2 tracking-wide whitespace-normal uppercase"
      >
        <Link href={`/products/${product.slug}`}>Choose your scents</Link>
      </Button>
    );
  }

  if (product.variants.length === 1) {
    return (
      <div className="flex flex-col gap-2 md:flex-row">
        <Button
          type="button"
          variant="cta"
          size="sm"
          className="h-auto flex-1 gap-1.5 rounded-full px-4 py-2 tracking-wide uppercase"
          onClick={() => add(product.variants[0])}
        >
          <ShoppingBag className="size-3.5" aria-hidden="true" />
          Add to cart
        </Button>
        {detailButton}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="cta"
            size="sm"
            className="h-auto flex-1 gap-1.5 rounded-full px-4 py-2 tracking-wide uppercase"
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" />
            Add to cart
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-4">
          <p className="eyebrow mb-2 px-1">Size</p>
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
          <Button
            variant="cta"
            size="pill"
            className="mt-3 h-12 w-full gap-2"
            onClick={() => add(variant)}
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            Add to cart
          </Button>
        </PopoverContent>
      </Popover>
      {detailButton}
    </div>
  );
}
