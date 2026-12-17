"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import type { Status, Summary } from "@/lib/client";
import { snap } from "@/components/motion";

export type Filter = Status | "All";

const ORDER: Filter[] = ["All", "Draft", "Submitted", "Approved", "Rejected", "Cancelled"];

const GAP = 8;
const NATURAL = 104;
const WIDEST = 148;
const NARROWEST = 100;
const PEEK = 12;

/**
 * Picks a chip width so a whole number of chips fills the strip and only the
 * rounded corner of the next one peeks in, which keeps every label whole at
 * every width. Returns null when all six chips fit at their natural width.
 */
function fitChips(available: number): number | null {
  for (let visible = ORDER.length; visible >= 2; visible -= 1) {
    let width = Math.floor((available - PEEK - (visible - 1) * GAP) / visible);
    if (width < NARROWEST) continue;
    if (width > WIDEST) return null;

    let peek = available - (visible * width + (visible - 1) * GAP);
    while (peek >= 15) {
      width += 1;
      peek = available - (visible * width + (visible - 1) * GAP);
    }

    return width;
  }

  return null;
}

export function StatStrip({
  summary,
  filter,
  onFilter,
}: {
  summary: Summary | null;
  filter: Filter;
  onFilter: (next: Filter) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const [chipWidth, setChipWidth] = useState<number | null>(null);

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft > 2, end: max > 2 && el.scrollLeft < max - 2 });
    setChipWidth(fitChips(el.clientWidth));
  }, []);

  useEffect(() => {
    sync();
    const el = scroller.current;
    if (!el) return;

    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    window.addEventListener("resize", sync);

    return () => {
      el.removeEventListener("scroll", sync);
      observer.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [sync]);

  const fade = edges.start && edges.end ? "strip-fade-both" : edges.end ? "strip-fade-end" : edges.start ? "strip-fade-start" : "";

  return (
    <div
      ref={scroller}
      className={`flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fade}`}
    >
      {ORDER.map((option) => {
        const active = filter === option;
        const count = summary ? (option === "All" ? summary.total : summary[option]) : null;

        return (
          <motion.button
            key={option}
            type="button"
            onClick={() => onFilter(option)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            transition={snap}
            style={chipWidth ? { width: `${chipWidth}px` } : undefined}
            className={`relative flex shrink-0 snap-start snap-always flex-col items-start gap-1 rounded-2xl px-4 py-3 text-left ${
              chipWidth ? "" : "min-w-[6.5rem]"
            } ${active ? "text-white" : "border border-line bg-paper/80 text-ink-700 shadow-soft"}`}
          >
            {active ? (
              <motion.span
                layoutId="filter-pill"
                transition={snap}
                className="absolute inset-0 rounded-2xl bg-ink-900"
              />
            ) : null}
            <span className="relative z-10 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-ink-400">
              <span className={active ? "text-white/60" : undefined}>{option}</span>
            </span>
            <span className="relative z-10 h-6 overflow-hidden text-xl font-extrabold tabular-nums">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={count ?? "loading"}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -18, opacity: 0 }}
                  transition={snap}
                  className="block"
                >
                  {count ?? "–"}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
