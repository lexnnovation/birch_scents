import { getActivePromotions } from "@/lib/promotions";
import { AnnouncementRotator, type Announcement } from "./AnnouncementRotator";
import { AnnouncementTicker } from "./AnnouncementTicker";

const FALLBACK: Announcement = {
  text: "Nationwide delivery across Ghana · Free on orders over GH₵ 300",
};

/**
 * Slim bar above the header. It shows the running promotions (not ended ones)
 * and falls back to the delivery line when none are on.
 */
export async function AnnouncementBar() {
  // A failed promotions read must never take the whole storefront down.
  const promotions = await getActivePromotions().catch(() => []);
  const running = promotions.filter((p) => !p.isEnded);
  const messages: Announcement[] = running.map((p) => ({
    text: p.announcement,
    href: p.promotion.href,
  }));

  const lines = messages.length > 0 ? messages : [FALLBACK];

  return (
    <div className="bg-primary text-primary-foreground">
      {/* Scrolling ticker normally; with reduced motion, one line at a time. */}
      <div className="py-2 motion-reduce:hidden">
        <AnnouncementTicker messages={lines} />
      </div>
      <div className="mx-auto hidden max-w-310 items-center justify-center px-4 py-2 text-center motion-reduce:flex">
        <AnnouncementRotator messages={lines} />
      </div>
    </div>
  );
}
