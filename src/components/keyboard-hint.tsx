"use client";

import { Key } from "@/components/ui";

const HINTS: { keys: string[]; label: string }[] = [
  { keys: ["J", "K"], label: "move the queue" },
  { keys: ["Enter"], label: "open" },
  { keys: ["Esc"], label: "close" },
  { keys: ["Ctrl", "Enter"], label: "submit" },
];

export function KeyboardHint() {
  return (
    <div className="rounded-xl border border-line bg-paper/70 px-3.5 py-3">
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-400">Keyboard</p>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
        {HINTS.map((hint) => (
          <li key={hint.label} className="flex items-center gap-1.5 text-[0.72rem] text-ink-500">
            <span className="flex items-center gap-0.5">
              {hint.keys.map((key) => (
                <Key key={key}>{key}</Key>
              ))}
            </span>
            <span className="truncate">{hint.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
