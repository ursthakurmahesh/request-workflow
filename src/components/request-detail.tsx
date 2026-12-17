"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

import { Alert } from "@/components/alert";
import { riseIn, snap, staggerParent } from "@/components/motion";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui";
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

function article(status: string): string {
  return status.startsWith("A") ? "an" : "a";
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
  const actions = record.availableActions ?? [];
  const stage = stageIndex(record);
  const canReview = actions.includes("approve") || actions.includes("reject");

  return (
    <motion.div variants={riseIn} initial="hidden" animate="show" exit="exit" className="surface overflow-hidden">
      <div className="border-b border-line px-6 pb-6 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <StatusBadge status={record.status} />
            <span className="font-mono text-[0.66rem] tracking-tight text-ink-300">{record.id}</span>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-ink-300 transition-colors hover:bg-mist hover:text-ink-700 lg:hidden"
              aria-label="Close detail"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>

        <h2 className="mt-3 text-[1.35rem] font-extrabold leading-tight tracking-tight text-ink-900">
          {record.title}
        </h2>

        <div className="mt-5 flex items-center gap-1.5">
          {STAGES.map((label, index) => {
            const reached = index <= stage;
            return (
              <div key={label} className="flex flex-1 flex-col gap-1.5">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-line">
                  <motion.div
                    initial={false}
                    animate={{ width: reached ? "100%" : "0%" }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full ${
                      record.status === "Rejected" && index === 2
                        ? "bg-[#E11D48]"
                        : record.status === "Cancelled" && index === stage
                          ? "bg-ink-300"
                          : "bg-ember-500"
                    }`}
                  />
                </div>
                <span
                  className={`text-[0.62rem] font-semibold uppercase tracking-[0.12em] ${
                    reached ? "text-ink-500" : "text-ink-300"
                  }`}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-b border-line px-6 py-5 sm:grid-cols-3">
        <Meta label="Created by" value={record.createdByName} />
        <Meta label="Created" value={formatDateTime(record.createdAt)} />
        <Meta
          label={record.decidedAt ? "Decided" : "Updated"}
          value={formatDateTime(record.decidedAt ?? record.updatedAt)}
        />
      </div>

      <div className="px-6 py-5">
        <p className="micro">Description</p>
        <p className="mt-2 whitespace-pre-wrap text-[0.88rem] leading-7 text-ink-700">{record.description}</p>

        <AnimatePresence initial={false}>
          {record.reviewComment ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={snap}
              className="mt-5 rounded-xl border border-line bg-mist px-4 py-3"
            >
              <p className="text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink-400">
                Note from {record.reviewerName}
              </p>
              <p className="mt-1 text-[0.85rem] leading-relaxed text-ink-700">{record.reviewComment}</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="border-t border-line bg-mist/60 px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="micro">Actions</p>
          <p className="text-[0.72rem] text-ink-400">
            {viewer.name.split(" ")[0]} · {viewer.role}
          </p>
        </div>

        {actions.length === 0 ? (
          <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-500">
            No action is available to a {viewer.role} on {article(record.status)} {record.status.toLowerCase()}{" "}
            request. The server rejects the same call with 403 or 409 if it is made directly.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {canReview ? (
              <textarea
                className="field min-h-[4.5rem] resize-y bg-paper"
                value={comment}
                maxLength={500}
                placeholder="Optional note for the creator"
                onChange={(event) => setComment(event.target.value)}
              />
            ) : null}

            <div className="flex flex-wrap gap-2">
              {actions.includes("submit") ? (
                <Button onClick={() => onAction("submit", comment)} disabled={busy !== null}>
                  {busy === "submit" ? "Submitting…" : "Submit for review"}
                </Button>
              ) : null}
              {actions.includes("approve") ? (
                <Button variant="success" onClick={() => onAction("approve", comment)} disabled={busy !== null}>
                  {busy === "approve" ? "Approving…" : "Approve"}
                </Button>
              ) : null}
              {actions.includes("reject") ? (
                <Button variant="danger" onClick={() => onAction("reject", comment)} disabled={busy !== null}>
                  {busy === "reject" ? "Rejecting…" : "Reject"}
                </Button>
              ) : null}
              {actions.includes("cancel") ? (
                <Button variant="outline" onClick={() => onAction("cancel", comment)} disabled={busy !== null}>
                  {busy === "cancel" ? "Cancelling…" : "Cancel request"}
                </Button>
              ) : null}
            </div>
          </div>
        )}

        {error ? (
          <div className="mt-3">
            <Alert tone="error" code={error.code} message={error.message} />
          </div>
        ) : null}
      </div>

      <div className="px-6 py-5">
        <p className="micro">History</p>
        <motion.ol variants={staggerParent} initial="hidden" animate="show" className="mt-4 space-y-4">
          {record.history.map((entry, index) => (
            <motion.li
              key={entry.id}
              variants={{ hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0 } }}
              className="relative pl-5"
            >
              {index < record.history.length - 1 ? (
                <span className="absolute left-[3px] top-3 h-full w-px bg-line" aria-hidden />
              ) : null}
              <span
                className={`absolute left-0 top-1.5 h-[7px] w-[7px] rounded-full ${
                  index === record.history.length - 1 ? "bg-ember-500" : "bg-ink-300"
                }`}
                aria-hidden
              />
              <p className="text-[0.84rem] font-semibold text-ink-800">{describe(entry)}</p>
              <p className="mt-0.5 text-[0.72rem] text-ink-400">
                {entry.actorName} · {entry.actorRole} · {relativeTime(entry.at)}
              </p>
              {entry.comment ? (
                <p className="mt-1.5 rounded-lg bg-mist px-3 py-2 text-[0.8rem] leading-relaxed text-ink-600">
                  {entry.comment}
                </p>
              ) : null}
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </motion.div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-ink-300">{label}</p>
      <p className="mt-1 text-[0.8rem] font-semibold text-ink-700">{value}</p>
    </div>
  );
}
