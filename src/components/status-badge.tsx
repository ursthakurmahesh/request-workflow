"use client";

import { motion } from "framer-motion";

import type { Status } from "@/lib/client";

const TONE: Record<Status, { bg: string; fg: string; dot: string; ring: string }> = {
  Draft: { bg: "#F6F1EB", fg: "#6B5B4F", dot: "#B8A899", ring: "rgba(26,21,18,0.06)" },
  Submitted: { bg: "#FFF1DC", fg: "#A34A00", dot: "#F97316", ring: "rgba(249,115,22,0.22)" },
  Approved: { bg: "#E9F7F0", fg: "#0C6B49", dot: "#10B981", ring: "rgba(16,185,129,0.22)" },
  Rejected: { bg: "#FDECEF", fg: "#A01432", dot: "#E11D48", ring: "rgba(225,29,72,0.2)" },
  Cancelled: { bg: "#F4F4F5", fg: "#52525B", dot: "#A1A1AA", ring: "rgba(26,21,18,0.06)" },
};

export function StatusBadge({ status, size = "md" }: { status: Status; size?: "sm" | "md" }) {
  const tone = TONE[status];
  const padding = size === "sm" ? "px-2.5 py-1 text-[0.7rem]" : "px-3 py-1.5 text-xs";

  return (
    <motion.span
      layout
      initial={false}
      animate={{ backgroundColor: tone.bg, color: tone.fg, boxShadow: `inset 0 0 0 1px ${tone.ring}` }}
      transition={{ duration: 0.28 }}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${padding}`}
    >
      <span className="relative flex h-1.5 w-1.5 items-center justify-center">
        <motion.span
          animate={{ backgroundColor: tone.dot }}
          transition={{ duration: 0.28 }}
          className="h-1.5 w-1.5 rounded-full"
        />
        {status === "Submitted" ? (
          <motion.span
            className="absolute inset-0 rounded-full"
            animate={{ scale: [1, 2.6, 1], opacity: [0.55, 0, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
            style={{ backgroundColor: tone.dot }}
          />
        ) : null}
      </span>
      {status}
    </motion.span>
  );
}

export const STATUS_TONE = TONE;
