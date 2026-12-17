"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/alert";
import { riseIn, snap, staggerParent } from "@/components/motion";
import { StatusBadge } from "@/components/status-badge";
import { Button, Skeleton } from "@/components/ui";
import {
  formatDateTime,
  relativeTime,
  type Action,
  type HistoryEntry,
  type RequestRecord,
  type Viewer,
} from "@/lib/client";

const STAGES = ["Draft", "Submitted", "Decision"] as const;

function stageIndex(record: RequestRecord): number {
  if (record.status === "Draft") return 0;
  if (record.status === "Submitted") return 1;
  if (record.status === "Cancelled") {
    return record.history.some((entry) => entry.action === "submit") ? 1 : 0;
  }
  return 2;
}

function describe(entry: HistoryEntry): string {
  switch (entry.action) {
    case "created":
      return "Draft created";
    case "submit":
      return "Submitted for review";
    case "approve":
      return "Approved";
    case "reject":
      return "Rejected";
    default:
      return "Cancelled";
  }
}

/** What happens next and whose move it is, in plain words. */
function nextStep(record: RequestRecord, viewer: Viewer): string {
  const reviewer = record.reviewerName?.split(" ")[0] ?? "the reviewer";
  const creator = record.createdByName.split(" ")[0];

  switch (record.status) {
    case "Draft":
      return viewer.id === record.createdBy
        ? "Next: submit it and it joins the reviewer queue."
        : `Next: ${creator} submits it to the reviewer queue.`;
    case "Submitted":
      return viewer.role === "Reviewer"
        ? "Next: approve or reject. The decision is yours."
        : `Next: ${reviewer} reviews it. Nothing needed from ${creator} yet.`;
    case "Approved":
      return `Next: ${creator} can start. ${reviewer} already signed off.`;
    case "Rejected":
      return `Next: ${creator} reworks it and submits a new draft.`;
    default:
      return "Next: closed. Nobody is waiting on this one.";
  }
}

// Each stage keeps its own hue: neutral for draft, blue once it is in the
// reviewer's hands, and the outcome's own colour for the decision.
const STAGE_HUES = {
  draft: "#A29386",
  submitted: "#3B82F6",
  approved: "#10B981",
  rejected: "#E11D48",
  cancelled: "#A1A1AA",
} as const;

function stageHue(status: string, index: number) {
  if (index === 0) return STAGE_HUES.draft;
  if (index === 1) return STAGE_HUES.submitted;
  if (status === "Approved") return STAGE_HUES.approved;
  if (status === "Rejected") return STAGE_HUES.rejected;
  if (status === "Cancelled") return STAGE_HUES.cancelled;
  return "#E4D7CB";
}

