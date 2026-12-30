"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PromotionTeaser } from "@/lib/promotions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STORAGE_KEY = "birchscents-offers-seen";
const DELAY_MS = 2500;
const REPEAT_MS = 24 * 60 * 60 * 1000;

/** True when these same offers were shown on this device in the last day. */
function seenRecently(offers: string): boolean {
  try {
    const seen = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return seen?.offers === offers && Date.now() - seen.at < REPEAT_MS;
  } catch {
    return false;
  }
}

/**
 * Introduces the running promotions shortly after the homepage opens: once a
 * day per device, or sooner when the promotions change.
 */
export function OffersPopup({ promotions }: { promotions: PromotionTeaser[] }) {
  const [open, setOpen] = useState(false);
  // Ended promotions stay on the pages but are not worth interrupting for.
  const running = promotions.filter((p) => !p.isEnded);
  const offers = running.map((p) => p.slug).join("|");

  useEffect(() => {
    if (!offers || seenRecently(offers)) return;
    const timer = setTimeout(() => {
      // Never on top of the cart, menu or search.
      if (document.querySelector('[role="dialog"]')) return;
      setOpen(true);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ offers, at: Date.now() }));
      } catch {
        // Private browsing can refuse storage; the popup then shows again.
      }
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [offers]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-2xl leading-tight font-extrabold">
            Offers of the season
          </DialogTitle>
          <DialogDescription>Tap an offer to see more.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-3">
          {running.map((p) => (
            <li key={p.slug}>
              <Link
                href={p.href}
                onClick={() => setOpen(false)}
                className="group border-border hover:bg-muted focus-visible:ring-ring flex items-center gap-4 rounded-2xl border p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Image
                  src={p.image.mobile}
                  alt=""
                  width={96}
                  height={112}
                  className="h-28 w-24 shrink-0 rounded-xl object-cover"
                />
                <span className="min-w-0">
                  <span className="text-muted-foreground block text-[11px] font-semibold tracking-[0.1em] uppercase">
                    {p.eyebrow}
                  </span>
                  <span className="font-heading mt-1 block text-lg leading-tight font-extrabold">
                    {p.title}
                  </span>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">
                    {p.cta}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <DialogClose asChild>
          <Button variant="outline" size="pill" className="w-full">
            Keep browsing
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
