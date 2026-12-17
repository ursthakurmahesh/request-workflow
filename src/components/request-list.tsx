"use client";

import { AnimatePresence, motion } from "framer-motion";

import { StatusBadge } from "@/components/status-badge";
import { listItem, snap, staggerParent } from "@/components/motion";
import { relativeTime, type RequestRecord } from "@/lib/client";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function RequestList({
  requests,
  selectedId,
  onSelect,
  loading,
}: {
  requests: RequestRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((row) => (
          <div key={row} className="surface p-5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-3 h-4 w-3/4" />
            <div className="skeleton mt-2 h-3 w-full" />
            <div className="skeleton mt-2 h-3 w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={snap}
        className="surface flex flex-col items-center gap-2 px-6 py-14 text-center"
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ember-50 text-ember-500">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
          </svg>
        </span>
        <p className="mt-1 text-sm font-bold text-ink-900">Nothing in this view</p>
        <p className="max-w-[16rem] text-[0.82rem] leading-relaxed text-ink-400">
          Switch the filter, or create a request and submit it for review.
        </p>
      </motion.div>
    );
  }

  return (
    <motion.ul
      variants={staggerParent}
      initial="hidden"
      animate="show"
      className="space-y-3"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {requests.map((record) => {
          const selected = record.id === selectedId;

          return (
            <motion.li key={record.id} layout variants={listItem} exit="exit">
              <motion.button
                type="button"
                onClick={() => onSelect(record.id)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={snap}
                className={`group relative w-full overflow-hidden rounded-2xl border bg-paper p-5 text-left transition-shadow ${
                  selected
                    ? "border-ember-200 shadow-lift"
                    : "border-line shadow-soft hover:border-ember-100 hover:shadow-lift"
                }`}
              >
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ scaleY: selected ? 1 : 0 }}
                  transition={snap}
                  style={{ originY: 0 }}
                  className="absolute left-0 top-0 h-full w-[3px] bg-ember-500"
                />

                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[0.95rem] font-bold leading-snug text-ink-900">{record.title}</h3>
                  <StatusBadge status={record.status} size="sm" />
                </div>

                <p className="mt-1.5 line-clamp-2 text-[0.82rem] leading-relaxed text-ink-500">
                  {record.description}
                </p>

                <div className="mt-4 flex items-center gap-2 text-[0.72rem] text-ink-400">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-mist text-[0.6rem] font-bold text-ink-500">
                    {initials(record.createdByName)}
                  </span>
                  <span className="font-medium text-ink-500">{record.createdByName}</span>
                  <span aria-hidden>·</span>
                  <span>{relativeTime(record.updatedAt)}</span>
                  {record.reviewerName ? (
                    <>
                      <span aria-hidden>·</span>
                      <span>reviewed by {record.reviewerName.split(" ")[0]}</span>
                    </>
                  ) : null}
                </div>
              </motion.button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </motion.ul>
  );
}
