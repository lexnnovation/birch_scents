import Link from "next/link";
import { Home, LayoutGrid, Sparkles, ShoppingBag } from "lucide-react";
import { WHATSAPP_URL } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import { WhatsAppIcon } from "./WhatsApp";

const tabs = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shop", href: "/shop", icon: LayoutGrid },
  { label: "Signature", href: "/products/snow-melon", icon: Sparkles },
  { label: "Cart", href: "/cart", icon: ShoppingBag },
];

const tabClass = "text-muted-foreground flex flex-col items-center gap-1 text-[10px] tracking-wide";

/** App-style sticky bottom nav (mobile only) — Bella Vita pattern. */
export function MobileTabBar() {
  return (
    <nav
      className={cn(
        "border-border bg-background/95 fixed inset-x-3 bottom-3 z-40 grid rounded-2xl border py-2 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.35)] backdrop-blur md:hidden",
        WHATSAPP_URL ? "grid-cols-5" : "grid-cols-4",
      )}
    >
      {tabs.map(({ label, href, icon: Icon }) => (
        <Link key={href} href={href} className={tabClass}>
          <Icon className="size-[18px]" />
          {label}
        </Link>
      ))}
      {WHATSAPP_URL && (
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={tabClass}>
          <WhatsAppIcon className="text-whatsapp size-[18px]" />
          WhatsApp
        </a>
      )}
    </nav>
  );
}
