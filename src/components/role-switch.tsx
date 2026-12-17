"use client";

import { motion } from "framer-motion";

import type { Viewer } from "@/lib/client";
import { snap } from "@/components/motion";

/**
 * The signed-in-as control. Above 480px it is a pill row that keeps the role
 * word next to the name; below that it becomes a labelled select, so the role
 * is never dropped.
 */
export function RoleSwitch({
  users,
  viewer,
  onChange,
}: {
  users: Viewer[];
  viewer: Viewer | null;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <div className="hidden min-w-0 items-center gap-2 sm:flex sm:gap-3">
        <span className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-ink-500 sm:block">
          Acting as
        </span>
        <div className="relative flex h-9 shrink-0 items-center rounded-full border border-line bg-paper/80 p-1 shadow-soft backdrop-blur">
          {users.map((user) => {
            const active = viewer?.id === user.id;
            return (
              <button
                key={user.id}
                type="button"
                onClick={() => onChange(user.id)}
                className="relative rounded-full px-3 py-1.5 text-sm font-semibold"
                aria-pressed={active}
              >
                {active ? (
                  <motion.span
                    layoutId="role-pill"
                    transition={snap}
                    className="absolute inset-0 rounded-full bg-ink-900"
                  />
                ) : null}
                <span className={`relative z-10 flex items-center gap-1.5 ${active ? "text-white" : "text-ink-600"}`}>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? "bg-ember-400" : "bg-ink-400"}`}
                    aria-hidden
                  />
                  {user.name.split(" ")[0]}
                  <span className={active ? "text-white/70" : "text-ink-500"}>{user.role}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex min-w-0 items-center gap-2 sm:hidden">
        <span className="sr-only">Acting as</span>
        <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-ink-500">Acting as</span>
        <select
          value={viewer?.id ?? ""}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 min-w-0 max-w-[11.5rem] truncate rounded-full border border-line bg-paper px-3 text-sm font-semibold text-ink-900 shadow-soft"
        >
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name.split(" ")[0]} · {user.role}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
