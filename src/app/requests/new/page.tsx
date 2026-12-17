"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/alert";
import { useSession } from "@/components/session";
import { ApiError, apiFetch, type RequestRecord } from "@/lib/client";

export default function NewRequestPage() {
  const router = useRouter();
  const { viewer, loading } = useSession();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitAfterCreate, setSubmitAfterCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{
    code?: string;
    message: string;
    fields?: Record<string, string>;
  } | null>(null);

  const [note, setNote] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  if (loading) {
    return <p className="py-10 text-center text-sm text-slate-500">Loading…</p>;
  }

  if (viewer && viewer.role !== "Creator") {
    return (
      <div className="space-y-4">
        <BackLink />
        <Alert
          tone="info"
          message="Only a Creator can create requests. Switch to Mahesh or Arun in the header to use this form. Calling the API as a reviewer returns 403 with code FORBIDDEN."
        />
      </div>
    );
  }

  async function handleExtract() {
    if (!viewer) return;

    setExtracting(true);
    setExtractError(null);

    try {
      const data = await apiFetch<{ draft: { title: string; description: string } }>(
        "/api/requests/parse",
        { userId: viewer.id, method: "POST", body: { text: note } },
      );

      setTitle(data.draft.title);
      setDescription(data.draft.description);
    } catch (cause) {
      setExtractError(cause instanceof Error ? cause.message : "Extraction failed.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!viewer) return;

    setSaving(true);
    setError(null);

    try {
      const created = await apiFetch<{ request: RequestRecord }>("/api/requests", {
        userId: viewer.id,
        method: "POST",
        body: { title, description },
      });

      if (submitAfterCreate) {
        await apiFetch(`/api/requests/${created.request.id}/submit`, {
          userId: viewer.id,
          method: "POST",
        });
      }

      router.push(`/requests/${created.request.id}`);
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError({
          code: cause.code,
          message: cause.message,
          fields: (cause.details as Record<string, string> | undefined) ?? undefined,
        });
      } else {
        setError({
          message: cause instanceof Error ? cause.message : "Could not create the request.",
        });
      }
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <BackLink />

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">New request</h1>
        <p className="mt-1 text-sm text-slate-600">
          Drafts are private to you until you submit them. Everything is validated on the server with Zod,
          and the status always starts at Draft.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            className="input"
            value={title}
            maxLength={120}
            placeholder="Short, specific summary of the change"
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={Boolean(error?.fields?.title)}
          />
          <div className="flex items-center justify-between">
            <p className="hint">3 to 120 characters.</p>
            <p className="hint">{title.trim().length}/120</p>
          </div>
          {error?.fields?.title ? (
            <p className="mt-1 text-xs text-rose-600">{error.fields.title}</p>
          ) : null}
        </div>

        <div>
          <label className="label" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            className="input min-h-[10rem] resize-y"
            value={description}
            maxLength={2000}
            placeholder="What needs to change, for whom, and anything the reviewer needs to know."
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={Boolean(error?.fields?.description)}
          />
          <div className="flex items-center justify-between">
            <p className="hint">10 to 2000 characters.</p>
            <p className="hint">{description.trim().length}/2000</p>
          </div>
          {error?.fields?.description ? (
            <p className="mt-1 text-xs text-rose-600">{error.fields.description}</p>
          ) : null}
        </div>

        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-slate-300"
            checked={submitAfterCreate}
            onChange={(event) => setSubmitAfterCreate(event.target.checked)}
          />
          <span>
            Submit for review immediately
            <span className="block text-xs text-slate-500">
              Creates the draft, then runs the Draft to Submitted transition.
            </span>
          </span>
        </label>

        {error ? <Alert tone="error" code={error.code} message={error.message} /> : null}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Link href="/" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving…" : submitAfterCreate ? "Create and submit" : "Create draft"}
          </button>
        </div>
      </form>

      <section className="card space-y-3 p-5 sm:p-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Fill from a note (optional)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste a message or a rough note and the API asks Gemini for a structured title and description,
            then validates the answer with the same schema the form uses. Nothing is saved until you create
            the draft.
          </p>
        </div>

        <textarea
          className="input min-h-[6rem] resize-y"
          value={note}
          maxLength={2000}
          placeholder="e.g. finance wants the monthly export as csv and xlsx with the same columns as the pdf, header row, unformatted numbers"
          onChange={(event) => setNote(event.target.value)}
        />

        {extractError ? <Alert tone="error" message={extractError} /> : null}

        <div className="flex justify-end">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleExtract}
            disabled={extracting || note.trim().length < 10}
          >
            {extracting ? "Extracting…" : "Extract fields"}
          </button>
        </div>
      </section>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/" className="text-sm font-medium text-slate-500 hover:text-slate-900">
      &larr; Back to requests
    </Link>
  );
}
