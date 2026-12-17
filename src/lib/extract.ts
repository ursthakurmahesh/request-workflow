/**
 * Keyless fallback extractor.
 *
 * The deployed demo runs without an LLM key, so this turns a pasted note into
 * the same structured draft the model returns: title, description, priority,
 * category, who asked and when it is due. It is deterministic and rule-based on
 * purpose - every field is traceable to a phrase in the note, and the UI labels
 * the result honestly as the demo extractor.
 */

export type Priority = "Low" | "Medium" | "High";
export type Category = "Access" | "Data" | "Infrastructure" | "Reporting" | "Process";

export const PRIORITIES: Priority[] = ["Low", "Medium", "High"];
export const CATEGORIES: Category[] = ["Access", "Data", "Infrastructure", "Reporting", "Process"];

export interface ExtractedDraft {
  title: string;
  description: string;
  priority: Priority;
  category: Category;
  requestedBy?: string;
  dueDate?: string;
}

const LEAD_IN =
  /^(?:hi|hey|hello|team|all|folks|quick one|quick note|small ask|fyi)[\s,:!.-]+/i;
const REQUEST_FRAME =
  /^(?:please|pls|kindly|could you|can you|would you|we need to|we need|i need to|i need|need to|need|let'?s|can we|we should)\s+/i;

// "Priya needs the finance export" -> "the finance export": strip a named asker
// and the verb that introduces the ask.
const NAMED_ASK =
  /^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:needs|need|wants|want|asked for|asked|requested|would like|is asking for)\s+/;

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function sentences(text: string): string[] {
  return tidy(text)
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function trimToWord(text: string, limit: number): string {
  if (text.length <= limit) return text;

  const cut = text.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function makeTitle(note: string): string {
  const [first = ""] = sentences(note);
  let title = first.replace(LEAD_IN, "").replace(NAMED_ASK, "").replace(REQUEST_FRAME, "").trim();
  title = title.replace(/^(?:the|a|an)\s+/i, "");
  if (title.length > 64) {
    const head = title.split(/[,;:]\s/)[0];
    if (head.length >= 24) title = head;
  }
  if (title.length > 96) title = title.slice(0, 96).replace(/\s+\S*$/, "") + "…";
  title = title.charAt(0).toUpperCase() + title.slice(1);

  if (title.length < 3) {
    title = tidy(note);
  }

  title = title.replace(/[.;,:\s]+$/, "");
  title = trimToWord(title, 92).replace(/…$/, "");
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return title.length >= 3 ? title : "Untitled request";
}

function detectPriority(note: string): Priority {
  if (/\b(urgent|asap|critical|blocker|blocking|outage|sev1|p0|p1|immediately|right away|today|broken)\b/i.test(note)) {
    return "High";
  }

  if (/\b(nice to have|whenever|no rush|low priority|someday|minor|eventually|not urgent)\b/i.test(note)) {
    return "Low";
  }

  return "Medium";
}

function detectCategory(note: string): Category {
  if (/\b(sso|single sign-on|login|sign in|password|access|permission|permissions|role|roles|auth|account|onboard)\b/i.test(note)) {
    return "Access";
  }

  if (/\b(export|csv|xlsx|report|reporting|dashboard|analytics|metric|metrics|chart|pdf)\b/i.test(note)) {
    return "Reporting";
  }

  if (/\b(database|migration|migrate|schema|backup|restore|query|index|table|postgres|data)\b/i.test(note)) {
    return "Data";
  }

  if (/\b(deploy|deployment|pipeline|server|queue|cron|job|worker|infra|latency|monitor|monitoring|logs?|sentry|uptime)\b/i.test(note)) {
    return "Infrastructure";
  }

  return "Process";
}

function detectRequestedBy(note: string): string | undefined {
  const patterns = [
    /\b(?:asked by|requested by|raised by|from)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:asked|requested|wants|needs|flagged|reported)\b/,
    /@([A-Za-z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
  ];

  const blocked = new Set(["Please", "We", "I", "The", "A", "An", "This", "That", "It", "They", "He", "She"]);

  for (const pattern of patterns) {
    const match = note.match(pattern);
    const name = match?.[1]?.trim();
    if (name && !blocked.has(name)) return name;
  }

  return undefined;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function detectDueDate(note: string, now: Date): string | undefined {
  const lower = note.toLowerCase();

  if (/\btoday\b|\bend of day\b|\beod\b/.test(lower)) return isoDate(now);
  if (/\btomorrow\b/.test(lower)) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + 1);
    return isoDate(date);
  }

  const iso = note.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const dayFirst = lower.match(/\b(?:by|before|due|on)\s+(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)/);
  if (dayFirst) {
    const month = MONTHS.indexOf(dayFirst[2]);
    if (month >= 0) return isoDate(new Date(Date.UTC(now.getUTCFullYear(), month, Number(dayFirst[1]))));
  }

  const monthFirst = lower.match(/\b(?:by|before|due|on)\s+([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (monthFirst) {
    const month = MONTHS.indexOf(monthFirst[1]);
    if (month >= 0) return isoDate(new Date(Date.UTC(now.getUTCFullYear(), month, Number(monthFirst[2]))));
  }

  const weekday = lower.match(/\b(?:by|before|due|on|next)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (weekday) {
    const target = WEEKDAYS.indexOf(weekday[1]);
    const date = new Date(now);
    const delta = (target - date.getUTCDay() + 7) % 7 || 7;
    date.setUTCDate(date.getUTCDate() + delta);
    return isoDate(date);
  }

  const relative = lower.match(/\bin\s+(\d{1,2})\s+(day|days|week|weeks)\b/);
  if (relative) {
    const amount = Number(relative[1]) * (relative[2].startsWith("week") ? 7 : 1);
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + amount);
    return isoDate(date);
  }

  if (/\bnext week\b/.test(lower)) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + 7);
    return isoDate(date);
  }

  return undefined;
}

export function extractWithRules(text: string, now: Date = new Date()): ExtractedDraft {
  const note = tidy(text);
  const description = trimToWord(note, 2000);

  const draft: ExtractedDraft = {
    title: makeTitle(note),
    description: description.length >= 10 ? description : `${note} (details to follow)`.trim(),
    priority: detectPriority(note),
    category: detectCategory(note),
  };

  const requestedBy = detectRequestedBy(note);
  if (requestedBy) draft.requestedBy = requestedBy;

  const dueDate = detectDueDate(note, now);
  if (dueDate) draft.dueDate = dueDate;

  return draft;
}
