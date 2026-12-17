"use client";

import { AnimatePresence, motion } from "framer-motion";

import { listItem, snap, staggerParent } from "@/components/motion";
import { StatusBadge } from "@/components/status-badge";
import { Button, Skeleton } from "@/components/ui";
import { relativeTime, type RequestRecord } from "@/lib/client";

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function RequestListSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden>
      {[0, 1, 2].map((row) => (
        <div key={row} className="rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-2.5 h-3 w-full" />
          <Skeleton className="mt-1.5 h-3 w-4/5" />
          <div className="mt-4 flex items-center gap-2">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RequestList({
  requests,
  selectedId,
  flashId,
  onSelect,
  onCreate,
  loading,
  filterLabel,
  canCreate,
}: {
  requests: RequestRecord[];
  selectedId: string | null;
  flashId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  loading: boolean;
  filterLabel: string;
  canCreate: boolean;
}) {
  if (loading) return <RequestListSkeleton />;

  if (requests.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={snap}
        className="rounded-2xl border border-dashed border-line bg-paper/60 px-5 py-10 text-center"
      >
        <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-ember-50 text-ember-600">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h16M4 12h10M4 17h7" strokeLinecap="round" />
          </svg>
        </span>
        <p className="mt-3 text-[0.86rem] font-bold text-ink-900">
          {filterLabel === "All" ? "No requests yet" : `Nothing ${filterLabel.toLowerCase()}`}
        </p>
        <p className="mx-auto mt-1 max-w-[16rem] text-[0.78rem] leading-relaxed text-ink-500">
          {filterLabel === "All"
            ? "Create a draft, then submit it for review when it is ready."
            : "Switch the filter to see the rest of the board."}
        </p>
        {canCreate && filterLabel === "All" ? (
          <div className="mt-4 flex justify-center">
            <Button size="sm" onClick={onCreate}>
              <span className="text-sm leading-none">+</span> New request
            </Button>
          </div>
        ) : null}
      </motion.div>
    );
  }

  return (
    <motion.ul variants={staggerParent} initial="hidden" animate="show" className="space-y-2.5">
      <AnimatePresence initial={false} mode="popLayout">
        {requests.map((record) => {
          const selected = record.id === selectedId;
          const flash = record.id === flashId;

          return (
            <motion.li key={record.id} layout variants={listItem} exit="exit">
              <motion.button
                type="button"
                onClick={() => onSelect(record.id)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                transition={snap}
                aria-current={selected ? "true" : undefined}
                data-selected={selected ? "true" : undefined}
                className={`group relative block w-full overflow-hidden rounded-2xl border p-4 text-left transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-500 ${
                  selected
                    ? "border-ember-200 bg-paper shadow-lift"
                    : "border-line bg-paper shadow-soft hover:border-ember-100 hover:shadow-lift"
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
                {flash ? (
                  <motion.span
                    aria-hidden
                    initial={{ opacity: 0.9 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 1.1 }}
                    className="pointer-events-none absolute inset-0 rounded-2xl bg-ember-100"
                  />
                ) : null}

                <div className="relative flex items-start justify-between gap-3">
                  <h3 className="text-[0.9rem] font-bold leading-snug text-ink-900">{record.title}</h3>
                  <StatusBadge status={record.status} size="sm" />
                </div>

                <p className="relative mt-1.5 line-clamp-2 text-[0.79rem] leading-relaxed text-ink-500">
                  {record.description}
                </p>

                <div className="relative mt-3 flex items-center gap-1.5 text-[0.71rem] text-ink-400">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-mist text-[0.55rem] font-bold text-ink-500">
                    {initials(record.createdByName)}
                  </span>
                  <span className="font-medium text-ink-500">{record.createdByName.split(" ")[0]}</span>
                  <span aria-hidden>·</span>
                  <span>{relativeTime(record.updatedAt)}</span>
                  {record.reviewerName ? (
                    <>
                      <span aria-hidden>·</span>
                      <span>by {record.reviewerName.split(" ")[0]}</span>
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
