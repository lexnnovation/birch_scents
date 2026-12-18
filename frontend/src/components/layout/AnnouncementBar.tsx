import { getActivePromotions } from "@/lib/promotions";
import { AnnouncementRotator, type Announcement } from "./AnnouncementRotator";

const FALLBACK: Announcement = {
  text: "Nationwide delivery across Ghana · Free on orders over GH₵ 300",
};

/**
 * Slim bar above the header. It shows the running promotions, the same ones
 * as /promotions, and falls back to the delivery line when none are on.
 */
export async function AnnouncementBar() {
  // A failed promotions read must never take the whole storefront down.
  const promotions = await getActivePromotions().catch(() => []);
  const messages: Announcement[] = promotions.map((p) => ({
    text: p.announcement,
    href: p.promotion.href,
  }));

  return (
    <div className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-310 items-center justify-center px-4 py-2 text-center">
        <AnnouncementRotator messages={messages.length > 0 ? messages : [FALLBACK]} />
      </div>
    </div>
  );
}
