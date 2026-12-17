"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/alert";
import { useSession } from "@/components/session";
import { StatusBadge } from "@/components/status-badge";
import {
  ApiError,
  apiFetch,
  formatDateTime,
  relativeTime,
  type Action,
  type HistoryEntry,
  type RequestRecord,
} from "@/lib/client";

const ACTION_LABELS: Record<Action, string> = {
  submit: "Submit for review",
  approve: "Approve",
  reject: "Reject",
  cancel: "Cancel request",
};

const ACTION_BUTTONS: Record<Action, string> = {
  submit: "btn-primary",
  approve: "btn-success",
  reject: "btn-danger",
  cancel: "btn-secondary",
};

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const { viewer, loading: sessionLoading } = useSession();

  const [record, setRecord] = useState<RequestRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);

  const id = params?.id;

  const load = useCallback(async () => {
    if (!viewer || !id) return;

    setLoading(true);
    setError(null);

    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${id}`, {
        userId: viewer.id,
      });
      setRecord(data.request);
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError({ code: cause.code, message: cause.message });
      } else {
        setError({ message: cause instanceof Error ? cause.message : "Could not load the request." });
      }
    } finally {
      setLoading(false);
    }
  }, [viewer, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(action: Action) {
    if (!viewer || !id) return;

    setBusy(action);
    setError(null);

    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${id}/${action}`, {
        userId: viewer.id,
        method: "POST",
        body: action === "approve" || action === "reject" ? { comment } : undefined,
      });

      setRecord(data.request);
      setComment("");
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError({ code: cause.code, message: cause.message });
      } else {
        setError({ message: cause instanceof Error ? cause.message : "The action failed." });
      }
    } finally {
      setBusy(null);
    }
  }

  if (sessionLoading || (loading && !record)) {
    return <p className="py-10 text-center text-sm text-slate-500">Loading request…</p>;
  }

  if (!record) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Alert tone="error" code={error?.code} message={error?.message ?? "Request not found."} />
      </div>
    );
  }

  const actions = record.availableActions ?? [];

  return (
    <div className="space-y-5">
      <BackLink />

      <div className="card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <StatusBadge status={record.status} />
              <span className="font-mono text-[11px] text-slate-400">{record.id}</span>
            </div>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {record.title}
            </h1>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Created by</dt>
            <dd className="mt-0.5 text-slate-800">{record.createdByName}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Created</dt>
            <dd className="mt-0.5 text-slate-800">{formatDateTime(record.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {record.decidedAt ? "Decided" : "Last updated"}
            </dt>
            <dd className="mt-0.5 text-slate-800">
              {formatDateTime(record.decidedAt ?? record.updatedAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <h2 className="text-xs font-medium uppercase tracking-wide text-slate-500">Description</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-800">{record.description}</p>
        </div>

        {record.reviewComment ? (
          <div className="mt-4 rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Reviewer note from {record.reviewerName}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{record.reviewComment}</p>
          </div>
        ) : null}
      </div>

      <div className="card p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-slate-900">Actions</h2>

        {actions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No actions available for {viewer?.name} ({viewer?.role}) on a request in {record.status}. The
            backend enforces this: the same call made directly to the API returns 403 or 409.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-600">
              Allowed for you now: {actions.map((action) => ACTION_LABELS[action]).join(", ")}.
            </p>

            {actions.includes("approve") || actions.includes("reject") ? (
              <div className="mt-3">
                <label className="label" htmlFor="comment">
                  Review comment (optional)
                </label>
                <textarea
                  id="comment"
                  className="input min-h-[4.5rem] resize-y"
                  value={comment}
                  maxLength={500}
                  placeholder="Anything the creator should know about this decision."
                  onChange={(event) => setComment(event.target.value)}
                />
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {actions.map((action) => (
                <button
                  key={action}
                  type="button"
                  className={ACTION_BUTTONS[action]}
                  disabled={busy !== null}
                  onClick={() => void runAction(action)}
                >
                  {busy === action ? "Working…" : ACTION_LABELS[action]}
                </button>
              ))}
            </div>
          </>
        )}

        {error ? (
          <div className="mt-4">
            <Alert tone="error" code={error.code} message={error.message} />
          </div>
        ) : null}
      </div>

      <div className="card p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-slate-900">History</h2>
        <ol className="mt-4 space-y-4">
          {record.history.map((entry, index) => (
            <li key={entry.id} className="relative pl-6">
              {index < record.history.length - 1 ? (
                <span className="absolute left-[5px] top-3 h-full w-px bg-slate-200" aria-hidden />
              ) : null}
              <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-400 ring-1 ring-slate-200" />
              <p className="text-sm text-slate-800">{describe(entry)}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {entry.actorName} ({entry.actorRole}) · {relativeTime(entry.at)} ·{" "}
                {formatDateTime(entry.at)}
              </p>
              {entry.comment ? (
                <p className="mt-1 rounded bg-slate-50 px-2 py-1 text-sm text-slate-700">{entry.comment}</p>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function describe(entry: HistoryEntry): string {
  if (entry.action === "created") return "Draft created";
  if (entry.action === "submit") return "Submitted for review (Draft to Submitted)";
  if (entry.action === "approve") return "Approved (Submitted to Approved)";
  if (entry.action === "reject") return "Rejected (Submitted to Rejected)";
  return "Cancelled";
}

function BackLink() {
  return (
    <Link href="/" className="text-sm font-medium text-slate-500 hover:text-slate-900">
      &larr; Back to requests
    </Link>
  );
}
