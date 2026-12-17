"use client";

import { AnimatePresence, motion } from "framer-motion";

import { snap } from "@/components/motion";

export function Alert({
  tone,
  message,
  code,
}: {
  tone: "error" | "success" | "info";
  message: string;
  code?: string;
}) {
  const palette = {
    error: "border-[#F6C9D2] bg-[#FDF1F3] text-[#8A1029]",
    success: "border-[#BFE8D4] bg-[#EFFAF4] text-[#0A5B3D]",
    info: "border-line bg-mist text-ink-700",
  } as const;

  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={message}
        initial={{ opacity: 0, y: -6, height: 0 }}
        animate={{ opacity: 1, y: 0, height: "auto" }}
        exit={{ opacity: 0, y: -6, height: 0 }}
        transition={snap}
        className="overflow-hidden"
      >
        <div className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[0.8rem] ${palette[tone]}`}>
          {code ? (
            <span className="mt-0.5 rounded-md bg-white/70 px-1.5 py-0.5 font-mono text-[0.6rem] font-bold uppercase tracking-wide">
              {code}
            </span>
          ) : null}
          <span className="leading-relaxed">{message}</span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
