"use client";

import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Loader2, Search } from "lucide-react";
import type { ApiError, Product, ProductVariant } from "@/types";
import { Button } from "@/components/ui/button";
import { submitOffer } from "@/lib/api";
import { discountPercent, formatPesewas, parseCedisToPesewas } from "@/lib/money";
import { getCategoryImage } from "@/lib/placeholder";
import { cn } from "@/lib/utils";
import { useCart } from "@/stores/cart";

/** Only offer a search box when a type has more scents than this. */
const SEARCH_THRESHOLD = 8;

/** One scent at one size on the offer. */
export interface OfferItem {
  product: Product;
  variant: ProductVariant;
}

/** A type chip: one category at one size, e.g. "Reed Diffusers · 100ml". */
export interface OfferGroup {
  key: string;
  categoryName: string;
  size: string;
  items: OfferItem[];
}

/** The first scent worth showing in a type: in stock if possible. */
const firstAvailable = (g: OfferGroup) => g.items.find((i) => i.variant.stock > 0) ?? g.items[0];

/** Digits and at most one decimal point with two places, as typed. */
function onlyCedis(s: string) {
  const [whole, ...rest] = s.replace(/[^0-9.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

/** What the shopper is told after submitting an offer. */
type Reply =
  { tone: "error"; message: string } | { tone: "accepted"; message: string; amount: number };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Types whose choices are fragrances. Anything else, like the vase, is an item. */
const SCENTED_CATEGORIES = new Set(["reed-diffusers", "room-sprays", "fragrance-oils"]);

/** What one choice in a type is called: "scent" or "item". */
const choiceWord = (g: OfferGroup) =>
  SCENTED_CATEGORIES.has(g.items[0]?.product.categorySlug ?? "") ? "scent" : "item";

/** Keep the choice in the address bar without a server round trip. */
function syncUrl(type: string, scent: string) {
  window.history.replaceState(null, "", `?${new URLSearchParams({ type, scent })}`);
}

const imageOf = (p: Product) => p.imageUrl ?? getCategoryImage(p.categorySlug);

/**
 * The Name Your Price page, laid out like a product configurator: a large
 * photo of the chosen scent on one side, and ① type, ② scent, ③ price
 * stacked in order on the other. A scent is always selected, so the photo is
 * live from the first paint. The shopper types an offer and the server answers
 * it: the minimum is confidential and never reaches the browser. An accepted
 * offer goes into the cart, and checkout checks it once more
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
  /** While the sale is closed: everything works except buying, and the button says this. */
  opensLabel?: string;
}) {
  const startGroup = groups.find((g) => g.key === initialType) ?? groups[0];
  const startItem =
    startGroup.items.find((i) => i.product.slug === initialScent) ?? firstAvailable(startGroup);

  const [groupKey, setGroupKey] = useState(startGroup.key);
  const [selected, setSelected] = useState<OfferItem>(startItem);
  const [query, setQuery] = useState("");
  const [text, setText] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [checking, setChecking] = useState(false);
  // Bumped when the scent changes, so a late answer for the old one is dropped.
  const requestRef = useRef(0);
  const addItem = useCart((s) => s.add);
  const closeCart = useCart((s) => s.closeCart);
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
  const regularPrice = variant.pricePesewas;
  const soldOut = variant.stock <= 0;

  function reset() {
    requestRef.current++;
    setText("");
    setReply(null);
    setChecking(false);
  }

  function select(item: OfferItem, key = groupKey) {
    setSelected(item);
    reset();
    syncUrl(key, item.product.slug);
  }

  function chooseGroup(g: OfferGroup) {
    setGroupKey(g.key);
    setQuery("");
    select(firstAvailable(g), g.key);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (opensLabel || soldOut || checking) return;

    const amount = parseCedisToPesewas(text);
    if (!amount) {
      setReply({ tone: "error", message: "Enter an amount in cedis, for example 150 or 150.50." });
      return;
    }

    const request = ++requestRef.current;
    setChecking(true);
    setReply(null);
    try {
      const answer = await submitOffer(variant.id, amount);
      if (request !== requestRef.current) return;
      if (answer.result !== "accepted") {
        setReply({ tone: "error", message: answer.message });
        return;
      }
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
      // Adding opens the cart drawer, which would cover the good news.
      closeCart();
      setReply({ tone: "accepted", message: answer.message, amount });
    } catch (err) {
      if (request !== requestRef.current) return;
      const { status, message } = err as ApiError;
      setReply({
        tone: "error",
        message: status === 429 ? "Too many tries. Please wait a minute and try again." : message,
      });
    } finally {
      if (request === requestRef.current) setChecking(false);
    }
  }

  const accepted = reply?.tone === "accepted" ? reply : null;
  const savingsPct = accepted ? discountPercent(accepted.amount, regularPrice) : null;
  const offerProps = {
    text,
    onType: (value: string) => {
      setText(onlyCedis(value));
      setReply(null);
    },
    onSubmit: submit,
    onReset: reset,
    reply,
    checking,
    soldOut,
    opensLabel,
    productName: product.name,
  };

  return (
    <div className="grid gap-8 pb-52 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14 lg:pb-0">
      {/* The stage: the chosen scent, large. Stays in view on desktop. */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        {/* Not a link: the product page sells at the regular price only. */}
        <div className="bg-secondary relative aspect-[4/3] overflow-hidden rounded-3xl lg:aspect-square">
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
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">
              {product.categoryName} · {variant.label}
            </p>
            <p className="font-heading mt-1 truncate text-2xl font-bold">{product.name}</p>
          </div>
          <p className="text-muted-foreground shrink-0 text-sm tabular-nums">
            Regular price {formatPesewas(regularPrice)}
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
                    {plural(g.items.length, choiceWord(g))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby={`${id}-step2`}>
          <Step
            id={`${id}-step2`}
            number={2}
            title={choiceWord(group) === "scent" ? "Pick a scent" : "Pick an item"}
          />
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
                placeholder={`Search ${plural(group.items.length, choiceWord(group))}…`}
                aria-label={`Search ${choiceWord(group)}s`}
                className="border-border bg-card focus-visible:border-foreground h-11 w-full rounded-full border pr-4 pl-10 text-sm outline-none"
              />
            </div>
          )}
          {visible.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No {choiceWord(group)}s match “{query.trim()}”.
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
                        {itemSoldOut ? "Sold out" : formatPesewas(item.variant.pricePesewas)}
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
            <div className="mt-4 flex items-baseline justify-between gap-3 text-sm">
              <span className="text-muted-foreground min-w-0 truncate">
                {product.name} · {variant.label}
              </span>
              <span className="shrink-0 tabular-nums">
                Regular price{" "}
                <strong className="font-semibold">{formatPesewas(regularPrice)}</strong>
              </span>
            </div>
            <OfferForm {...offerProps} className="mt-4" />
          </div>
        </section>
      </div>

      {/* ③ on phones: a floating offer bar above the tab bar, so an offer can be
          made while browsing types and scents. */}
      <section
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
            <p className="text-muted-foreground text-[11px] tabular-nums">
              Regular price {formatPesewas(regularPrice)}
            </p>
          </div>
        </div>
        <OfferForm {...offerProps} className="mt-2" />
      </section>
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

/**
 * The typed offer and its answer. Rendered twice, in the desktop card and the
 * phone bar (only one is ever visible), from the same state.
 */
function OfferForm({
  text,
  onType,
  onSubmit,
  onReset,
  reply,
  checking,
  soldOut,
  opensLabel,
  productName,
  className,
}: {
  text: string;
  onType: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
  reply: Reply | null;
  checking: boolean;
  soldOut: boolean;
  opensLabel?: string;
  productName: string;
  className?: string;
}) {
  const id = useId();
  const accepted = reply?.tone === "accepted";

  return (
    <form onSubmit={onSubmit} noValidate className={className}>
      {!accepted && (
        <>
          <label htmlFor={`${id}-offer`} className="text-sm font-semibold">
            How much would you like to pay?
            <span className="sr-only"> Your offer for {productName}, in Ghana cedis</span>
          </label>
          <div className="mt-2 flex items-center gap-3">
            <span className="text-lg font-bold" aria-hidden="true">
              GH₵
            </span>
            <input
              id={`${id}-offer`}
              value={text}
              onChange={(e) => onType(e.target.value)}
              placeholder="Enter your offer"
              inputMode="decimal"
              autoComplete="off"
              disabled={soldOut || opensLabel !== undefined}
              readOnly={checking}
              aria-invalid={reply?.tone === "error"}
              aria-describedby={`${id}-reply`}
              className="border-border bg-card focus-visible:border-foreground aria-invalid:border-destructive h-12 w-full min-w-0 rounded-full border px-5 text-lg font-semibold tabular-nums outline-none placeholder:font-normal"
            />
          </div>
        </>
      )}

      {/* Always mounted, so screen readers announce each new answer. */}
      <div id={`${id}-reply`} role="status">
        {reply && (
          <p
            className={cn(
              "mt-3 text-center text-sm font-medium",
              accepted ? "text-success" : "text-destructive",
            )}
          >
            {reply.message}
          </p>
        )}
        {reply?.tone === "accepted" && (
          <p className="text-muted-foreground mt-1 text-center text-xs tabular-nums">
            {productName} is in your cart at {formatPesewas(reply.amount)}
          </p>
        )}
      </div>

      {accepted ? (
        <>
          <Button asChild variant="cta" size="pill" className="mt-3 h-12 w-full">
            <Link href="/checkout">Proceed to checkout</Link>
          </Button>
          <button
            type="button"
            onClick={onReset}
            className="mt-3 block w-full text-center text-sm font-semibold underline underline-offset-4"
          >
            Make another offer
          </button>
        </>
      ) : (
        <Button
          type="submit"
          variant="cta"
          size="pill"
          disabled={soldOut || checking || opensLabel !== undefined}
          className="mt-3 h-12 w-full gap-2"
        >
          {checking && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {opensLabel ?? (soldOut ? "Sold out" : checking ? "Checking" : "Submit offer")}
        </Button>
      )}
    </form>
  );
}
