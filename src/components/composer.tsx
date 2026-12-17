"use client";

import { motion } from "framer-motion";
import { useState } from "react";

import { Alert } from "@/components/alert";
import { riseIn, snap } from "@/components/motion";
import { Button, Field } from "@/components/ui";
import { ApiError, apiFetch, type RequestRecord, type Viewer } from "@/lib/client";

export function Composer({
  viewer,
  onCreated,
  onCancel,
}: {
  viewer: Viewer;
  onCreated: (record: RequestRecord) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState<"draft" | "submit" | null>(null);
  const [error, setError] = useState<{ code?: string; message: string; fields?: Record<string, string> } | null>(
    null,
  );

  async function create(andSubmit: boolean) {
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

      onCreated(record);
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
    <motion.div variants={riseIn} initial="hidden" animate="show" exit="exit" className="surface overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <div>
          <p className="micro">New request</p>
          <h2 className="mt-1.5 font-display text-2xl leading-none text-ink-900">Draft something clear</h2>
          <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-500">
            Drafts stay private to you. Submitting moves it to the reviewer queue.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full p-2 text-ink-300 transition-colors hover:bg-mist hover:text-ink-700"
          aria-label="Close composer"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="space-y-4 px-6 py-5">
        <Field label="Title" hint={`${title.trim().length}/120`} error={error?.fields?.title}>
          <input
            className="field"
            value={title}
            maxLength={120}
            placeholder="Rotate the API signing keys"
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>

        <Field
          label="Description"
          hint={`${description.trim().length}/2000`}
          error={error?.fields?.description}
        >
          <textarea
            className="field min-h-[6.5rem] resize-y leading-relaxed"
            value={description}
            maxLength={2000}
            placeholder="What needs to change, for whom, and anything the reviewer should know."
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>

        {error ? <Alert tone="error" code={error.code} message={error.message} /> : null}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="hidden text-[0.72rem] leading-relaxed text-ink-400 xl:block">
            Validated on the server with Zod. The status always starts at Draft.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={onCancel} disabled={pending !== null}>
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => void create(false)}
              disabled={pending !== null}
              className="!border-ember-200 !text-ember-600 hover:!bg-ember-50 whitespace-nowrap"
            >
              {pending === "draft" ? "Saving…" : "Save draft"}
            </Button>
            <motion.span transition={snap}>
              <Button onClick={() => void create(true)} disabled={pending !== null}>
                {pending === "submit" ? "Submitting…" : "Create & submit"}
              </Button>
            </motion.span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
