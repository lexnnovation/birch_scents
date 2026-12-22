"use client";

import Image from "next/image";
import Link from "next/link";
import { X, Minus, Plus } from "lucide-react";
import type { CartItem } from "@/types";
import { useCart, cartLineKey, MAX_NAME_YOUR_PRICE_QUANTITY } from "@/stores/cart";
import { formatPesewas } from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";

export function CartLineItem({ item, onNavigate }: { item: CartItem; onNavigate?: () => void }) {
  const updateQty = useCart((s) => s.updateQty);
  const remove = useCart((s) => s.remove);
  const key = cartLineKey(item);
  const atLimit = !!item.isNameYourPrice && item.quantity >= MAX_NAME_YOUR_PRICE_QUANTITY;

  return (
    <div className="flex gap-3">
      <Link
        href={`/products/${item.productSlug}`}
        onClick={onNavigate}
        aria-label={item.productName}
        className="relative size-20 shrink-0 overflow-hidden rounded-lg"
      >
        <Image
          src={item.imageUrl ?? getCategoryImage(item.categorySlug)}
          alt=""
          fill
          sizes="80px"
          className="object-cover"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2">
          <Link
            href={`/products/${item.productSlug}`}
            onClick={onNavigate}
            className="min-w-0 truncate text-sm font-semibold hover:underline"
          >
            {item.productName}
          </Link>
          {/* type="button": checkout shows these lines inside its form. */}
          <button
            type="button"
            aria-label="Remove item"
            onClick={() => remove(key)}
            className="shrink-0"
          >
            <X className="text-muted-foreground hover:text-foreground size-4" />
          </button>
        </div>
        <p className="text-muted-foreground text-xs">
          {item.variantLabel}
          {item.isNameYourPrice && <> · Your price, {formatPesewas(item.unitPricePesewas)} each</>}
        </p>
        <div
          className="mt-2 flex flex-wrap items-center justify-between gap-2"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="shrink-0 text-sm font-semibold tabular-nums">
            {formatPesewas(item.unitPricePesewas * item.quantity)}
          </span>
          <div className="border-border flex shrink-0 items-center rounded-full border text-sm">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => updateQty(key, item.quantity - 1)}
              // Stops at 1: the × removes an item, so one slip can't drop it.
              disabled={item.quantity <= 1}
              className="px-2.5 py-1.5 disabled:opacity-30"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-7 text-center tabular-nums">{item.quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => updateQty(key, item.quantity + 1)}
              disabled={atLimit}
              className="px-2.5 py-1.5 disabled:opacity-30"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
          {atLimit && (
            <p className="text-muted-foreground w-full text-xs">
              You can buy up to {MAX_NAME_YOUR_PRICE_QUANTITY} of this at your price.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
