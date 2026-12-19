import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CartItem } from "@/types";

/**
 * Client-side cart (CLAUDE.md §1). Lines are keyed by `cartLineKey`; money stays in
 * integer pesewas. Only `items` is persisted to localStorage — drawer state is
 * ephemeral. The server re-prices everything at checkout, so this is never
 * trusted as the source of truth for totals.
 */
interface CartState {
  items: CartItem[];
  isOpen: boolean;
  /**
   * Order number awaiting payment confirmation, set right before the
   * Paystack redirect. `/checkout/callback` clears the cart the moment it
   * confirms — but if the webhook lands after that page's polling window
   * (or after the shopper has already navigated away), this survives
   * across reloads so the next storefront page load can catch up and
   * clear the cart instead of leaving already-purchased items stuck in it.
   */
  pendingOrderNumber: string | null;
  /** The secret key that lets a guest read that order back. */
  pendingOrderKey: string | null;
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  /** Takes a `cartLineKey`. */
  updateQty: (lineKey: string, quantity: number) => void;
  /** Takes a `cartLineKey`. */
  remove: (lineKey: string) => void;
  clear: () => void;
  setPendingOrder: (orderNumber: string, orderKey: string) => void;
  openCart: () => void;
  closeCart: () => void;
  setOpen: (open: boolean) => void;
}

/**
 * One cart line per variant at the shop price, plus at most one Name Your
 * Price line for the same variant, so the two prices never merge. A combo gets
 * one line per set of chosen scents.
 */
export const cartLineKey = (item: Pick<CartItem, "variantId" | "isNameYourPrice" | "choices">) => {
  if (item.choices) return `${item.variantId}:${item.choices.join("-")}`;
  return item.isNameYourPrice ? `${item.variantId}:nyp` : item.variantId;
};

/**
 * Most of one item per order at a Name Your Price price. Checkout enforces it;
 * must match `max_quantity` in backend/config/promotions.php.
 */
export const MAX_NAME_YOUR_PRICE_QUANTITY = 5;

const allowedQuantity = (item: Pick<CartItem, "isNameYourPrice">, quantity: number) =>
  item.isNameYourPrice ? Math.min(quantity, MAX_NAME_YOUR_PRICE_QUANTITY) : quantity;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      pendingOrderNumber: null,
      pendingOrderKey: null,
      add: (item, qty = 1) =>
        set((s) => {
          const key = cartLineKey(item);
          const existing = s.items.find((i) => cartLineKey(i) === key);
          // Re-adding a Name Your Price item takes the newest offer.
          const items = existing
            ? s.items.map((i) =>
                cartLineKey(i) === key
                  ? {
                      ...i,
                      unitPricePesewas: item.unitPricePesewas,
                      quantity: allowedQuantity(i, i.quantity + qty),
                    }
                  : i,
              )
            : [...s.items, { ...item, quantity: allowedQuantity(item, qty) }];
          return { items, isOpen: true };
        }),
      updateQty: (lineKey, quantity) =>
        set((s) => ({
          items:
            quantity <= 0
              ? s.items.filter((i) => cartLineKey(i) !== lineKey)
              : s.items.map((i) =>
                  cartLineKey(i) === lineKey ? { ...i, quantity: allowedQuantity(i, quantity) } : i,
                ),
        })),
      remove: (lineKey) =>
        set((s) => ({ items: s.items.filter((i) => cartLineKey(i) !== lineKey) })),
      clear: () => set({ items: [], pendingOrderNumber: null, pendingOrderKey: null }),
      setPendingOrder: (orderNumber, orderKey) =>
        set({ pendingOrderNumber: orderNumber, pendingOrderKey: orderKey }),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      setOpen: (open) => set({ isOpen: open }),
    }),
    {
      name: "birchscents-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        items: s.items,
        pendingOrderNumber: s.pendingOrderNumber,
        pendingOrderKey: s.pendingOrderKey,
      }),
    },
  ),
);

/** Derived helpers — compute from a snapshot of items. */
export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);

export const cartSubtotal = (items: CartItem[]) =>
  items.reduce((n, i) => n + i.unitPricePesewas * i.quantity, 0);
