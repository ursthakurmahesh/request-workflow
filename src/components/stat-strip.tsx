"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Status, Summary } from "@/lib/client";
import { snap } from "@/components/motion";

export type Filter = Status | "All";

const ORDER: Filter[] = ["All", "Draft", "Submitted", "Approved", "Rejected", "Cancelled"];

const GAP = 8;
const PEEK = 10;
const WIDEST = 168;

/**
 * Picks a pill width so a whole number of pills fills the strip and only the
 * rounded corner of the next one peeks in, which keeps every label whole at
 * every width. Returns null when all six fit at their natural width.
 */
function fitPills(available: number, natural: number): number | null {
  for (let visible = ORDER.length; visible >= 2; visible -= 1) {
    let width = Math.floor((available - PEEK - (visible - 1) * GAP) / visible);
    if (width < natural) continue;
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
  const [pillWidth, setPillWidth] = useState<number | null>(null);

  const sync = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft > 2, end: max > 2 && el.scrollLeft < max - 2 });
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || pillWidth !== null) return;

    const natural = Math.max(
      0,
      ...[...el.querySelectorAll<HTMLElement>("[data-pill]")].map((pill) => pill.offsetWidth),
    );

    if (natural > 0) setPillWidth(fitPills(el.clientWidth, natural));
  }, [pillWidth, summary]);

  useEffect(() => {
    sync();
    const el = scroller.current;
    if (!el) return;

    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(() => {
      setPillWidth(null);
      sync();
    });
    observer.observe(el);

    return () => {
      el.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [sync]);

  // Keep the selected filter in view when the filter changes.
  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-pill][data-active="true"]`);
    el?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [filter]);

  const fade =
    edges.start && edges.end ? "strip-fade-both" : edges.end ? "strip-fade-end" : edges.start ? "strip-fade-start" : "";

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
            data-pill
            data-active={active}
            type="button"
            onClick={() => onFilter(option)}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={snap}
            style={pillWidth ? { width: `${pillWidth}px` } : undefined}
            className={`flex h-8 shrink-0 snap-start snap-always items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold tracking-[0.02em] ${
              pillWidth ? "" : "min-w-[5.5rem]"
            } ${
              active
                ? "bg-ember-500 text-white shadow-[0_8px_18px_-10px_rgba(249,115,22,0.95)]"
                : "border border-line bg-paper text-ink-600 hover:border-ember-200 hover:text-ink-900"
            }`}
            aria-pressed={active}
          >
            <span className={active ? "text-white" : "text-ink-600"}>{option}</span>
            {count === null ? (
              <span className={`skeleton h-3 w-4 rounded ${active ? "opacity-40" : ""}`} aria-hidden />
            ) : (
              <span className={`tabular-nums ${active ? "text-white" : "text-ink-900"}`}>{count}</span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
