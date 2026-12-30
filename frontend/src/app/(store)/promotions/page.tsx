import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getActivePromotions, promotionHighlight } from "@/lib/promotions";
import { getCategoryImage } from "@/lib/placeholder";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/Reveal";
import { BANNER_IMAGE_CLASS, BannerPicture } from "@/components/promotions/BannerPicture";

export const metadata: Metadata = {
  title: "Promotions",
  description: "Seasonal sets and limited offers on Birchscents home fragrance.",
  alternates: { canonical: "/promotions" },
};

// Promotions appear and disappear with admin edits — never bake a snapshot.
export const dynamic = "force-dynamic";

export default async function PromotionsPage() {
  const active = await getActivePromotions();

  return (
    <section className="mx-auto max-w-310 px-4 py-16 md:px-8 md:py-20">
      <div className="mb-10 text-center md:mb-14">
        <p className="eyebrow">Promotions</p>
        <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">Offers of the season</h1>
        <p className="text-muted-foreground mx-auto mt-3 max-w-xl leading-relaxed">
          Our current offers.
        </p>
      </div>

      {active.length === 0 ? (
        <div className="border-border mx-auto max-w-lg rounded-2xl border p-10 text-center">
          <p className="text-muted-foreground">
            There are no offers running right now. Our full collection is always waiting.
          </p>
          <Link href="/shop" className="mt-4 inline-block text-sm font-semibold underline">
            Shop all fragrances
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 md:gap-8">
          {active.map(({ promotion: p, products, isEnded, eyebrow, cta }, i) => {
            const cover = products[0];
            const fallback = cover.imageUrl ?? getCategoryImage(cover.categorySlug);
            const highlight = promotionHighlight(products);
            return (
              <Reveal key={p.slug} trigger={i === 0 ? "mount" : "scroll"}>
                <Link
                  href={p.href}
                  className="group focus-visible:ring-ring relative block overflow-hidden rounded-3xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <div className="relative aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/9]">
                    <div
                      className={cn("absolute inset-0", isEnded && "scale-105 blur-sm grayscale")}
                    >
                      {p.image ? (
                        <BannerPicture image={p.image} priority={i === 0} />
                      ) : (
                        <Image
                          src={fallback}
                          alt=""
                          fill
                          priority={i === 0}
                          sizes="(min-width: 1240px) 1180px, 100vw"
                          className={BANNER_IMAGE_CLASS}
                        />
                      )}
                    </div>
                    {/* Bottom fade on mobile, left fade from sm up: keeps the
                        white copy at 4.5:1 over any photo. */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/5 sm:bg-gradient-to-r sm:from-black/80 sm:via-black/45 sm:to-transparent" />
                  </div>

                  <div className="absolute inset-0 flex flex-col justify-end p-6 sm:max-w-xl sm:justify-center sm:p-10 lg:p-14">
                    <span className="w-fit rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-white uppercase backdrop-blur-md">
                      {eyebrow}
                    </span>
                    <h2 className="font-heading mt-4 text-3xl leading-tight font-extrabold text-white md:text-5xl">
                      {p.title}
                    </h2>
                    {highlight && (
                      <p className="text-brand mt-2 text-lg font-bold tabular-nums md:text-xl">
                        {highlight}
                      </p>
                    )}
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85 md:text-base">
                      {p.description}
                    </p>
                    <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition-colors group-hover:bg-white/90">
                      {cta}
                      <ArrowRight
                        className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}
