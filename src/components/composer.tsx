"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { Alert } from "@/components/alert";
import { riseIn, snap } from "@/components/motion";
import { Button, Field, Key } from "@/components/ui";
import { ApiError, apiFetch, type RequestRecord, type Viewer } from "@/lib/client";

export function Composer({
  viewer,
  onCreated,
  onCancel,
}: {
  viewer: Viewer;
  onCreated: (record: RequestRecord, submitted: boolean) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState<"draft" | "submit" | null>(null);
  const [error, setError] = useState<{ code?: string; message: string; fields?: Record<string, string> } | null>(
    null,
  );

  async function create(andSubmit: boolean) {
    if (pending) return;

    setPending(andSubmit ? "submit" : "draft");
    setError(null);

    try {
      const created = await apiFetch<{ request: RequestRecord }>("/api/requests", {
        userId: viewer.id,
        method: "POST",
        body: { title, description },
      });

      let record = created.request;

      if (andSubmit) {
        const submitted = await apiFetch<{ request: RequestRecord }>(
          `/api/requests/${record.id}/submit`,
          { userId: viewer.id, method: "POST" },
        );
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
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-soft"
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 pb-4 pt-4">
          <div>
            <p className="micro">New request</p>
            <h2 className="mt-1 font-display text-[1.5rem] leading-none text-ink-900">Draft something clear</h2>
            <p className="mt-1.5 text-[0.78rem] leading-relaxed text-ink-500">
              Drafts stay private to you. Submitting moves it to the reviewer queue.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-1.5 text-ink-400 transition-colors hover:bg-mist hover:text-ink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-500"
            aria-label="Close composer"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <Field label="Title" hint={`${title.trim().length}/120`} error={error?.fields?.title}>
            <input
              className="field"
              value={title}
              maxLength={120}
              placeholder="Rotate the API signing keys"
              onChange={(event) => setTitle(event.target.value)}
              autoFocus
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

          {error ? <Alert tone="error" code={error.code} message={error.message} /> : null}
        </div>
      </div>

      <div className="border-t border-line bg-mist/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[0.68rem] text-ink-500">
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
