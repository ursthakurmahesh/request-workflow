export type Role = "Creator" | "Reviewer";

export type Status = "Draft" | "Submitted" | "Approved" | "Rejected" | "Cancelled";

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

export interface ExtractResult {
  draft: ExtractedDraft;
  mode: "gemini" | "demo";
  model: string;
}

export interface Metrics {
  waiting: number;
  medianWaitHours: number;
  oldestWaitHours: number;
  approvedThisWeek: number;
  rejectionRate: number;
  decided: number;
}

export type Action = "submit" | "approve" | "reject" | "cancel" | "undo";

export interface Viewer {
  id: string;
  name: string;
  role: Role;
  email?: string;
}

export interface HistoryEntry {
  id: string;
  action: "created" | Action;
  from: Status | null;
  to: Status;
  actorId: string;
  actorName: string;
  actorRole: Role;
  comment?: string;
  at: string;
}

export interface RequestRecord {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  category: Category;
  requestedBy?: string;
  dueDate?: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  reviewerId?: string;
  reviewerName?: string;
  reviewComment?: string;
  decidedAt?: string;
  history: HistoryEntry[];
  availableActions?: Action[];
}

export interface Summary {
  total: number;
  Draft: number;
  Submitted: number;
  Approved: number;
  Rejected: number;
  Cancelled: number;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

interface FetchOptions {
  userId: string;
  method?: "GET" | "POST";
  body?: unknown;
}

export async function apiFetch<T>(path: string, { userId, method = "GET", body }: FetchOptions): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      "content-type": "application/json",
      "x-user-id": userId,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const error = (payload as { error?: ApiErrorPayload } | null)?.error ?? {
      code: "INTERNAL_ERROR",
      message: `Request failed with status ${response.status}.`,
    };

    throw new ApiError(response.status, error);
  }

  return payload as T;
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const diffSeconds = Math.round((then - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60],
    ["hour", 60],
    ["day", 24],
    ["week", 7],
    ["month", 4.35],
    ["year", 12],
  ];

  let value = diffSeconds / 60;
  let unit: Intl.RelativeTimeFormatUnit = "minute";

  for (const [nextUnit, divisor] of steps) {
    unit = nextUnit;
    if (Math.abs(value) < divisor) break;
    value = value / divisor;
  }

  return formatter.format(Math.round(value), unit);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}
