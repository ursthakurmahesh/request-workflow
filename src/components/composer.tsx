"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/alert";
import { riseIn, snap } from "@/components/motion";
import { Button, Field, Key } from "@/components/ui";
import {
  ApiError,
  apiFetch,
  CATEGORIES,
  PRIORITIES,
  type Category,
  type ExtractResult,
  type Priority,
  type RequestRecord,
  type Viewer,
} from "@/lib/client";

export function Composer({
  viewer,
  initialNote = "",
  onCreated,
  onCancel,
}: {
  viewer: Viewer;
  initialNote?: string;
  onCreated: (record: RequestRecord, submitted: boolean) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState(initialNote);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [category, setCategory] = useState<Category>("Process");
  const [requestedBy, setRequestedBy] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [extraction, setExtraction] = useState<ExtractResult | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [pending, setPending] = useState<"draft" | "submit" | null>(null);
  const [error, setError] = useState<{ code?: string; message: string; fields?: Record<string, string> } | null>(
    null,
  );
  const inFlight = useRef(false);

  async function extract(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 10 || inFlight.current) return;

    inFlight.current = true;
    setExtracting(true);
    setExtractError(null);

    try {
      const result = await apiFetch<ExtractResult>("/api/requests/parse", {
        userId: viewer.id,
        method: "POST",
        body: { text: trimmed },
      });

      setTitle(result.draft.title);
      setDescription(result.draft.description);
      setPriority(result.draft.priority);
      setCategory(result.draft.category);
      setRequestedBy(result.draft.requestedBy ?? "");
      setDueDate(result.draft.dueDate ?? "");
      setExtraction(result);
    } catch (cause) {
      setExtractError(cause instanceof Error ? cause.message : "Could not read that note.");
    } finally {
      inFlight.current = false;
      setExtracting(false);
    }
  }

  useEffect(() => {
    if (initialNote.trim().length >= 10) void extract(initialNote);
    // Runs once for the note handed in from the front door.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(andSubmit: boolean) {
    if (pending) return;

    setPending(andSubmit ? "submit" : "draft");
    setError(null);

    try {
      const created = await apiFetch<{ request: RequestRecord }>("/api/requests", {
        userId: viewer.id,
        method: "POST",
        body: {
          title,
          description,
          priority,
          category,
          requestedBy: requestedBy.trim() || undefined,
          dueDate: dueDate || undefined,
        },
      });

      let record = created.request;

      if (andSubmit) {
        const submitted = await apiFetch<{ request: RequestRecord }>(`/api/requests/${record.id}/submit`, {
          userId: viewer.id,
          method: "POST",
        });
        record = submitted.request;
      }

      onCreated(record, andSubmit);
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError({
          code: cause.code,
          message: cause.message,
          fields: (cause.details as Record<string, string> | undefined) ?? undefined,
        });
      } else {
        setError({ message: cause instanceof Error ? cause.message : "Could not save the request." });
      }
      setPending(null);
    }
  }

  return (
    <motion.div
      variants={riseIn}
      initial="hidden"
      animate="show"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void create(true);
        }
      }}
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-line bg-paper shadow-soft"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 pb-4 pt-4">
          <div>
            <p className="micro">New request</p>
            <h2 className="mt-1 font-display text-xl leading-none text-ink-900">Draft something clear</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
              Paste a note and the fields fill themselves, or type it out. Drafts stay private to you.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-ink-500 transition-colors hover:bg-mist hover:text-ink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-500"
            aria-label="Close composer"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="rounded-[14px] border border-line bg-mist/70 p-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-ink-700">Paste a note</span>
              <span className="text-xs text-ink-500">
                {extraction?.mode === "gemini" ? "Read by Gemini" : "Read by the demo extractor"}
              </span>
            </div>
            <textarea
              className="field mt-2 min-h-[4.5rem] resize-y bg-paper leading-relaxed"
              value={note}
              maxLength={2000}
              placeholder="e.g. Priya needs the finance export in CSV and XLSX before Friday, it is blocking the month-end close."
              onChange={(event) => setNote(event.target.value)}
              onPaste={(event) => {
                const pasted = event.clipboardData.getData("text");
                if (pasted.trim().length >= 10) {
                  const next = `${event.currentTarget.value}${pasted}`.trim();
                  setNote(next);
                  void extract(next);
                }
              }}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => void extract(note)}
                disabled={extracting || note.trim().length < 10}
              >
                {extracting ? "Reading…" : "Extract fields"}
              </Button>
              <span className="text-xs text-ink-500">
                Paste and it runs on its own. Everything stays editable below.
              </span>
            </div>
            {extractError ? (
              <p className="mt-2 text-xs font-medium text-[#96122F]">{extractError}</p>
            ) : null}
          </div>

          {extraction ? (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={snap}
              className="flex flex-wrap items-center gap-2 rounded-[14px] border border-ember-200 bg-ember-50 px-3 py-2"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-ember-700">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Filled from your note
              </span>
              <span className="text-xs text-ink-600">
                {extraction.draft.priority} priority · {extraction.draft.category}
                {extraction.draft.dueDate ? ` · due ${extraction.draft.dueDate}` : ""}
                {extraction.mode === "demo" ? " · demo extractor, no API key on this deployment" : ""}
              </span>
            </motion.div>
          ) : null}

          <Field label="Title" hint={`${title.trim().length}/120`} error={error?.fields?.title}>
            <input
              className="field"
              value={title}
              maxLength={120}
              placeholder="e.g. Rotate the API signing keys"
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>

          <Field
            label="Description"
            hint={`${description.trim().length}/2000`}
            error={error?.fields?.description}
          >
            <textarea
              className="field min-h-[7rem] resize-y leading-relaxed"
              value={description}
              maxLength={2000}
              placeholder="What needs to change, for whom, and anything the reviewer should know."
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Priority">
              <select
                className="field h-11 py-0"
                value={priority}
                onChange={(event) => setPriority(event.target.value as Priority)}
              >
                {PRIORITIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Category">
              <select
                className="field h-11 py-0"
                value={category}
                onChange={(event) => setCategory(event.target.value as Category)}
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Requested by">
              <input
                className="field h-11"
                value={requestedBy}
                maxLength={80}
                placeholder="e.g. Priya Nair"
                onChange={(event) => setRequestedBy(event.target.value)}
              />
            </Field>
            <Field label="Due date">
              <input
                type="date"
                className="field h-11"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </Field>
          </div>

          {error ? <Alert tone="error" code={error.code} message={error.message} /> : null}
        </div>
      </div>

      <div className="border-t border-line bg-mist/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs text-ink-500">
            <Key>Ctrl</Key>
            <Key>Enter</Key>
            <span>submits</span>
          </p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onCancel} disabled={pending !== null}>
              Cancel
            </Button>
            <Button variant="outline" size="sm" onClick={() => void create(false)} disabled={pending !== null}>
              {pending === "draft" ? "Saving…" : "Save draft"}
            </Button>
            <Button size="sm" onClick={() => void create(true)} disabled={pending !== null}>
              {pending === "submit" ? "Submitting…" : "Create & submit"}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
