import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PromotionTeaser } from "@/lib/promotions";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/Reveal";
import { BannerPicture } from "./BannerPicture";

/** The promotions side by side on the homepage. Nothing when none are on. */
export function HomeOffers({ promotions }: { promotions: PromotionTeaser[] }) {
  if (promotions.length === 0) return null;

  return (
    <section className="mx-auto max-w-310 px-4 pt-16 md:px-8">
      <Reveal>
        <div className="mb-8 flex items-baseline justify-between">
          <h2 className="text-2xl font-extrabold md:text-3xl">Offers of the season</h2>
          <Link href="/promotions" className="eyebrow hover:text-foreground transition-colors">
            View all →
          </Link>
        </div>
        <div className={cn("grid gap-4 md:gap-6", promotions.length > 1 && "md:grid-cols-2")}>
          {promotions.map((p) => (
            <Link
              key={p.slug}
              href={p.href}
              className="group focus-visible:ring-ring relative flex min-h-80 flex-col justify-end overflow-hidden rounded-3xl p-6 text-white focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none md:min-h-96 md:p-8"
            >
              <div className={cn("absolute inset-0", p.isEnded && "scale-105 blur-sm grayscale")}>
                <BannerPicture image={p.image} sizes="(min-width: 768px) 590px, 100vw" />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/65 to-black/5" />
              <div className="relative">
                <p className="text-brand text-xs font-semibold tracking-[0.14em] uppercase">
                  {p.eyebrow}
                </p>
                <h3 className="font-heading mt-2 text-2xl leading-tight font-extrabold md:text-3xl">
                  {p.title}
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">
                  {p.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition-colors group-hover:bg-white/90">
                  {p.cta}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
