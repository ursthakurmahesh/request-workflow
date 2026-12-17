"use client";

import { motion, type HTMLMotionProps } from "framer-motion";

import { snap } from "@/components/motion";

type Variant = "primary" | "outline" | "ghost" | "success" | "danger";

const STYLES: Record<Variant, string> = {
  primary:
    "bg-ember-500 text-white shadow-[0_10px_24px_-12px_rgba(249,115,22,0.9)] hover:bg-ember-600",
  outline: "border border-line bg-paper text-ink-700 hover:border-ember-200 hover:text-ink-900",
  ghost: "text-ink-500 hover:bg-mist hover:text-ink-900",
  success: "bg-[#0C6B49] text-white hover:bg-[#0A5B3D]",
  danger: "bg-[#A01432] text-white hover:bg-[#8A1029]",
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
      whileTap={{ scale: 0.975, y: 0 }}
      transition={snap}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm" ? "px-4 py-2 text-[0.82rem]" : "px-5 py-2.5 text-sm"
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
      <span className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[0.82rem] font-semibold text-ink-700">{label}</span>
        {hint ? <span className="text-[0.7rem] text-ink-300">{hint}</span> : null}
      </span>
      {children}
      <motion.span
        initial={false}
        animate={{ height: error ? "auto" : 0, opacity: error ? 1 : 0 }}
        className="block overflow-hidden text-[0.75rem] font-medium text-[#A01432]"
      >
        <span className="pt-1.5">{error}</span>
      </motion.span>
    </label>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}
