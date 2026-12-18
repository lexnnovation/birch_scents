import Link from "next/link";
import type { Announcement } from "./AnnouncementRotator";

/** Seconds for one full loop of the lines; more lines, longer loop. */
const SECONDS_PER_LINE = 14;

/**
 * The announcement lines sliding right to left in a continuous loop. The
 * track holds the lines twice (the second copy hidden from screen readers
 * and the keyboard) so the loop never shows a gap. Repeats are hidden the
 * same way, so each line is read once. Hover or keyboard focus pauses it.
 */
export function AnnouncementTicker({ messages }: { messages: Announcement[] }) {
  // Short lists repeat, so even one line fills a wide screen before looping.
  const lines = Array.from(
    { length: Math.max(1, Math.ceil(4 / messages.length)) },
    () => messages,
  ).flat();

  return (
    <div className="w-full overflow-hidden">
      <div
        className="flex w-max focus-within:[animation-play-state:paused] hover:[animation-play-state:paused]"
        style={{ animation: `ticker ${lines.length * SECONDS_PER_LINE}s linear infinite` }}
      >
        {[false, true].map((isCopy) => (
          <ul key={String(isCopy)} aria-hidden={isCopy || undefined} className="flex shrink-0">
            {lines.map((m, i) => {
              const hidden = isCopy || i >= messages.length;
              return (
                <li
                  key={i}
                  aria-hidden={(!isCopy && hidden) || undefined}
                  className="flex items-center text-[11px] tracking-[0.08em] whitespace-nowrap md:text-xs"
                >
                  {m.href ? (
                    <Link
                      href={m.href}
                      tabIndex={hidden ? -1 : undefined}
                      className="underline-offset-4 hover:underline focus-visible:underline"
                    >
                      {m.text}
                    </Link>
                  ) : (
                    <span>{m.text}</span>
                  )}
                  <span aria-hidden className="text-brand px-8">
                    ✦
                  </span>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </div>
  );
}
