"use client";

import { motion } from "framer-motion";

import { RoleSwitch } from "@/components/role-switch";
import type { Viewer } from "@/lib/client";
import { snap } from "@/components/motion";

export function BrandHeader({
  users,
  viewer,
  onChange,
}: {
  users: Viewer[];
  viewer: Viewer | null;
  onChange: (id: string) => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[86rem] items-center justify-between gap-3 px-3 py-3 sm:px-6 sm:py-3.5 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={snap}
          className="flex items-center gap-3"
        >
          <motion.span
            whileHover={{ rotate: -8, scale: 1.06 }}
            transition={snap}
            className="grid h-9 w-9 place-items-center rounded-[0.7rem] bg-ember-500 text-white shadow-[0_8px_18px_-8px_rgba(249,115,22,0.9)]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M5 7h9M5 12h14M5 17h6" strokeLinecap="round" />
            </svg>
          </motion.span>
          <span className="hidden whitespace-nowrap leading-tight min-[380px]:block">
            <span className="block text-sm font-extrabold tracking-tight text-ink-900 sm:text-base">
              Request Desk
            </span>
            <span className="hidden text-xs font-medium text-ink-500 sm:block">
              Creator and reviewer workflow
            </span>
          </span>
        </motion.div>

        <RoleSwitch users={users} viewer={viewer} onChange={onChange} />
      </div>
    </header>
  );
}
