import Link from "next/link";
import { PaymentMethods } from "@/components/checkout/PaymentMethods";
import { WHATSAPP_URL } from "@/lib/whatsapp";

const shopLinks = [
  { label: "Reed Diffusers", href: "/shop/reed-diffusers" },
  { label: "Room Sprays", href: "/shop/room-sprays" },
  { label: "Fragrance Oils", href: "/shop/fragrance-oils" },
  { label: "Humidifiers", href: "/shop/humidifiers" },
];

const helpLinks = [
  { label: "Shop All", href: "/shop" },
  { label: "Promotions", href: "/promotions" },
  { label: "For Wholesalers", href: "/#for-wholesalers" },
];

export function Footer() {
  return (
    <footer className="site-footer bg-background text-foreground border-border mt-24 border-t">
      <div className="mx-auto grid max-w-310 gap-10 px-4 py-14 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <p className="font-heading text-2xl font-extrabold tracking-[0.04em] uppercase">
            Birchscents
          </p>
          <p className="text-muted-foreground mt-3 max-w-sm text-sm leading-relaxed">
            Ghana&rsquo;s leading premium home fragrance brand. Shop FDA-approved, long-lasting reed
            diffusers, room and fabric sprays and fragrance oils, delivered across Ghana.
          </p>
          <PaymentMethods className="mt-6" />
        </div>

        <div>
          <p className="eyebrow mb-4">Shop</p>
          <ul className="space-y-2.5 text-sm">
            {shopLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted-foreground hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-4">Explore</p>
          <ul className="space-y-2.5 text-sm">
            {helpLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted-foreground hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
            {WHATSAPP_URL && (
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground"
                >
                  WhatsApp us<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-border border-t">
        <div className="text-muted-foreground mx-auto flex max-w-310 flex-col gap-2 px-4 py-6 text-xs md:flex-row md:items-center md:justify-between md:px-8">
          <span>© {new Date().getFullYear()} Birchscents · Accra, Ghana</span>
          <span>
            Powered by{" "}
            <a
              href="https://x.com/lexnnovation"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground font-semibold underline-offset-4 hover:underline"
            >
              Lexnnovation Studios
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
          <span className="eyebrow">FDA Approved · Nationwide Delivery</span>
        </div>
      </div>
    </footer>
  );
}
