"use client";

import Link from "next/link";

import { useSession } from "@/components/session";

export function SiteHeader() {
  const { users, viewer, setViewerId, loading } = useSession();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">
            RD
          </span>
          <span>
            <span className="block text-sm font-semibold leading-tight text-slate-900">Request Desk</span>
            <span className="block text-xs leading-tight text-slate-500">
              Creator and reviewer workflow
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <label htmlFor="viewer" className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Acting as
          </label>
          <select
            id="viewer"
            className="input w-auto min-w-[12rem] py-1.5"
            value={viewer?.id ?? ""}
            disabled={loading || users.length === 0}
            onChange={(event) => setViewerId(event.target.value)}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.role})
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
