"use client";

import { motion } from "framer-motion";

import type { Viewer } from "@/lib/client";
import { snap } from "@/components/motion";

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
    <div className="flex h-9 min-w-0 items-center gap-2 sm:gap-3">
      <span className="hidden text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink-400 sm:block">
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
              className="relative rounded-full px-2 py-1.5 text-[0.72rem] font-semibold sm:px-3.5 sm:text-[0.78rem]"
              aria-pressed={active}
            >
              {active ? (
                <motion.span
                  layoutId="role-pill"
                  transition={snap}
                  className="absolute inset-0 rounded-full bg-ink-900"
                />
              ) : null}
              <span className={`relative z-10 flex items-center gap-1.5 ${active ? "text-white" : "text-ink-500"}`}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${active ? "bg-ember-400" : "bg-ink-300"}`}
                  aria-hidden
                />
                {user.name.split(" ")[0]}
                <span className={`hidden sm:inline ${active ? "text-white/60" : "text-ink-300"}`}>
                  {user.role}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
