const STYLES = {
  error: "border-rose-200 bg-rose-50 text-rose-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-slate-200 bg-slate-50 text-slate-700",
} as const;

export function Alert({
  tone,
  message,
  code,
}: {
  tone: "error" | "success" | "info";
  message: string;
  code?: string;
}) {
  return (
    <div className={`rounded-lg border px-3.5 py-2.5 text-sm ${STYLES[tone]}`} role="status">
      {code ? (
        <span className="mr-2 rounded bg-white/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide">
          {code}
        </span>
      ) : null}
      {message}
    </div>
  );
}