export function RequestDetailSkeleton() {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-line bg-paper shadow-soft"
      aria-hidden
    >
      <div className="border-b border-line px-5 pb-5 pt-5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="mt-3.5 h-6 w-3/4" />
        <div className="mt-5 flex gap-1.5">
          {[0, 1, 2].map((step) => (
            <Skeleton key={step} className="h-[3px] flex-1" />
          ))}
        </div>
      </div>
      <div className="flex-1 space-y-3 px-5 py-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="mt-6 h-3 w-20" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}

export function RequestDetail({
  record,
  viewer,
  busy,
  error,
  onAction,
  onClose,
}: {
  record: RequestRecord;
  viewer: Viewer;
  busy: Action | null;
  error: { code?: string; message: string } | null;
  onAction: (action: Action, comment: string) => void;
  onClose?: () => void;
}) {
  const [comment, setComment] = useState("");
  const [confirming, setConfirming] = useState(false);
  const newest = useRef<HTMLLIElement>(null);
  const seenHistory = useRef(record.history.length);
  const actions = record.availableActions ?? [];
  const stage = stageIndex(record);
  const canReview = actions.includes("approve") || actions.includes("reject");

  useEffect(() => {
    setConfirming(false);
  }, [record.id, record.status]);

  // Scroll the newest entry into view when the history grows, never on mount.
  useEffect(() => {
    if (record.history.length > seenHistory.current) {
      newest.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    seenHistory.current = record.history.length;
  }, [record.history.length]);

  return (
    <motion.div
      variants={riseIn}
      initial="hidden"
      animate="show"
      exit="exit"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-line bg-paper shadow-soft"
    >
      <div className="body-mask min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="border-b border-line px-5 pb-3.5 pt-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <StatusBadge status={record.status} />
              <span className="truncate font-mono text-xs text-ink-500">{record.id}</span>
            </div>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-ink-500 transition-colors hover:bg-mist hover:text-ink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-500 lg:hidden"
                aria-label="Close detail"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
          </div>

          <h2 className="mt-2 text-xl font-extrabold leading-tight tracking-tight text-ink-900">
            {record.title}
          </h2>

          <div className="mt-3 flex items-center gap-1.5">
            {STAGES.map((label, index) => {
              const reached = index <= stage;
              const isCurrent = index === stage;
              return (
                <div key={label} className="flex flex-1 flex-col gap-1.5">
                  <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-hair">
                    <motion.div
                      initial={false}
                      animate={{ width: reached ? "100%" : "0%" }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: stageHue(record.status, index) }}
                    />
                  </div>
                  <span
                    className={`text-xs font-semibold uppercase tracking-[0.08em] ${
                      isCurrent ? "text-ink-900" : "text-ink-500"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-b border-line px-5 py-3 sm:grid-cols-4">
          <Meta label="Created by" value={record.createdByName} />
          <Meta label="Priority" value={record.priority} />
          <Meta label="Category" value={record.category} />
          <Meta label="Requested by" value={record.requestedBy ?? "Not stated"} />
          <Meta
            label="Due"
            value={record.dueDate ? formatDate(record.dueDate) : "No date"}
          />
          <Meta label="Created" value={formatDateTime(record.createdAt)} />
          <Meta
            label={record.decidedAt ? "Decided" : "Updated"}
            value={formatDateTime(record.decidedAt ?? record.updatedAt)}
          />
        </dl>

        <div className="px-5 py-3">
          <p className="micro">Description</p>
          <p className="mt-2 whitespace-pre-wrap text-base leading-[1.6] text-ink-700">{record.description}</p>

          <AnimatePresence initial={false}>
            {record.reviewComment ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={snap}
                className="mt-4 rounded-[14px] border border-line bg-mist px-3.5 py-3"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">
                  Note from {record.reviewerName}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-700">{record.reviewComment}</p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="border-t border-hair px-5 pb-8 pt-4">
          <p className="micro">History</p>
          <motion.ol variants={staggerParent} initial="hidden" animate="show" className="mt-3 space-y-3.5">
            {record.history.map((entry, index) => (
              <motion.li
                key={entry.id}
                ref={index === record.history.length - 1 ? newest : undefined}
                variants={{ hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0 } }}
                className="relative pl-4"
              >
                {index < record.history.length - 1 ? (
                  <span className="absolute left-[3px] top-3 h-full w-px bg-line" aria-hidden />
                ) : null}
                <span
                  className={`absolute left-0 top-1.5 h-[7px] w-[7px] rounded-full ${
                    index === record.history.length - 1 ? "bg-ember-500" : "bg-ink-400"
                  }`}
                  aria-hidden
                />
                <p className="text-sm font-semibold text-ink-800">{describe(entry)}</p>
                <p className="mt-0.5 text-xs text-ink-500">
                  {entry.actorName} · {entry.actorRole} · {relativeTime(entry.at)}
                </p>
                {entry.comment ? (
                  <p className="mt-1.5 rounded-[14px] bg-mist px-2.5 py-2 text-sm leading-relaxed text-ink-700">
                    {entry.comment}
                  </p>
                ) : null}
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </div>

      <div className="border-t border-line bg-mist/70 px-5 py-3.5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-ink-700">{nextStep(record, viewer)}</p>
          <p className="shrink-0 text-xs text-ink-500">
            {viewer.name.split(" ")[0]} · {viewer.role}
          </p>
        </div>

        {actions.length > 0 ? (
          <div className="mt-2.5 space-y-2.5">
            {canReview ? (
              <textarea
                className="field min-h-[3rem] resize-none bg-paper py-2.5 text-sm"
                value={comment}
                maxLength={500}
                placeholder={
                  confirming
                    ? "Required: tell the creator why this is being rejected"
                    : "Optional note for the creator"
                }
                onChange={(event) => setComment(event.target.value)}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {actions.includes("submit") ? (
                <Button onClick={() => onAction("submit", comment)} disabled={busy !== null}>
                  {busy === "submit" ? "Submitting…" : "Submit for review"}
                </Button>
              ) : null}
              {actions.includes("approve") ? (
                <Button onClick={() => onAction("approve", comment)} disabled={busy !== null}>
                  {busy === "approve" ? "Approving…" : "Approve"}
                </Button>
              ) : null}
              {actions.includes("reject") ? (
                confirming ? (
                  <>
                    <Button
                      variant="danger"
                      onClick={() => onAction("reject", comment)}
                      disabled={busy !== null || comment.trim().length < 10}
                    >
                      {busy === "reject" ? "Rejecting…" : "Confirm reject"}
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy !== null}>
                      Keep it
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setConfirming(true)} disabled={busy !== null}>
                    Reject
                  </Button>
                )
              ) : null}
              {actions.includes("cancel") ? (
                <Button variant="outline" onClick={() => onAction("cancel", comment)} disabled={busy !== null}>
                  {busy === "cancel" ? "Cancelling…" : "Cancel request"}
                </Button>
              ) : null}
              {canReview ? (
                <span className="ml-auto hidden text-xs text-ink-500 sm:block">Ctrl + Enter</span>
              ) : null}
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="mt-2.5">
            <Alert tone="error" code={error.code} message={error.message} />
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-ink-700">{value}</p>
    </div>
  );
}
