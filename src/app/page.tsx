"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/alert";
import { Ambient } from "@/components/ambient";
import { BrandHeader } from "@/components/brand-header";
import { Composer } from "@/components/composer";
import { RequestDetail } from "@/components/request-detail";
import { RequestList } from "@/components/request-list";
import { StatStrip, type Filter } from "@/components/stat-strip";
import { glide, snap, staggerParent } from "@/components/motion";
import { Button } from "@/components/ui";
import {
  ApiError,
  apiFetch,
  type Action,
  type RequestRecord,
  type Summary,
  type Viewer,
} from "@/lib/client";

const STORAGE_KEY = "request-desk:viewer";

export default function RequestDeskPage() {
  const [users, setUsers] = useState<Viewer[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestRecord[] | null>(null);
  const [filter, setFilter] = useState<Filter>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Action | null>(null);
  const [actionError, setActionError] = useState<{ code?: string; message: string } | null>(null);
  const [isDesktop, setIsDesktop] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const selected = useMemo(
    () => requests?.find((record) => record.id === selectedId) ?? null,
    [requests, selectedId],
  );

  useEffect(() => {
    if (!visible.length) return;
    if (visible.some((record) => record.id === selectedId)) return;
    setSelectedId(visible[0].id);
  }, [visible, selectedId]);

  function switchViewer(id: string) {
    window.localStorage.setItem(STORAGE_KEY, id);
    setViewerId(id);
    setRequests(null);
    setComposing(false);
    setActionError(null);
    setSelectedId(null);
  }

  function upsert(record: RequestRecord) {
    setRequests((current) => {
      if (!current) return [record];
      const exists = current.some((item) => item.id === record.id);
      return exists ? current.map((item) => (item.id === record.id ? record : item)) : [record, ...current];
    });
  }

  async function runAction(action: Action, comment: string) {
    if (!viewer || !selected) return;

    setBusy(action);
    setActionError(null);

    try {
      const data = await apiFetch<{ request: RequestRecord }>(`/api/requests/${selected.id}/${action}`, {
        userId: viewer.id,
        method: "POST",
        body: action === "approve" || action === "reject" ? { comment } : undefined,
      });

      upsert(data.request);
    } catch (cause) {
      if (cause instanceof ApiError) {
        setActionError({ code: cause.code, message: cause.message });
      } else {
        setActionError({ message: cause instanceof Error ? cause.message : "The action failed." });
      }
    } finally {
      setBusy(null);
    }
  }

  function handleCreated(record: RequestRecord) {
    upsert(record);
    setSelectedId(record.id);
    setComposing(false);
    setFilter("All");
    setMobileOpen(true);
  }

  const panel = composing ? (
    viewer ? (
      <Composer key="composer" viewer={viewer} onCreated={handleCreated} onCancel={() => setComposing(false)} />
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
  ) : (
    <EmptyPanel key="empty" />
  );

  return (
    <div className="relative min-h-screen">
      <Ambient />
      <BrandHeader users={users} viewer={viewer} onChange={switchViewer} />

      <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
        <motion.section
          variants={staggerParent}
          initial="hidden"
          animate="show"
          className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <motion.p
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              className="micro"
            >
              Request workflow
            </motion.p>
            <motion.h1
              variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }}
              transition={glide}
              className="mt-3 max-w-xl font-display text-[2.7rem] leading-[1.02] tracking-tight text-ink-900 sm:text-[3.6rem]"
            >
              Requests that <span className="italic text-ember-500">move</span>.
            </motion.h1>
            <motion.p
              variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
              className="mt-4 max-w-lg text-[0.92rem] leading-relaxed text-ink-500"
            >
              Create a draft, submit it for review, and let a reviewer decide. Roles and status transitions are
              enforced on the server, so the screen can only offer what is actually allowed.
            </motion.p>
          </div>

        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...glide, delay: 0.1 }}
          className="mt-9"
        >
          <StatStrip summary={summary} filter={filter} onFilter={setFilter} />
        </motion.section>

        {loadError ? (
          <div className="mt-6">
            <Alert tone="error" message={loadError} />
          </div>
        ) : null}

        <section className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:items-start">
          <div>
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <p className="micro">
                {viewer?.role === "Reviewer" ? "Every request" : "My requests"}
                {filter !== "All" ? ` · ${filter}` : ""}
              </p>
              {viewer?.role === "Creator" ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setComposing(true);
                    setMobileOpen(true);
                  }}
                >
                  <span className="text-base leading-none">+</span> New request
                </Button>
              ) : (
                <span className="text-[0.7rem] font-medium text-ink-300">
                  {requests ? `${visible.length} shown` : "loading"}
                </span>
              )}
            </div>

            <RequestList
              requests={visible}
              selectedId={selectedId}
              onSelect={(id) => {
                setComposing(false);
                setSelectedId(id);
                setMobileOpen(true);
              }}
              loading={loading && !requests}
            />
          </div>

          {isDesktop ? (
            <div className="lg:sticky lg:top-24">
              <AnimatePresence mode="wait" initial={false}>
                {panel}
              </AnimatePresence>
            </div>
          ) : null}
        </section>

        <footer className="mt-14 flex flex-col gap-1 border-t border-line pt-5 text-[0.7rem] text-ink-300 sm:flex-row sm:items-center sm:justify-between">
          <span>One screen. Next.js App Router · TypeScript · Zod · Postgres.</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-ember-400" aria-hidden />
            Status changes are checked on the server, every time
          </span>
        </footer>
      </main>

      <AnimatePresence>
        {!isDesktop && mobileOpen && (composing || selected) ? (
          <motion.div
            className="fixed inset-0 z-40 flex items-end bg-ink-900/30 backdrop-blur-sm"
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
              className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-paper p-3 shadow-lift"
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

function EmptyPanel() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={glide}
      className="surface flex flex-col items-center justify-center gap-3 px-8 py-20 text-center"
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ember-50 text-ember-500">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 12h16M12 4v16" strokeLinecap="round" />
        </svg>
      </span>
      <p className="text-sm font-bold text-ink-900">Pick a request</p>
      <p className="max-w-[18rem] text-[0.82rem] leading-relaxed text-ink-400">
        Select one from the list to see its history and the actions available to you.
      </p>
    </motion.div>
  );
}
