"use client";

import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { snap } from "@/components/motion";

export type ToastTone = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastInput {
  tone: ToastTone;
  message: string;
  detail?: string;
  action?: ToastAction;
  /** milliseconds; 0 keeps it until dismissed */
  duration?: number;
}

interface Toast extends ToastInput {
  id: number;
}

interface ToastApi {
  push: (toast: ToastInput) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE: Record<ToastTone, { bg: string; fg: string; border: string; icon: string }> = {
  success: { bg: "#0F1A15", fg: "#EAF7F0", border: "rgba(255,255,255,0.12)", icon: "#4ADE80" },
  error: { bg: "#1D0E12", fg: "#FCE8EC", border: "rgba(255,255,255,0.12)", icon: "#FB7185" },
  info: { bg: "#17120F", fg: "#F4ECE5", border: "rgba(255,255,255,0.12)", icon: "#FFBE80" },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (input: ToastInput) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { ...input, id }]);
      const duration = input.duration ?? 5200;
      if (duration > 0) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
      }
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(() => ({ push, dismiss }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const tone = TONE[toast.tone];
            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
                transition={snap}
                role="status"
                aria-live="polite"
                style={{ backgroundColor: tone.bg, color: tone.fg, borderColor: tone.border }}
                className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lift"
              >
                <span
                  aria-hidden
                  className="mt-[0.3rem] h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tone.icon }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.82rem] font-semibold leading-snug">{toast.message}</p>
                  {toast.detail ? (
                    <p className="mt-0.5 text-[0.72rem] leading-relaxed opacity-70">{toast.detail}</p>
                  ) : null}
                  {toast.action ? (
                    <button
                      type="button"
                      onClick={() => {
                        toast.action?.onAction();
                        dismiss(toast.id);
                      }}
                      className="mt-2 rounded-md px-2 py-1 text-[0.72rem] font-semibold text-white/90 underline decoration-white/30 underline-offset-2 transition-colors hover:bg-white/10 hover:decoration-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      {toast.action.label}
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss"
                  className="rounded-md p-1 opacity-50 transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside ToastProvider");
  return api;
}
