"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import type { Status, Summary } from "@/lib/client";
import { snap } from "@/components/motion";

export type Filter = Status | "All";

const ORDER: Filter[] = ["All", "Draft", "Submitted", "Approved", "Rejected", "Cancelled"];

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

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft > 2, end: max > 2 && el.scrollLeft < max - 2 });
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
      className={`flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${fade}`}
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
            className={`relative flex min-w-[6.5rem] shrink-0 snap-start flex-col items-start gap-1 rounded-2xl px-4 py-3 text-left ${
              active ? "text-white" : "border border-line bg-paper/80 text-ink-700 shadow-soft"
            }`}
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
