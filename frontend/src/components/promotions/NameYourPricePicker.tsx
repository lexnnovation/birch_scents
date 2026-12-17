"use client";

import { useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { Product, ProductVariant } from "@/types";
import { Button } from "@/components/ui/button";
import {
  discountPercent,
  formatPesewas,
  parseCedisToPesewas,
  pesewasToCedisInput,
} from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";

/** − / + step and the rounding for the suggested price: GH₵ 5. */
const STEP_PESEWAS = 500;
/** Slider granularity: GH₵ 1. */
const SLIDER_STEP_PESEWAS = 100;
/** Only offer a search box when a type has more scents than this. */
const SEARCH_THRESHOLD = 8;

export type OfferableVariant = ProductVariant & { minOfferPesewas: number };

/** One scent at one size on the offer. */
export interface OfferItem {
  product: Product;
  variant: OfferableVariant;
}

/** A type chip: one category at one size, e.g. "Reed Diffusers · 100ml". */
export interface OfferGroup {
  key: string;
  categoryName: string;
  size: string;
  items: OfferItem[];
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Midway between the minimum and the usual price, rounded to GH₵ 5. */
function suggestedOffer(v: OfferableVariant): number {
  const mid = Math.round((v.minOfferPesewas + v.pricePesewas) / 2 / STEP_PESEWAS) * STEP_PESEWAS;
  return clamp(mid, v.minOfferPesewas, v.pricePesewas);
}

/** The first scent worth showing in a type: in stock if possible. */
const firstAvailable = (g: OfferGroup) => g.items.find((i) => i.variant.stock > 0) ?? g.items[0];

/** Digits and at most one decimal point with two places, as typed. */
function onlyCedis(s: string) {
  const [whole, ...rest] = s.replace(/[^0-9.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

const SLIDER_CLASS = cn(
  "h-2 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none",
  "[&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-transparent",
  "[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-[var(--brand)] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.25)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-200 focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-[var(--brand)]/35 active:[&::-webkit-slider-thumb]:scale-115 motion-reduce:[&::-webkit-slider-thumb]:transition-none",
  "[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-transparent",
  "[&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-[var(--brand)] [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[0_2px_8px_rgba(0,0,0,0.25)] [&::-moz-range-thumb]:transition-transform [&::-moz-range-thumb]:duration-200 focus-visible:[&::-moz-range-thumb]:ring-4 focus-visible:[&::-moz-range-thumb]:ring-[var(--brand)]/35 active:[&::-moz-range-thumb]:scale-115 motion-reduce:[&::-moz-range-thumb]:transition-none",
);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Keep the choice in the address bar without a server round trip. */
function syncUrl(type: string, scent: string) {
  window.history.replaceState(null, "", `?${new URLSearchParams({ type, scent })}`);
}

const imageOf = (p: Product) => p.imageUrl ?? getCategoryImage(p.categorySlug);

/**
 * The Name Your Price page, laid out like a product configurator: a large
 * photo of the chosen scent on one side, and ① type, ② scent, ③ price
 * stacked in order on the other. A scent is always selected, so the photo
 * and slider are live from the first paint. Everything is loaded once and
 * filtered in the browser. The range checks here are for a friendly
 * experience only: the server enforces them at checkout
 * (CheckoutService::checkedOffer).
 */
export function NameYourPricePicker({
  groups,
  initialType,
  initialScent,
  opensLabel,
}: {
  groups: OfferGroup[];
  initialType?: string;
  initialScent?: string;
  /** Before the sale opens: everything works except buying, and the button says this. */
  opensLabel?: string;
}) {
  const startGroup = groups.find((g) => g.key === initialType) ?? groups[0];
  const startItem =
    startGroup.items.find((i) => i.product.slug === initialScent) ?? firstAvailable(startGroup);

  const [groupKey, setGroupKey] = useState(startGroup.key);
  const [selected, setSelected] = useState<OfferItem>(startItem);
  const [query, setQuery] = useState("");
  const [offer, setOffer] = useState(() => suggestedOffer(startItem.variant));
  const [text, setText] = useState(() => pesewasToCedisInput(offer));
  const [error, setError] = useState<string | null>(null);
  const addItem = useCart((s) => s.add);
  const reducedMotion = useReducedMotion();
  const id = useId();

  const group = groups.find((g) => g.key === groupKey) ?? groups[0];
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q === ""
      ? group.items
      : group.items.filter(
          (i) =>
            i.product.name.toLowerCase().includes(q) ||
            i.product.scentNotes?.toLowerCase().includes(q),
        );
  }, [group, query]);

  const { product, variant } = selected;
  const min = variant.minOfferPesewas;
  const max = variant.pricePesewas;
  const soldOut = variant.stock <= 0;

  function select(item: OfferItem, key = groupKey) {
    const { minOfferPesewas: lo, pricePesewas: hi } = item.variant;
    // Keep the shopper's price when it fits the new scent's range.
    const next = offer >= lo && offer <= hi ? offer : suggestedOffer(item.variant);
    setSelected(item);
    setOffer(next);
    setText(pesewasToCedisInput(next));
    setError(null);
    syncUrl(key, item.product.slug);
  }

  function chooseGroup(g: OfferGroup) {
    setGroupKey(g.key);
    setQuery("");
    select(firstAvailable(g), g.key);
  }

  function setValue(n: number) {
    const value = clamp(n, min, max);
    setOffer(value);
    setText(pesewasToCedisInput(value));
    setError(null);
  }

  function onType(value: string) {
    setText(value);
    // Quietly follow valid amounts while typing; explain problems on blur.
    const parsed = parseCedisToPesewas(value);
    if (parsed !== null && parsed >= min && parsed <= max) {
      setOffer(parsed);
      setError(null);
    }
  }

  /** The error for a typed amount, or null when it's within range. */
  function problemWith(value: string): string | null {
    const parsed = parseCedisToPesewas(value);
    if (parsed === null) return "Enter an amount in cedis, for example 150 or 150.50.";
    if (parsed < min) return `The lowest price for this one is ${formatPesewas(min)}.`;
    if (parsed > max) return `No need to pay more than the usual ${formatPesewas(max)}.`;
    return null;
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (opensLabel) return;
    const problem = problemWith(text);
    if (problem) return setError(problem);
    const amount = parseCedisToPesewas(text)!;
    addItem(
      {
        variantId: variant.id,
        productId: product.id,
        productSlug: product.slug,
        productName: product.name,
        categorySlug: product.categorySlug,
        variantLabel: variant.label,
        imageUrl: product.imageUrl,
        unitPricePesewas: amount,
        isNameYourPrice: true,
      },
      1,
    );
    toast.success(`Added ${product.name} (${variant.label}) at ${formatPesewas(amount)}`);
  }

  const savings = max - offer;
  const savingsPct = discountPercent(offer, max);
  const fillPct = max > min ? ((offer - min) / (max - min)) * 100 : 100;

  return (
    <div className="grid gap-8 pb-52 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 lg:pb-0">
      {/* The stage: the chosen scent, large. Stays in view on desktop. */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Link
          href={`/products/${product.slug}`}
          className="bg-secondary relative block aspect-[4/3] overflow-hidden rounded-3xl lg:aspect-square"
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={variant.id}
              className="absolute inset-0"
              initial={{ opacity: 0, scale: reducedMotion ? 1 : 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.35, ease: "easeOut" }}
            >
              <Image
                src={imageOf(product)}
                alt={`${product.name} ${product.categoryName.toLowerCase()}, ${variant.label}`}
                fill
                priority
                sizes="(min-width: 1024px) 600px, 100vw"
                className="object-cover"
              />
            </motion.div>
          </AnimatePresence>
          {savingsPct !== null && !soldOut && (
            <span
              className="bg-brand text-brand-foreground absolute top-4 left-4 rounded-md px-2.5 py-1 text-xs font-bold tabular-nums"
              aria-hidden="true"
            >
              {savingsPct}% OFF
            </span>
          )}
        </Link>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">
              {product.categoryName} · {variant.label}
            </p>
            <p className="font-heading mt-1 truncate text-2xl font-bold">{product.name}</p>
          </div>
          <p className="text-muted-foreground shrink-0 text-sm tabular-nums">
            Usually {formatPesewas(max)}
          </p>
        </div>
      </div>

      {/* The choices, read top to bottom. */}
      <div className="space-y-10">
        <section aria-labelledby={`${id}-step1`}>
          <Step id={`${id}-step1`} number={1} title="Choose a type" />
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Product type">
            {groups.map((g) => {
              const active = g.key === group.key;
              const from = Math.min(...g.items.map((i) => i.variant.minOfferPesewas));
              return (
                <button
                  key={g.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseGroup(g)}
                  className={cn(
                    "rounded-2xl border px-4 py-2.5 text-left transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <span className="block text-sm font-semibold">
                    {g.categoryName} · {g.size}
                  </span>
                  <span
                    className={cn(
                      "block text-xs tabular-nums",
                      active ? "text-primary-foreground/75" : "text-muted-foreground",
                    )}
                  >
                    from {formatPesewas(from)} · {plural(g.items.length, "scent")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby={`${id}-step2`}>
          <Step id={`${id}-step2`} number={2} title="Pick a scent" />
          {group.items.length > SEARCH_THRESHOLD && (
            <div className="relative mt-4">
              <Search
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${plural(group.items.length, "scent")}…`}
                aria-label="Search scents"
                className="border-border bg-card focus-visible:border-foreground h-11 w-full rounded-full border pr-4 pl-10 text-sm outline-none"
              />
            </div>
          )}
          {visible.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No scents match “{query.trim()}”.
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5">
              {visible.map((item) => {
                const isSelected = item.variant.id === variant.id;
                const itemSoldOut = item.variant.stock <= 0;
                return (
                  <li key={item.variant.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      disabled={itemSoldOut}
                      onClick={() => select(item)}
                      title={item.product.name}
                      className={cn(
                        "w-full rounded-xl p-1 text-left ring-2 transition-[box-shadow,background-color] disabled:cursor-not-allowed disabled:opacity-50",
                        isSelected ? "bg-card ring-brand" : "hover:bg-card ring-transparent",
                      )}
                    >
                      <span className="relative block aspect-square overflow-hidden rounded-lg">
                        <Image
                          src={imageOf(item.product)}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 100px, (min-width: 640px) 18vw, 23vw"
                          className="object-cover"
                        />
                        {isSelected && (
                          <span className="bg-brand text-brand-foreground absolute top-1 right-1 flex size-5 items-center justify-center rounded-full">
                            <Check className="size-3" aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block truncate text-[11px] font-semibold">
                        {item.product.name}
                      </span>
                      <span className="text-muted-foreground block text-[10px] tabular-nums">
                        {itemSoldOut
                          ? "Sold out"
                          : `from ${formatPesewas(item.variant.minOfferPesewas)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ③ floats: it sticks to the bottom of the window while the scents scroll by, then settles at the end. On phones it is the floating bar below. */}
        <section
          aria-labelledby={`${id}-step3`}
          className="hidden lg:sticky lg:bottom-4 lg:z-10 lg:block"
        >
          <div className="border-border bg-background/95 rounded-3xl border p-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.4)] backdrop-blur">
            <Step id={`${id}-step3`} number={3} title="Name your price" />
            <form onSubmit={add} noValidate className="mt-4">
              <fieldset disabled={soldOut} className="bg-secondary/50 rounded-2xl px-4 pt-4 pb-3">
                <legend className="sr-only">Your price for {product.name}</legend>
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setValue(offer - STEP_PESEWAS)}
                    disabled={offer <= min}
                    aria-label="Lower your price by GH₵ 5"
                    className="border-border bg-background hover:bg-muted flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
                  >
                    <Minus className="size-4" aria-hidden="true" />
                  </button>
                  <div className="focus-within:border-foreground flex min-w-0 items-baseline justify-center border-b-2 border-transparent pb-0.5 transition-colors">
                    <label htmlFor={`${id}-amount`} className="sr-only">
                      Your price in Ghana cedis
                    </label>
                    <span className="text-muted-foreground mr-1 text-lg font-semibold">GH₵</span>
                    <input
                      id={`${id}-amount`}
                      value={text}
                      onChange={(e) => onType(onlyCedis(e.target.value))}
                      onBlur={() => setError(problemWith(text))}
                      inputMode="decimal"
                      autoComplete="off"
                      aria-invalid={error !== null}
                      aria-describedby={error ? `${id}-error` : `${id}-savings`}
                      size={Math.max(3, text.length)}
                      className="font-heading w-auto bg-transparent text-center text-4xl font-extrabold tabular-nums outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setValue(offer + STEP_PESEWAS)}
                    disabled={offer >= max}
                    aria-label="Raise your price by GH₵ 5"
                    className="border-border bg-background hover:bg-muted flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="range"
                  min={min}
                  max={max}
                  step={SLIDER_STEP_PESEWAS}
                  value={offer}
                  onChange={(e) => setValue(parseInt(e.target.value, 10))}
                  aria-label="Your price"
                  aria-valuetext={formatPesewas(offer)}
                  // Gold fill up to the handle; the percentage only draws the track.
                  style={{
                    background: `linear-gradient(to right, var(--brand) ${fillPct}%, var(--border) ${fillPct}%)`,
                  }}
                  className={cn("mt-6", SLIDER_CLASS)}
                />
                <div className="text-muted-foreground mt-2 flex justify-between text-[11px] tabular-nums">
                  <span>{formatPesewas(min)}</span>
                  <span>{formatPesewas(max)}</span>
                </div>

                {error ? (
                  <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-destructive mt-3 text-center text-sm"
                  >
                    {error}
                  </p>
                ) : (
                  <p
                    id={`${id}-savings`}
                    aria-live="polite"
                    className="mt-3 min-h-5 text-center text-sm font-medium tabular-nums"
                  >
                    {savings > 0 && `You save ${formatPesewas(savings)} (${savingsPct}%)`}
                  </p>
                )}
              </fieldset>

              <Button
                type="submit"
                variant="cta"
                size="pill"
                disabled={soldOut || opensLabel !== undefined}
                className="mt-4 h-12 w-full gap-2"
              >
                {opensLabel ? (
                  opensLabel
                ) : soldOut ? (
                  "Sold out"
                ) : (
                  <>
                    <ShoppingBag className="size-4" aria-hidden="true" />
                    Add to cart
                  </>
                )}
              </Button>
            </form>
          </div>
        </section>
      </div>

      {/* ③ on phones: a floating price bar above the tab bar, so the price can
          be adjusted while browsing types and scents. */}
      <form
        onSubmit={add}
        noValidate
        aria-label={`Name your price for ${product.name}`}
        className="border-border bg-background/95 fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border p-3 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] backdrop-blur md:bottom-4 lg:hidden"
      >
        <div className="flex items-center gap-3">
          <span className="relative size-10 shrink-0 overflow-hidden rounded-lg">
            <Image src={imageOf(product)} alt="" fill sizes="40px" className="object-cover" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">
              {product.name}{" "}
              <span className="text-muted-foreground font-normal">· {variant.label}</span>
            </p>
            {error ? (
              <p
                id={`${id}-m-error`}
                role="alert"
                className="text-destructive text-[11px] leading-tight"
              >
                {error}
              </p>
            ) : (
              <p
                id={`${id}-m-savings`}
                aria-live="polite"
                className="text-muted-foreground text-[11px] tabular-nums"
              >
                {savings > 0
                  ? `You save ${formatPesewas(savings)} (${savingsPct}%)`
                  : `Usually ${formatPesewas(max)}`}
              </p>
            )}
          </div>
          <div className="focus-within:border-foreground flex shrink-0 items-baseline border-b-2 border-transparent transition-colors">
            <label htmlFor={`${id}-m-amount`} className="sr-only">
              Your price in Ghana cedis
            </label>
            <span className="text-muted-foreground mr-0.5 text-sm font-semibold">GH₵</span>
            <input
              id={`${id}-m-amount`}
              value={text}
              onChange={(e) => onType(onlyCedis(e.target.value))}
              onBlur={() => setError(problemWith(text))}
              inputMode="decimal"
              autoComplete="off"
              disabled={soldOut}
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-m-error` : `${id}-m-savings`}
              size={Math.max(3, text.length)}
              className="font-heading w-auto bg-transparent text-right text-2xl font-extrabold tabular-nums outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setValue(offer - STEP_PESEWAS)}
            disabled={soldOut || offer <= min}
            aria-label="Lower your price by GH₵ 5"
            className="border-border flex size-9 shrink-0 items-center justify-center rounded-full border disabled:opacity-40"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={min}
            max={max}
            step={SLIDER_STEP_PESEWAS}
            value={offer}
            disabled={soldOut}
            onChange={(e) => setValue(parseInt(e.target.value, 10))}
            aria-label="Your price"
            aria-valuetext={formatPesewas(offer)}
            style={{
              background: `linear-gradient(to right, var(--brand) ${fillPct}%, var(--border) ${fillPct}%)`,
            }}
            className={cn("min-w-0 flex-1", SLIDER_CLASS)}
          />
          <button
            type="button"
            onClick={() => setValue(offer + STEP_PESEWAS)}
            disabled={soldOut || offer >= max}
            aria-label="Raise your price by GH₵ 5"
            className="border-border flex size-9 shrink-0 items-center justify-center rounded-full border disabled:opacity-40"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        <Button
          type="submit"
          variant="cta"
          size="pill"
          disabled={soldOut || opensLabel !== undefined}
          className="mt-3 h-11 w-full gap-2"
        >
          {opensLabel ? (
            opensLabel
          ) : soldOut ? (
            "Sold out"
          ) : (
            <>
              <ShoppingBag className="size-4" aria-hidden="true" />
              Add to cart
            </>
          )}
        </Button>
      </form>
    </div>
  );
}

function Step({ id, number, title }: { id: string; number: number; title: string }) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-lg font-bold">
      <span
        className="bg-brand text-brand-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
        aria-hidden="true"
      >
        {number}
      </span>
      {title}
    </h2>
  );
}
