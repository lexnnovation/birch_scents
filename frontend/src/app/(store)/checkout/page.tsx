"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useCart, cartSubtotal, cartLineKey } from "@/stores/cart";
import { useUser } from "@/lib/supabase/use-user";
import { useHydrated } from "@/lib/use-hydrated";
import { checkout, DELIVERY_FEE_PESEWAS } from "@/lib/api/checkout";
import { getProfile } from "@/lib/api/account";
import { getOrderByNumber } from "@/lib/api/orders";
import type { ApiError, CartItem, UserProfile } from "@/types";
import { PaymentMethods } from "@/components/checkout/PaymentMethods";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPesewas } from "@/lib/money";

type Form = {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  note: string;
};

export default function CheckoutPage() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const { user, loading: authLoading } = useUser();
  const isSignedIn = !!user;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // No account is needed to buy. For someone who is signed in, the form is
  // pre-filled from their saved profile. Fails soft on error — pre-fill is a
  // convenience, not a requirement to check out.
  useEffect(() => {
    if (!isSignedIn) return;
    getProfile()
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setProfileLoading(false));
  }, [isSignedIn]);

  if (!hydrated || authLoading || (isSignedIn && profileLoading)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-muted-foreground text-sm">Loading checkout…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold">Your cart is empty</h1>
        <p className="text-muted-foreground mt-3">Add a fragrance before checking out.</p>
        <div className="mt-6">
          <Button asChild variant="brand" size="pill">
            <Link href="/shop">Shop fragrances</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Only mounts once hydrated (so the persisted store has already rehydrated)
  // and any profile fetch has settled — its initial form state can safely
  // read `profile` synchronously with no separate prefill effect needed.
  return <CheckoutForm items={items} profile={profile} />;
}

