"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ApiError, Category, Product, VariantLabel } from "@/types";
import {
  createProduct as apiCreateProduct,
  createVariant as apiCreateVariant,
  deleteVariant as apiDeleteVariant,
  updateProduct as apiUpdateProduct,
  updateVariant as apiUpdateVariant,
} from "@/lib/api/admin";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPesewas, parseCedisToPesewas, pesewasToCedisInput } from "@/lib/money";

const VARIANT_LABELS: VariantLabel[] = ["30ml", "100ml", "150ml", "500ml", "Standard"];

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Live note under the "was" box: what the shop will show, or what's wrong. */
function wasHint(compareAt: string, priceInput: string): string {
  if (compareAt === "") return "Not on sale.";
  const was = parseCedisToPesewas(compareAt);
  const price = parseCedisToPesewas(priceInput);
  if (was === null || price === null) return "";
  return was > price
    ? `Shows ${formatPesewas(was)} crossed out next to ${formatPesewas(price)}.`
    : "Must be higher than the price.";
}

/** Digits and at most one decimal point, for cedi amounts. */
function onlyCedis(s: string) {
  const [whole, ...rest] = s.replace(/[^0-9.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

function onlyDigits(s: string) {
  return s.replace(/[^0-9]/g, "");
}

interface VariantDraft {
  id: string;
  label: VariantLabel;
  sku: string;
  /** Cedis as typed, e.g. "250" or "250.50"; converted to pesewas on save */
  price: string;
  /** integer, as a digit string */
  stock: string;
  /** "Was" price in cedis as typed; "" = not on sale */
  compareAt: string;
  /** Name Your Price minimum in cedis as typed; "" = not on the promo */
  minOffer: string;
}

function seedVariants(product: Product | null): VariantDraft[] {
  if (product && product.variants.length) {
    return product.variants.map((v) => ({
      id: v.id,
      label: v.label,
      sku: v.sku,
      price: pesewasToCedisInput(v.pricePesewas),
      stock: String(v.stock),
      compareAt: v.compareAtPesewas === null ? "" : pesewasToCedisInput(v.compareAtPesewas),
      minOffer: v.minOfferPesewas == null ? "" : pesewasToCedisInput(v.minOfferPesewas),
    }));
  }
  return [
    {
      id: `var_new_${Date.now()}`,
      label: "100ml",
      sku: "",
      price: "",
      stock: "",
      compareAt: "",
      minOffer: "",
    },
  ];
}

export function ProductFormDialog({
  product,
  categories,
  onSaved,
  onClose,
}: {
  /** null → create a new product */
  product: Product | null;
  categories: Category[];
  onSaved: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [categorySlug, setCategorySlug] = useState(
    product?.categorySlug ?? categories[0]?.slug ?? "",
  );
  const [tagline, setTagline] = useState(product?.tagline ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [scentNotes, setScentNotes] = useState(product?.scentNotes ?? "");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [variants, setVariants] = useState<VariantDraft[]>(() => seedVariants(product));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateVariantDraft(id: string, patch: Partial<VariantDraft>) {
    setVariants((vs) => vs.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }
  function addVariant() {
    setVariants((vs) => [
      ...vs,
      {
        id: `var_new_${Date.now()}`,
        label: "Standard",
        sku: "",
        price: "",
        stock: "",
        compareAt: "",
        minOffer: "",
      },
    ]);
  }
  function removeVariant(id: string) {
    setVariants((vs) => (vs.length > 1 ? vs.filter((v) => v.id !== id) : vs));
  }

  function isNewVariant(id: string) {
    return id.startsWith("var_new_");
  }

  async function save() {
    if (!name.trim()) return setError("Enter a product name.");
    if (!categorySlug) return setError("Choose a category.");
    for (const v of variants) {
      if (!v.sku.trim()) return setError("Every variant needs an SKU.");
      const price = parseCedisToPesewas(v.price);
      if (price === null || price <= 0)
        return setError("Every variant needs a price in cedis above zero, e.g. 250 or 250.50.");
      if (v.compareAt !== "") {
        const was = parseCedisToPesewas(v.compareAt);
        if (was === null) return setError("Enter the “was” price in cedis, e.g. 285.");
        if (was <= price)
          return setError(
            "The “was” price must be higher than the price. Leave it empty if the item isn’t on sale.",
          );
      }
      if (v.stock === "") return setError("Every variant needs a stock count.");
      if (v.minOffer !== "") {
        const min = parseCedisToPesewas(v.minOffer);
        if (min === null || min <= 0)
          return setError("Enter the Name Your Price minimum in cedis, e.g. 150.");
        if (min > price)
          return setError("A Name Your Price minimum can't be more than the normal price.");
      }
    }

    setError(null);
    setSaving(true);
    try {
      const productInput = {
        categorySlug,
        name: name.trim(),
        slug: product?.slug ?? slugify(name),
        tagline: tagline.trim(),
        description: description.trim(),
        scentNotes: scentNotes.trim(),
        isFeatured,
        isActive,
      };

      const savedProduct = product
        ? await apiUpdateProduct(product.slug, productInput)
        : await apiCreateProduct(productInput);

      const originalVariants = product?.variants ?? [];
      const draftIds = new Set(variants.filter((v) => !isNewVariant(v.id)).map((v) => v.id));

      await Promise.all([
        ...variants.map((v) => {
          const input = {
            label: v.label,
            sku: v.sku.trim(),
            // Validated above, so every non-empty value parses.
            pricePesewas: parseCedisToPesewas(v.price)!,
            compareAtPesewas: v.compareAt === "" ? null : parseCedisToPesewas(v.compareAt),
            minOfferPesewas: v.minOffer === "" ? null : parseCedisToPesewas(v.minOffer),
            stock: parseInt(v.stock, 10),
          };
          return isNewVariant(v.id)
            ? apiCreateVariant(savedProduct.slug, input)
            : apiUpdateVariant(v.id, input);
        }),
        ...originalVariants.filter((v) => !draftIds.has(v.id)).map((v) => apiDeleteVariant(v.id)),
      ]);

      toast.success(product ? "Product updated" : "Product created");
      onSaved();
    } catch (err) {
      const apiError = err as ApiError;
      const firstFieldError = apiError.errors ? Object.values(apiError.errors)[0]?.[0] : undefined;
      setError(firstFieldError ?? apiError.message ?? "Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Edit product" : "New product"}</DialogTitle>
          <DialogDescription>Enter prices in Ghana cedis, e.g. 250 or 250.50.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="p-name">Name</Label>
              <Input
                id="p-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-10"
              />
            </div>
            <div>
              <Label htmlFor="p-category">Category</Label>
              <Select value={categorySlug} onValueChange={setCategorySlug}>
                <SelectTrigger id="p-category" className="mt-1.5 h-10 w-full">
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.slug} value={c.slug}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="p-tagline">Tagline</Label>
            <Input
              id="p-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1.5 h-10"
            />
          </div>

          <div>
            <Label htmlFor="p-description">Description</Label>
            <textarea
              id="p-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="border-input focus-visible:border-ring focus-visible:ring-ring/50 mt-1.5 w-full resize-y rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
            />
          </div>

          <div>
            <Label htmlFor="p-notes">Scent notes</Label>
            <Input
              id="p-notes"
              value={scentNotes}
              onChange={(e) => setScentNotes(e.target.value)}
              className="mt-1.5 h-10"
            />
          </div>

          <div className="flex gap-6">
            <Toggle label="Active" checked={isActive} onChange={setIsActive} />
            <Toggle label="Featured" checked={isFeatured} onChange={setIsFeatured} />
          </div>

          {/* Variants */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Variants</Label>
              <Button type="button" variant="ghost" size="sm" onClick={addVariant}>
                <Plus className="size-3.5" /> Add variant
              </Button>
            </div>
            <div className="space-y-3">
              {variants.map((v) => {
                const pricePesewas = parseCedisToPesewas(v.price);
                const preview = pricePesewas !== null ? formatPesewas(pricePesewas) : "—";
                const minPesewas = parseCedisToPesewas(v.minOffer);
                return (
                  <div
                    key={v.id}
                    className="border-border grid grid-cols-2 gap-2 rounded-xl border p-3 sm:grid-cols-[110px_1fr_110px_90px_auto]"
                  >
                    <Select
                      value={v.label}
                      onValueChange={(label) =>
                        updateVariantDraft(v.id, { label: label as VariantLabel })
                      }
                    >
                      <SelectTrigger className="h-9 w-full" aria-label="Variant size">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {VARIANT_LABELS.map((l) => (
                          <SelectItem key={l} value={l}>
                            {l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      value={v.sku}
                      onChange={(e) => updateVariantDraft(v.id, { sku: e.target.value })}
                      placeholder="SKU"
                      aria-label="SKU"
                      className="h-9"
                    />
                    <div>
                      <Input
                        value={v.price}
                        onChange={(e) =>
                          updateVariantDraft(v.id, { price: onlyCedis(e.target.value) })
                        }
                        placeholder="Price (GH₵)"
                        aria-label="Price in Ghana cedis"
                        inputMode="decimal"
                        className="h-9"
                      />
                      <p className="text-muted-foreground mt-1 text-[11px] tabular-nums">
                        {preview}
                      </p>
                    </div>
                    <Input
                      value={v.stock}
                      onChange={(e) =>
                        updateVariantDraft(v.id, { stock: onlyDigits(e.target.value) })
                      }
                      placeholder="Stock"
                      inputMode="numeric"
                      aria-label="Stock"
                      className="h-9"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove variant"
                      disabled={variants.length === 1}
                      onClick={() => removeVariant(v.id)}
                      className="justify-self-end"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                    <div className="col-span-2 grid gap-3 sm:col-span-5 sm:grid-cols-2">
                      <div>
                        <Label htmlFor={`was-${v.id}`} className="text-xs font-normal">
                          “Was” price (GH₵), optional, shows crossed out
                        </Label>
                        <Input
                          id={`was-${v.id}`}
                          value={v.compareAt}
                          onChange={(e) =>
                            updateVariantDraft(v.id, { compareAt: onlyCedis(e.target.value) })
                          }
                          placeholder="e.g. 285"
                          inputMode="decimal"
                          className="mt-1 h-9"
                        />
                        <p className="text-muted-foreground mt-1 text-[11px] tabular-nums">
                          {wasHint(v.compareAt, v.price)}
                        </p>
                      </div>
                      <div>
                        <Label htmlFor={`min-offer-${v.id}`} className="text-xs font-normal">
                          Name Your Price minimum (GH₵), optional, hidden from customers
                        </Label>
                        <Input
                          id={`min-offer-${v.id}`}
                          value={v.minOffer}
                          onChange={(e) =>
                            updateVariantDraft(v.id, { minOffer: onlyCedis(e.target.value) })
                          }
                          placeholder="e.g. 150"
                          inputMode="decimal"
                          className="mt-1 h-9"
                        />
                        <p className="text-muted-foreground mt-1 text-[11px] tabular-nums">
                          {minPesewas !== null
                            ? `On Name Your Price: ${formatPesewas(minPesewas)} – ${preview}. Shop price unchanged.`
                            : "Not on Name Your Price."}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" variant="brand" onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : product ? "Save changes" : "Create product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-brand size-4"
      />
      {label}
    </label>
  );
}
