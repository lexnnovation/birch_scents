/**
 * Money handling — the ONLY place pesewas become a display string.
 *
 * All monetary values move through the app as integer minor units (pesewas),
 * 100 pesewas = GH₵1 (CLAUDE.md §8). We never store or compute money as floats;
 * the single division below exists purely to format for display.
 *
 *   formatPesewas(24500) === "GH₵ 245.00"
 *   formatPesewas(0)     === "GH₵ 0.00"
 */

const CEDIS = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format integer pesewas as a Ghana Cedi string, e.g. `GH₵ 245.00`. */
export function formatPesewas(pesewas: number): string {
  if (!Number.isFinite(pesewas)) {
    throw new Error(`formatPesewas expected a finite number, got ${pesewas}`);
  }
  // Non-breaking space between symbol and amount keeps the price from wrapping.
  return `GH₵ ${CEDIS.format(pesewas / 100)}`;
}

/**
 * Parse a shopper-typed cedi amount ("180", "180.5", "GH₵ 1,180.50") into
 * integer pesewas, using string arithmetic only — never a float. Returns null
 * for anything that isn't a plain amount with at most two decimals.
 */
export function parseCedisToPesewas(input: string): number | null {
  const cleaned = input.replace(/GH₵|,|\s/g, "");
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, cedis, fraction = ""] = match;
  return parseInt(cedis, 10) * 100 + parseInt(fraction.padEnd(2, "0"), 10);
}

/**
 * Integer pesewas as a plain cedi amount for an input box: 25000 -> "250",
 * 25050 -> "250.50". Integer arithmetic only; the reverse is
 * `parseCedisToPesewas`. Not for display — use `formatPesewas` for that.
 */
export function pesewasToCedisInput(pesewas: number): string {
  const cedis = Math.trunc(pesewas / 100);
  const rest = pesewas % 100;
  return rest === 0 ? String(cedis) : `${cedis}.${String(rest).padStart(2, "0")}`;
}

/** Compute a whole-number discount percentage from compare-at and current price. */
export function discountPercent(
  pricePesewas: number,
  compareAtPesewas: number | null,
): number | null {
  if (compareAtPesewas === null || compareAtPesewas <= pricePesewas) {
    return null;
  }
  return Math.round(((compareAtPesewas - pricePesewas) / compareAtPesewas) * 100);
}
