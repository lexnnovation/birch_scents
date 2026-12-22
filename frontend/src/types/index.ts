/**
 * Birchscents API contract types — the single source of truth shared by mock
 * data (Phases 2–5) and the live Laravel API (Phase 10+). Both must satisfy
 * these shapes so the data layer can swap from mocks to HTTP with no changes
 * to pages or components.
 *
 * Conventions (CLAUDE.md §4, §5, §8):
 *  - All money is integer minor units (pesewas): `*Pesewas: number`. Never floats.
 *  - JSON keys are camelCase. Timestamps are ISO 8601 UTC strings.
 */

/* ------------------------------- Catalog ------------------------------- */

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  sortOrder: number;
}

export type VariantLabel = "30ml" | "100ml" | "150ml" | "500ml" | "Standard";

export interface ProductVariant {
  id: string;
  label: VariantLabel;
  sku: string;
  /** Selling price in pesewas (integer). */
  pricePesewas: number;
  /** Optional "was" price in pesewas for discount display; null when not on sale. */
  compareAtPesewas: number | null;
  /**
   * On the Name Your Price promo. Offers are taken only on the promotions
   * page; the shop always sells at `pricePesewas`.
   */
  isNameYourPrice: boolean;
  /**
   * The promo's confidential minimum in pesewas, null when not on it. Sent to
   * the back office only: public responses never include it.
   */
  minOfferPesewas?: number | null;
  stock: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  scentNotes: string;
  imageUrl: string | null;
  gallery: string[];
  isFeatured: boolean;
  isActive: boolean;
  variants: ProductVariant[];
}

/**
 * When a time-limited promotion runs. ISO 8601 UTC; the end is inclusive. It is
 * open only while `isOn`; `startsAt` is the advertised date.
 */
export interface PromotionWindow {
  isOn: boolean;
  startsAt: string;
  endsAt: string;
}

/** The server's answer to a Name Your Price offer. */
export interface OfferAnswer {
  result: "accepted" | "low";
  message: string;
}

/* -------------------------------- Cart --------------------------------- */

/** A line stored client-side in the cart (Zustand + localStorage). */
export interface CartItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  categorySlug: string;
  variantLabel: string;
  imageUrl: string | null;
  /** For a Name Your Price line, the customer's chosen price; otherwise the shop price. */
  unitPricePesewas: number;
  quantity: number;
  /**
   * True for a Name Your Price line. Such a line sits apart from a shop-price
   * line for the same variant (see `cartLineKey`). Optional so carts saved
   * before this field existed still load.
   */
  isNameYourPrice?: boolean;
  /** A combo's chosen scents: one variant id per piece (see `lib/combos.ts`). */
  choices?: string[];
}

/* -------------------------------- Orders ------------------------------- */

export type OrderStatus = "pending" | "paid" | "processing" | "delivered" | "cancelled";

export interface OrderItem {
  id: string;
  productName: string;
  variantLabel: string;
  unitPricePesewas: number;
  quantity: number;
  lineTotalPesewas: number;
  isNameYourPrice: boolean;
  imageUrl: string | null;
}

/** How an order reaches the customer. Pickup and own_ride are free. */
export type DeliveryMethod = "pickup" | "delivery" | "own_ride";

/** An area our rider delivers to (GET /delivery-options). */
export interface DeliveryZone {
  id: string;
  label: string;
  feePesewas: number;
}

/** What checkout sends. The server prices delivery from `method` and `zone`. */
export interface DeliveryDetails {
  name: string;
  phone: string;
  method: DeliveryMethod;
  /** A DeliveryZone id; delivery only. */
  zone: string | null;
  /** Delivery only. */
  address: string | null;
  city: string | null;
  note?: string | null;
}

/** An order's delivery as stored. */
export interface OrderDelivery {
  name: string;
  phone: string;
  method: DeliveryMethod;
  /** The area's name, for delivery; null for older orders and the free options. */
  zone: string | null;
  address: string | null;
  city: string | null;
  note?: string | null;
}

/**
 * The signed-in user's own saved profile (GET/PATCH /me) — the source
 * checkout pre-fills from. Distinct from `DeliveryDetails`: this has `email`
 * and no `note` (a delivery note is per-order, not part of the account).
 */
export interface UserProfile {
  name: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotalPesewas: number;
  deliveryFeePesewas: number;
  totalPesewas: number;
  customerEmail?: string | null;
  delivery: OrderDelivery;
  items: OrderItem[];
  createdAt: string;
}

/* --------------------------- API envelopes ----------------------------- */

/** List responses: `{ data, meta }` (Laravel paginator via API Resources). */
export interface Paginated<T> {
  data: T[];
  meta: {
    currentPage: number;
    perPage: number;
    total: number;
    lastPage: number;
  };
}

/** Normalized error shape thrown by the data layer. */
export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
  status: number;
}