function CheckoutForm({ items, profile }: { items: CartItem[]; profile: UserProfile | null }) {
  const router = useRouter();
  const setPendingOrder = useCart((s) => s.setPendingOrder);
  const pendingOrderNumber = useCart((s) => s.pendingOrderNumber);
  const pendingOrderKey = useCart((s) => s.pendingOrderKey);
  /** An earlier order from this device that may already have been paid. */
  const [earlierOrder, setEarlierOrder] = useState<string | null>(null);
  /** Set when the shopper says the earlier order was not paid. */
  const payAnyway = useRef(false);

  const [form, setForm] = useState<Form>(() => ({
    name: profile?.name ?? "",
    phone: profile?.phone ?? "",
    email: profile?.email ?? "",
    address: profile?.address ?? "",
    city: profile?.city ?? "",
    note: "",
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState<{ message: string; status?: number } | null>(null);

  const subtotal = cartSubtotal(items);
  const delivery = subtotal === 0 ? 0 : DELIVERY_FEE_PESEWAS;
  const total = subtotal + delivery;

  function set(key: keyof Form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  }

  function validate() {
    const e: Partial<Record<keyof Form, string>> = {};
    if (!form.name.trim()) e.name = "Enter your name";
    if (!/^[0-9+\s-]{7,}$/.test(form.phone.trim())) e.phone = "Enter a valid phone number";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      e.email = "Enter a valid email address";
    if (!form.address.trim()) e.address = "Enter your delivery address";
    if (!form.city.trim()) e.city = "Enter your city";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function placeOrder(ev: React.FormEvent) {
    ev.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setPlacing(true);

    // Mobile Money can be approved after the payment window is closed, so a
    // shopper who comes back and orders again could pay twice. Check the last
    // order from this device first.
    if (pendingOrderNumber && !payAnyway.current) {
      const earlier = await getOrderByNumber(pendingOrderNumber, pendingOrderKey).catch(() => null);
      if (earlier && earlier.status !== "cancelled") {
        if (earlier.status === "pending") {
          setEarlierOrder(pendingOrderNumber);
          setPlacing(false);
        } else {
          // Already paid: its page confirms it and empties the cart.
          router.push(orderStatusHref(pendingOrderNumber, pendingOrderKey));
        }
        return;
      }
    }
    payAnyway.current = false;

    const deliveryDetails = {
      name: form.name,
      phone: form.phone,
      address: form.address,
      city: form.city,
      note: form.note || null,
    };

    try {
      const result = await checkout(items, form.email.trim(), deliveryDetails);
      // Deliberately not saved back to the Personal Information profile — a
      // one-off destination typed here shouldn't silently become the new
      // default. Only the /account/profile page can change that.
      // Stashing the order number (survives reloads) lets any later
      // storefront page catch up and clear the cart even if the webhook
      // confirms after /checkout/callback has stopped polling.
      setPendingOrder(result.orderNumber, result.orderKey);

      // Resumes the same server-initialized transaction (same amount, same
      // reference) in a popup over this page instead of a full-page
      // redirect — the site stays visibly Birchscents throughout. This
      // never marks anything paid itself; onSuccess only means "go poll,"
      // exactly like landing on /checkout/callback did before (CLAUDE.md §9).
      // Dynamically imported: the package touches `window` at module-eval
      // time, which crashes Next's server-render pass on a static import.
      const { default: Paystack } = await import("@paystack/inline-js");
      const popup = new Paystack();
      popup.resumeTransaction(result.accessCode, {
        onSuccess: () => {
          router.push(
            `/checkout/callback?${new URLSearchParams({ orderNumber: result.orderNumber, key: result.orderKey })}`,
          );
        },
        onCancel: () => {
          setPlacing(false);
        },
        onError: () => {
          // The popup itself failed to load (e.g. an ad/tracker blocker) —
          // fall back to Paystack's hosted page rather than leaving the
          // shopper stuck with no way to pay.
          toast.error("Couldn't open the payment window. Taking you to Paystack instead.");
          window.location.href = result.authorizationUrl;
        },
      });
    } catch (err) {
      const apiError = err as ApiError;

      const message =
        apiError.message || "Something went wrong placing your order. Please try again.";
      setSubmitError({ message, status: apiError.status });
      toast.error(message);
      setPlacing(false);
    }
  }

  return (
    <form onSubmit={placeOrder} className="mx-auto max-w-310 px-4 py-12 md:px-8">
      <h1 className="text-3xl font-extrabold md:text-4xl">Checkout</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="font-heading text-lg font-bold">Delivery details</h2>
          <div className="mt-5 grid gap-5">
            <Field
              id="name"
              label="Full name"
              value={form.name}
              onChange={set("name")}
              error={errors.name}
              autoComplete="name"
            />
            <Field
              id="phone"
              label="Phone number"
              value={form.phone}
              onChange={set("phone")}
              error={errors.phone}
              inputMode="tel"
              autoComplete="tel"
            />
            <Field
              id="email"
              label="Email address"
              value={form.email}
              onChange={set("email")}
              error={errors.email}
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
            />
            <Field
              id="address"
              label="Delivery address"
              value={form.address}
              onChange={set("address")}
              error={errors.address}
              autoComplete="street-address"
            />
            <Field
              id="city"
              label="City"
              value={form.city}
              onChange={set("city")}
              error={errors.city}
              autoComplete="address-level2"
            />
            <Field
              id="note"
              label="Delivery note (optional)"
              value={form.note}
              onChange={set("note")}
            />
          </div>
        </div>

        <aside className="border-border bg-secondary/40 h-fit rounded-2xl border p-6">
          <h2 className="font-heading text-lg font-bold">Order summary</h2>
          <div className="mt-4 space-y-3">
            {items.map((i) => (
              <div key={cartLineKey(i)} className="flex justify-between gap-3 text-sm">
                <span className="text-muted-foreground">
                  {i.quantity} × {i.productName}{" "}
                  <span className="text-xs">
                    ({i.variantLabel}
                    {i.isNameYourPrice && ", your price"})
                  </span>
                </span>
                <span className="tabular-nums">
                  {formatPesewas(i.unitPricePesewas * i.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="border-border mt-4 space-y-2 border-t pt-4 text-sm">
            <Row label="Subtotal" value={formatPesewas(subtotal)} />
            <Row label="Delivery" value={formatPesewas(delivery)} />
            <div className="flex justify-between pt-2 text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums">{formatPesewas(total)}</span>
            </div>
          </div>
          {earlierOrder && (
            <div
              role="alert"
              className="border-brand/40 bg-brand/10 mt-4 rounded-2xl border p-4 text-sm"
            >
              <p>
                You started paying for order {earlierOrder}. If you approved that payment, it may
                still be confirming. Please check your Mobile Money or bank messages before you pay
                again.
              </p>
              <Link
                href={orderStatusHref(earlierOrder, pendingOrderKey)}
                className="mt-2 inline-block font-semibold underline underline-offset-4"
              >
                Check order {earlierOrder}
              </Link>
              <Button
                type="submit"
                variant="outline"
                size="pill"
                className="mt-3 w-full"
                disabled={placing}
                onClick={() => {
                  payAnyway.current = true;
                  setEarlierOrder(null);
                }}
              >
                It was not paid. Pay now
              </Button>
            </div>
          )}
          {submitError && (
            <div className="mt-4">
              <p className="text-destructive text-sm" role="alert">
                {submitError.message}
              </p>
              {submitError.status === 409 && (
                <Link
                  href="/cart"
                  className="text-foreground mt-1 inline-block text-sm underline underline-offset-4"
                >
                  Review your cart
                </Link>
              )}
            </div>
          )}
          <Button
            type="submit"
            variant="brand"
            size="pill"
            className="mt-6 w-full"
            disabled={placing || earlierOrder !== null}
          >
            {placing ? "Opening payment…" : "Place order"}
          </Button>
          <PaymentMethods className="mt-4 items-center" />
        </aside>
      </div>
    </form>
  );
}

/** The page that waits for an order's payment and opens its confirmation. */
function orderStatusHref(orderNumber: string, orderKey: string | null): string {
  return `/checkout/callback?${new URLSearchParams({
    orderNumber,
    ...(orderKey ? { key: orderKey } : {}),
  })}`;
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
} & React.ComponentProps<typeof Input>) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={onChange}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className="mt-1.5"
        {...rest}
      />
      {error && (
        <p id={`${id}-error`} className="text-destructive mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
