import type { RequestAction, RequestStatus, Role } from "@/lib/workflow";

export type Priority = "Low" | "Medium" | "High";
export type Category = "Access" | "Data" | "Infrastructure" | "Reporting" | "Process";

export const PRIORITIES: Priority[] = ["Low", "Medium", "High"];
export const CATEGORIES: Category[] = ["Access", "Data", "Infrastructure", "Reporting", "Process"];

export type HistoryAction = "created" | RequestAction;

export interface HistoryEntry {
  id: string;
  action: HistoryAction;
  from: RequestStatus | null;
  to: RequestStatus;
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
  status: RequestStatus;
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
}

export interface RequestListFilter {
  createdBy?: string;
  status?: RequestStatus;
}

export interface RequestStore {
  /** Backing store name, surfaced in the health endpoint. */
  readonly driver: "memory" | "postgres";
  list(filter?: RequestListFilter): Promise<RequestRecord[]>;
  findById(id: string): Promise<RequestRecord | null>;
  create(record: RequestRecord): Promise<RequestRecord>;
  save(record: RequestRecord): Promise<RequestRecord>;
  count(): Promise<number>;
}
