"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/alert";
import { useSession } from "@/components/session";
import { StatusBadge } from "@/components/status-badge";
import {
  apiFetch,
  relativeTime,
  type RequestRecord,
  type Status,
  type Summary,
} from "@/lib/client";

const STATUSES: Status[] = ["Draft", "Submitted", "Approved", "Rejected", "Cancelled"];

type Filter = Status | "All";

export default function DashboardPage() {
  const { viewer, loading: sessionLoading, error: sessionError } = useSession();
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [filter, setFilter] = useState<Filter>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!viewer) return;

    setLoading(true);
    setError(null);

    try {
      const path = filter === "All" ? "/api/requests" : `/api/requests?status=${filter}`;
      const data = await apiFetch<{ requests: RequestRecord[]; summary: Summary }>(path, {
        userId: viewer.id,
      });

      setRequests(data.requests);
      setSummary(data.summary);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }, [viewer, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const isReviewer = viewer?.role === "Reviewer";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isReviewer ? "Review queue" : "My requests"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isReviewer
              ? "Approve or reject submitted requests. Only submitted requests can be decided."
              : "Create drafts, submit them for review, and cancel anything that has not been approved."}
          </p>
        </div>

        {viewer?.role === "Creator" ? (
          <Link href="/requests/new" className="btn-primary w-full sm:w-auto">
            New request
          </Link>
        ) : null}
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => setFilter("All")}
          className={`card p-3 text-left transition-colors hover:border-slate-300 ${
            filter === "All" ? "ring-2 ring-slate-900/10" : ""
          }`}
        >
          <span className="block text-xs font-medium uppercase tracking-wide text-slate-500">Total</span>
          <span className="mt-1 block text-xl font-semibold text-slate-900">{summary?.total ?? 0}</span>
        </button>

        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`card p-3 text-left transition-colors hover:border-slate-300 ${
              filter === status ? "ring-2 ring-slate-900/10" : ""
            }`}
          >
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-500">
              {status}
            </span>
            <span className="mt-1 block text-xl font-semibold text-slate-900">
              {summary ? summary[status] : 0}
            </span>
          </button>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {(["All", ...STATUSES] as Filter[]).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setFilter(option)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === option
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      {sessionError ? <Alert tone="error" message={sessionError} /> : null}
      {error ? <Alert tone="error" message={error} /> : null}

      {sessionLoading || (loading && requests.length === 0) ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading requests…</p>
      ) : requests.length === 0 ? (
        <EmptyState isReviewer={Boolean(isReviewer)} filter={filter} />
      ) : (
        <ul className="space-y-3">
          {requests.map((record) => (
            <li key={record.id}>
              <Link
                href={`/requests/${record.id}`}
                className="card block p-4 transition-colors hover:border-slate-300 sm:p-5"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                      {record.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{record.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                    <StatusBadge status={record.status} />
                    <span className="text-xs text-slate-500">{relativeTime(record.updatedAt)}</span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Created by {record.createdByName}</span>
                  {record.reviewerName ? <span>Reviewed by {record.reviewerName}</span> : null}
                  <span className="font-mono text-[11px] text-slate-400">{record.id}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EmptyState({ isReviewer, filter }: { isReviewer: boolean; filter: Filter }) {
  return (
    <div className="card p-10 text-center">
      <p className="text-sm font-medium text-slate-900">
        {filter === "All" ? "Nothing here yet" : `No ${filter.toLowerCase()} requests`}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {isReviewer
          ? "Submitted requests land here for a decision."
          : "Create a draft, then submit it for review when it is ready."}
      </p>
    </div>
  );
}
