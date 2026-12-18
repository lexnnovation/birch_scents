"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export interface Announcement {
  text: string;
  href?: string;
}

const ROTATE_MS = 5000;

/**
 * Shows one announcement at a time and moves to the next every few seconds.
 * Hovering or focusing it pauses the cycle so a line can be read and clicked.
 */
export function AnnouncementRotator({ messages }: { messages: Announcement[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (paused || messages.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, messages.length]);

  const current = messages[index % messages.length];
  const textClass = "text-[11px] tracking-[0.08em] md:text-xs";

  return (
    <div
      className="flex min-h-4 items-center justify-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={index}
          initial={reducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          transition={{ duration: reducedMotion ? 0 : 0.3, ease: "easeOut" }}
        >
          {current.href ? (
            <Link
              href={current.href}
              className={`${textClass} underline-offset-4 hover:underline focus-visible:underline`}
            >
              {current.text}
            </Link>
          ) : (
            <span className={textClass}>{current.text}</span>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
