"use client";

import { motion, type HTMLMotionProps } from "framer-motion";

import { snap } from "@/components/motion";

type Variant = "primary" | "outline" | "ghost" | "success" | "danger";

const STYLES: Record<Variant, string> = {
  primary:
    "bg-ember-500 text-white shadow-[0_10px_24px_-12px_rgba(249,115,22,0.95)] hover:bg-ember-600 active:bg-ember-700",
  outline: "border border-line bg-paper text-ink-700 hover:border-ember-200 hover:bg-mist hover:text-ink-900",
  ghost: "text-ink-500 hover:bg-mist hover:text-ink-900",
  success: "bg-[#0B6042] text-white hover:bg-[#0A543A]",
  danger: "bg-[#96122F] text-white hover:bg-[#820F29]",
};

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: "sm" | "md";
  children: React.ReactNode;
}

export function Button({ variant = "primary", size = "md", className = "", children, ...rest }: ButtonProps) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.965, y: 0 }}
      transition={snap}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-500 ${
        size === "sm" ? "px-3.5 py-1.5 text-[0.78rem]" : "px-5 py-2.5 text-[0.86rem]"
      } ${STYLES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[0.8rem] font-semibold text-ink-700">{label}</span>
        {hint ? <span className="text-[0.7rem] tabular-nums text-ink-400">{hint}</span> : null}
      </span>
      {children}
      <motion.span
        initial={false}
        animate={{ height: error ? "auto" : 0, opacity: error ? 1 : 0 }}
        transition={snap}
        className="block overflow-hidden text-[0.74rem] font-medium text-[#96122F]"
      >
        <span className="block pt-1.5">{error}</span>
      </motion.span>
    </label>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function Key({ children }: { children: React.ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}
