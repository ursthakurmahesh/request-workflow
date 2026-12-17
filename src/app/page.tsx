"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Alert } from "@/components/alert";
import { Ambient } from "@/components/ambient";
import { BrandHeader } from "@/components/brand-header";
import { Composer } from "@/components/composer";
import { KeyboardHint } from "@/components/keyboard-hint";
import { glide, snap, staggerParent } from "@/components/motion";
import { RequestDetail, RequestDetailSkeleton } from "@/components/request-detail";
import { RequestList } from "@/components/request-list";
import { StatStrip, type Filter } from "@/components/stat-strip";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui";
import {
  ApiError,
  apiFetch,
  type Action,
  type Metrics,
  type RequestRecord,
  type Status,
  type Summary,
  type Viewer,
} from "@/lib/client";

const STORAGE_KEY = "request-desk:viewer";
const UNDO_WINDOW_MS = 10_000;

const NEXT_STATUS: Record<Action, Status> = {
  submit: "Submitted",
  approve: "Approved",
  reject: "Rejected",
  cancel: "Cancelled",
  undo: "Submitted",
};

const ACTION_COPY: Record<Action, { title: string; detail: string }> = {
  submit: { title: "Submitted for review", detail: "It is in the reviewer queue now." },
  approve: { title: "Request approved", detail: "The creator can see the decision and your note." },
  reject: { title: "Request rejected", detail: "The creator can see the decision and your note." },
  cancel: { title: "Request cancelled", detail: "Cancelled requests cannot be submitted again." },
  undo: { title: "Decision undone", detail: "The request is back in the queue." },
};

