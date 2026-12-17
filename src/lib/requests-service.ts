import { randomUUID } from "node:crypto";

import type { DemoUser } from "@/lib/auth";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { getStore } from "@/lib/store";
import type { HistoryEntry, RequestRecord } from "@/lib/store/types";
import { assertTransition, type RequestAction } from "@/lib/workflow";
import type { CreateRequestInput } from "@/lib/validation";

/**
 * Business logic for requests. Route handlers stay thin: they validate input,
 * resolve the caller, then call one function here. Every rule about who may do
 * what, and which status may follow which, lives below this line.
 */

function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export async function listRequests(
  user: DemoUser,
  filter: { status?: RequestRecord["status"] } = {},
): Promise<RequestRecord[]> {
  const store = getStore();

  // Creators only ever see their own requests; reviewers see the whole queue.
  return store.list({
    status: filter.status,
    createdBy: user.role === "Creator" ? user.id : undefined,
  });
}

export async function getRequest(user: DemoUser, id: string): Promise<RequestRecord> {
  const record = await getStore().findById(id);

  if (!record) {
    throw new NotFoundError(`No request with id "${id}".`);
  }

  if (user.role === "Creator" && record.createdBy !== user.id) {
    throw new ForbiddenError("A creator can only open their own requests.");
  }

  return record;
}

export async function createRequest(
  user: DemoUser,
  input: CreateRequestInput,
): Promise<RequestRecord> {
  if (user.role !== "Creator") {
    throw new ForbiddenError("Only a Creator can create requests.");
  }

  const now = new Date().toISOString();

  const record: RequestRecord = {
    id: newId("req"),
    title: input.title,
    description: input.description,
    status: "Draft",
    priority: input.priority ?? "Medium",
    category: input.category ?? "Process",
    requestedBy: input.requestedBy,
    dueDate: input.dueDate,
    createdBy: user.id,
    createdByName: user.name,
    createdAt: now,
    updatedAt: now,
    history: [
      {
        id: newId("evt"),
        action: "created",
        from: null,
        to: "Draft",
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        at: now,
      },
    ],
  };

  return getStore().create(record);
}

export async function transitionRequest(
  user: DemoUser,
  id: string,
  action: RequestAction,
  comment?: string,
): Promise<RequestRecord> {
  const store = getStore();
  const record = await store.findById(id);

  if (!record) {
    throw new NotFoundError(`No request with id "${id}".`);
  }

  // Ownership is checked before the workflow rules so a creator cannot even
  // probe the state of someone else's request.
  if (action === "submit" || action === "cancel") {
    if (record.createdBy !== user.id) {
      throw new ForbiddenError("Only the creator of a request can submit or cancel it.");
    }
  }

  const nextStatus = assertTransition({ status: record.status, action, role: user.role });
  const now = new Date().toISOString();

  const entry: HistoryEntry = {
    id: newId("evt"),
    action,
    from: record.status,
    to: nextStatus,
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    comment: comment?.trim() ? comment.trim() : undefined,
    at: now,
  };

  const updated: RequestRecord = {
    ...record,
    status: nextStatus,
    updatedAt: now,
    history: [...record.history, entry],
  };

  if (action === "approve" || action === "reject") {
    updated.reviewerId = user.id;
    updated.reviewerName = user.name;
    updated.reviewComment = entry.comment;
    updated.decidedAt = now;
  }

  return store.save(updated);
}

export async function getSummary(user: DemoUser): Promise<Record<string, number>> {
  const records = await listRequests(user);
  const summary: Record<string, number> = {
    total: records.length,
    Draft: 0,
    Submitted: 0,
    Approved: 0,
    Rejected: 0,
    Cancelled: 0,
  };

  for (const record of records) {
    summary[record.status] = (summary[record.status] ?? 0) + 1;
  }

  return summary;
}