export default function RequestDeskPage() {
  const toast = useToast();
  const [users, setUsers] = useState<Viewer[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestRecord[] | null>(null);
  const [filter, setFilter] = useState<Filter>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [actionError, setActionError] = useState<{ code?: string; message: string } | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [frontNote, setFrontNote] = useState("");
  const [isDesktop, setIsDesktop] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let cancelled = false;

    apiFetch<{ users: Viewer[] }>("/api/users", { userId: "anonymous" })
      .then(({ users: list }) => {
        if (cancelled) return;
        setUsers(list);
        const stored = window.localStorage.getItem(STORAGE_KEY);
        setViewerId(list.find((user) => user.id === stored)?.id ?? list[0]?.id ?? null);
      })
      .catch((cause: Error) => {
        if (!cancelled) {
          setLoadError(cause.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const viewer = useMemo(() => users.find((user) => user.id === viewerId) ?? null, [users, viewerId]);

  const load = useCallback(async () => {
    if (!viewer) return;

    setLoading(true);
    setLoadError(null);

    try {
      const data = await apiFetch<{ requests: RequestRecord[]; summary: Summary }>("/api/requests", {
        userId: viewer.id,
      });

      setRequests(data.requests);
      setSelectedId((current) => {
        if (current && data.requests.some((record) => record.id === current)) return current;
        const queue =
          viewer.role === "Reviewer"
            ? data.requests.find((record) => record.status === "Submitted")
            : undefined;
        return queue?.id ?? data.requests[0]?.id ?? null;
      });
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load requests.");
    } finally {
      setLoading(false);
    }
  }, [viewer]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMetrics = useCallback(async () => {
    if (!viewer) return;
    try {
      const data = await apiFetch<{ metrics: Metrics }>("/api/metrics", { userId: viewer.id });
      setMetrics(data.metrics);
    } catch {
      setMetrics(null);
    }
  }, [viewer]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const summary = useMemo<Summary | null>(() => {
    if (!requests) return null;
    const base: Summary = {
      total: requests.length,
      Draft: 0,
      Submitted: 0,
      Approved: 0,
      Rejected: 0,
      Cancelled: 0,
    };
    for (const record of requests) base[record.status] += 1;
    return base;
  }, [requests]);

  const visible = useMemo(() => {
    if (!requests) return [];
    return filter === "All" ? requests : requests.filter((record) => record.status === filter);
  }, [requests, filter]);

  // The detail panel only ever shows a record from the filtered set.
  const selected = useMemo(
    () => visible.find((record) => record.id === selectedId) ?? null,
    [visible, selectedId],
  );

  useEffect(() => {
    if (!visible.length) {
      setSelectedId(null);
      return;
    }
    if (visible.some((record) => record.id === selectedId)) return;
    setSelectedId(visible[0].id);
  }, [visible, selectedId]);

  const patchRecord = useCallback((record: RequestRecord) => {
    setRequests((current) => {
      if (!current) return [record];
      const exists = current.some((item) => item.id === record.id);
      return exists ? current.map((item) => (item.id === record.id ? record : item)) : [record, ...current];
    });
  }, []);

  function openComposerWith(note: string) {
    setFrontNote(note);
    setComposing(true);
    setMobileOpen(true);
  }

  function switchViewer(id: string) {
    window.localStorage.setItem(STORAGE_KEY, id);
    setViewerId(id);
    setRequests(null);
    setComposing(false);
    setActionError(null);
    setSelectedId(null);
    setFilter(users.find((user) => user.id === id)?.role === "Reviewer" ? "Submitted" : "All");
  }

  async function runAction(action: Action, comment: string) {
    if (!viewer || !selected || busy) return;

    const before = selected;
    const optimistic: RequestRecord = { ...before, status: NEXT_STATUS[action], availableActions: [] };

    patchRecord(optimistic);
    setBusy(action);
    setActionError(null);
    setFlashId(before.id);

    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${before.id}/${action}`, {
        userId: viewer.id,
        method: "POST",
        body: action === "approve" || action === "reject" ? { comment } : undefined,
      });

      patchRecord(data.request);
      void loadMetrics();

      const decided = action === "approve" || action === "reject";
      toast.push({
        tone: "success",
        message: ACTION_COPY[action].title,
        detail: decided
          ? `${ACTION_COPY[action].detail} Undo within ten seconds.`
          : ACTION_COPY[action].detail,
        duration: decided ? UNDO_WINDOW_MS : undefined,
        action: decided
          ? { label: "Undo", onAction: () => void undoDecision(data.request) }
          : undefined,
      });
    } catch (cause) {
      patchRecord(before);

      const code = cause instanceof ApiError ? cause.code : undefined;
      const message = cause instanceof Error ? cause.message : "The action failed.";

      setActionError({ code, message });
      toast.push({
        tone: "error",
        message: "The server refused that change",
        detail: message,
      });
    } finally {
      setBusy(null);
      setTimeout(() => setFlashId(null), 1200);
    }
  }

  async function undoDecision(record: RequestRecord) {
    if (!viewer) return;
    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${record.id}/undo`, {
        userId: viewer.id,
        method: "POST",
      });
      patchRecord(data.request);
      setSelectedId(data.request.id);
      void loadMetrics();
      toast.push({
        tone: "info",
        message: ACTION_COPY.undo.title,
        detail: ACTION_COPY.undo.detail,
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not undo that decision.";
      toast.push({ tone: "error", message: "The undo did not go through", detail: message });
    }
  }

  function handleCreated(record: RequestRecord, submitted: boolean) {
    patchRecord(record);
    setSelectedId(record.id);
    setComposing(false);
    setFilter("All");
    setMobileOpen(true);
    setFlashId(record.id);
    setTimeout(() => setFlashId(null), 1200);

    toast.push({
      tone: "success",
      message: submitted ? "Draft created and submitted" : "Draft saved",
      detail: submitted ? "It is in the reviewer queue now." : "Submit it when it is ready for review.",
      action:
        submitted || !viewer
          ? undefined
          : {
              label: "Cancel this draft",
              onAction: () => void runActionFor(record, "cancel"),
            },
    });
  }

  async function runActionFor(record: RequestRecord, action: Action) {
    const before = record;
    patchRecord({ ...record, status: NEXT_STATUS[action], availableActions: [] });

    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${record.id}/${action}`, {
        userId: viewer?.id ?? "",
        method: "POST",
      });
      patchRecord(data.request);
      toast.push({ tone: "success", message: ACTION_COPY[action].title, detail: ACTION_COPY[action].detail });
    } catch (cause) {
      patchRecord(before);
      toast.push({
        tone: "error",
        message: "The server refused that change",
        detail: cause instanceof Error ? cause.message : "The action failed.",
      });
    }
  }

  const moveSelection = useCallback(
    (delta: number) => {
      if (!visible.length) return;
      const index = visible.findIndex((record) => record.id === selectedId);
      const next = Math.min(visible.length - 1, Math.max(0, (index < 0 ? 0 : index) + delta));
      setSelectedId(visible[next].id);
      setComposing(false);
    },
    [visible, selectedId],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (event.key === "Escape") {
        if (composing) {
          setComposing(false);
          return;
        }
        if (mobileOpen) setMobileOpen(false);
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        if (composing || !selected) return;
        const actions = selected.availableActions ?? [];
        const primary = actions.includes("approve")
          ? "approve"
          : actions.includes("submit")
            ? "submit"
            : null;
        if (primary) {
          event.preventDefault();
          void runAction(primary, "");
        }
        return;
      }

      if (typing) return;

      if (event.key === "j") {
        event.preventDefault();
        moveSelection(1);
      } else if (event.key === "k") {
        event.preventDefault();
        moveSelection(-1);
      } else if (event.key === "Enter") {
        if (!isDesktop) setMobileOpen(true);
        else panelRef.current?.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const panel = composing ? (
    viewer ? (
      <Composer
        key={`composer-${frontNote.slice(0, 24)}`}
        viewer={viewer}
        initialNote={frontNote}
        onCreated={handleCreated}
        onCancel={() => setComposing(false)}
      />
    ) : null
  ) : selected && viewer ? (
    <RequestDetail
      key={selected.id}
      record={selected}
      viewer={viewer}
      busy={busy}
      error={actionError}
      onAction={runAction}
      onClose={isDesktop ? undefined : () => setMobileOpen(false)}
    />
  ) : loading ? (
    <RequestDetailSkeleton key="skeleton" />
  ) : (
    <EmptyPanel key="empty" filter={filter} />
  );

  return (
    <div className="relative flex min-h-screen flex-col lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
      <Ambient />
      <BrandHeader users={users} viewer={viewer} onChange={switchViewer} />

      <main className="mx-auto flex w-full max-w-[86rem] flex-1 flex-col gap-3 px-4 pb-4 pt-4 sm:px-6 lg:min-h-0 lg:pb-3">
        <motion.div
          variants={staggerParent}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-3"
        >
          <h1 className="sr-only">Request Desk</h1>
          {viewer?.role === "Creator" ? (
            <motion.div
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              className="rounded-[14px] border border-line bg-paper p-3.5 shadow-soft sm:p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="micro">New request</p>
                  <p className="mt-1 font-display text-xl leading-none text-ink-900">
                    Paste a note, get a request.
                  </p>
                  <p className="mt-1.5 text-sm leading-snug text-ink-600">
                    The title, priority, category and due date fill themselves. Every field stays editable before
                    it is saved.
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="font-display text-4xl leading-none tabular-nums text-ink-900">
                    {metrics ? metrics.waiting : "0"}
                  </p>
                  <p className="rail-label mt-1 text-sm text-ink-500">waiting on a reviewer</p>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <textarea
                  aria-label="Paste a note to turn into a request"
                  className="field min-h-[3rem] flex-1 resize-y bg-mist leading-snug"
                  value={frontNote}
                  maxLength={2000}
                  placeholder="e.g. Priya needs the finance export in CSV and XLSX before Friday, it is blocking the month-end close."
                  onChange={(event) => setFrontNote(event.target.value)}
                  onPaste={(event) => {
                    const pasted = event.clipboardData.getData("text");
                    if (pasted.trim().length >= 10) {
                      const next = `${event.currentTarget.value}${pasted}`.trim();
                      setFrontNote(next);
                      openComposerWith(next);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      if (frontNote.trim().length >= 10) openComposerWith(frontNote);
                    }
                  }}
                />
                <div className="flex shrink-0 items-center gap-2">
                  <Button onClick={() => openComposerWith(frontNote)} disabled={frontNote.trim().length < 10}>
                    Extract fields
                  </Button>
                  <Button variant="ghost" onClick={() => openComposerWith("")}>
                    Type it instead
                  </Button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              className="flex flex-wrap items-end justify-between gap-3 rounded-[14px] border border-line bg-paper px-4 py-3 shadow-soft"
            >
              <div className="min-w-0">
                <p className="micro">Your review queue</p>
                <p className="mt-1 font-display text-xl leading-none text-ink-900">
                  {metrics ? `${metrics.waiting} waiting on you` : "Loading the queue"}
                </p>
                <p className="mt-1.5 text-sm leading-snug text-ink-600">
                  Open a submitted request, then approve it or reject it with a reason.
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-4xl leading-none tabular-nums text-ink-900">
                  {metrics ? formatHours(metrics.medianWaitHours) : "…"}
                </p>
                <p className="rail-label mt-1 text-sm text-ink-500">median wait</p>
              </div>
            </motion.div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...glide, delay: 0.06 }}
        >
          <StatStrip summary={summary} filter={filter} onFilter={setFilter} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...glide, delay: 0.09 }}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          <MetricCard
            label="Median wait"
            value={metrics ? formatHours(metrics.medianWaitHours) : "…"}
            hint="in the queue"
          />
          <MetricCard
            label="Oldest waiting"
            value={metrics ? formatHours(metrics.oldestWaitHours) : "…"}
            hint="right now"
          />
          <MetricCard
            label="Approved"
            value={metrics ? String(metrics.approvedThisWeek) : "…"}
            hint="last 7 days"
          />
          <MetricCard
            label="Rejection rate"
            value={metrics ? `${metrics.rejectionRate}%` : "…"}
            hint={`${metrics?.decided ?? 0} decided`}
          />
        </motion.div>

        {loadError ? <Alert tone="error" message={loadError} /> : null}

        <section className="grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
          <div className="flex min-h-0 flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">
                {viewer?.role === "Reviewer"
                  ? filter === "Submitted" || filter === "All"
                    ? "Awaiting your review"
                    : `Your queue · ${filter}`
                  : "My requests"}
                {viewer?.role === "Creator" && filter !== "All" ? ` · ${filter}` : ""}
              </p>
              {viewer?.role === "Creator" ? (
                <Button
                  size="sm"
                  onClick={() => openComposerWith("")}
                >
                  <span className="text-sm leading-none">+</span> New request
                </Button>
              ) : (
                <span className="text-xs font-medium tabular-nums text-ink-500">
                  {requests ? `${visible.length} shown` : "…"}
                </span>
              )}
            </div>

            <div className="queue-mask min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 pr-0.5">
              <RequestList
                requests={visible}
                selectedId={selectedId}
                flashId={flashId}
                onSelect={(id) => {
                  setComposing(false);
                  setSelectedId(id);
                  setMobileOpen(true);
                }}
                onCreate={() => openComposerWith("")}
                loading={loading && !requests}
                filterLabel={filter}
                canCreate={viewer?.role === "Creator"}
              />
            </div>

            <div className="hidden gap-2 lg:grid">
              <KeyboardHint />
              <WorkflowLegend />
            </div>
          </div>

          {isDesktop ? (
            <div
              ref={panelRef}
              tabIndex={-1}
              className="flex min-h-0 flex-col outline-none"
              aria-label="Request detail"
            >
              <AnimatePresence mode="wait" initial={false}>
                {panel}
              </AnimatePresence>
            </div>
          ) : null}
        </section>
      </main>

      <AnimatePresence>
        {!isDesktop && mobileOpen && (composing || selected) ? (
          <motion.div
            className="fixed inset-0 z-40 flex items-end bg-ink-900/35 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setComposing(false);
              setMobileOpen(false);
            }}
          >
            <motion.div
              className="flex h-[88vh] w-full flex-col rounded-t-3xl bg-paper p-2.5 shadow-soft"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={snap}
              onClick={(event) => event.stopPropagation()}
            >
              <AnimatePresence mode="wait" initial={false}>
                {panel}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function formatHours(hours: number): string {
  if (!hours) return "0h";
  if (hours < 24) return `${Math.round(hours * 10) / 10}h`;
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours - days * 24);
  return rest ? `${days}d ${rest}h` : `${days}d`;
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 rounded-[14px] border border-line bg-paper/80 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{label}</p>
        <p className="metric-hint text-xs text-ink-500">{hint}</p>
      </div>
      <p className="shrink-0 text-xl font-extrabold leading-none tabular-nums text-ink-900">{value}</p>
    </div>
  );
}

function EmptyPanel({ filter }: { filter: Filter }) {
  const filtered = filter !== "All";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={glide}
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 rounded-[14px] border border-dashed border-line bg-paper/60 px-6 text-center"
    >
      <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-ember-50 text-ember-600">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 12h16M12 4v16" strokeLinecap="round" />
        </svg>
      </span>
      <p className="text-base font-bold text-ink-900">
        {filtered ? `Nothing ${filter.toLowerCase()} to show` : "Pick a request"}
      </p>
      <p className="max-w-[19rem] text-sm leading-relaxed text-ink-500">
        {filtered
          ? "The detail panel follows the filter, so nothing is open here. Switch back to All to see the rest of the board."
          : "Choose one from the queue to read it, or press J and K to move through the list."}
      </p>
    </motion.div>
  );
}

function WorkflowLegend() {
  const rows = [
    { from: "Draft", to: "Submitted", role: "Creator" },
    { from: "Submitted", to: "Approved or Rejected", role: "Reviewer" },
    { from: "Draft or Submitted", to: "Cancelled", role: "Creator" },
  ];

  return (
    <div className="rounded-[14px] border border-line bg-paper/70 px-3.5 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">How it moves</p>
      <ul className="mt-2 space-y-1.5">
        {rows.map((row) => (
          <li key={row.to} className="flex items-baseline justify-between gap-2 text-xs text-ink-500">
            <span className="truncate">
              {row.from} <span className="text-ink-500">→</span>{" "}
              <span className="font-semibold text-ink-700">{row.to}</span>
            </span>
            <span className="shrink-0 rounded-full bg-mist px-1.5 py-0.5 text-xs font-semibold text-ink-500">
              {row.role}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
