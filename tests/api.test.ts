import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as listRoute, POST as createRoute } from "../src/app/api/requests/route";
import { GET as getOneRoute } from "../src/app/api/requests/[id]/route";
import { POST as actionRoute } from "../src/app/api/requests/[id]/[action]/route";
import {
  CREATOR,
  OTHER_CREATOR,
  REVIEWER,
  actionParams,
  apiRequest,
  expectError,
  idParams,
  readJson,
  validRequest,
} from "./helpers";

interface RequestBody {
  request: {
    id: string;
    status: string;
    title: string;
    createdBy: string;
    history: { action: string; to: string }[];
    availableActions: string[];
    priority: string;
    category: string;
    dueDate?: string;
    reviewComment?: string;
  };
}

beforeEach(() => {
  // Every test starts from a store holding only what it creates.
  vi.stubEnv("SEED_DEMO_DATA", "false");
  vi.stubEnv("DATABASE_URL", "");
});

async function createDraft(userId = CREATOR): Promise<RequestBody["request"]> {
  const response = await createRoute(apiRequest("/api/requests", { body: validRequest, userId }));
  expect(response.status).toBe(200);
  return (await readJson<RequestBody>(response)).request;
}

describe("POST /api/requests", () => {
  it("creates a draft owned by the caller", async () => {
    const created = await createDraft();

    expect(created.status).toBe("Draft");
    expect(created.createdBy).toBe(CREATOR);
    expect(created.priority).toBe("Medium");
    expect(created.category).toBe("Process");
    expect(created.history.map((entry) => entry.action)).toEqual(["created"]);
    expect(created.availableActions).toEqual(["submit", "cancel"]);
  });

  it("keeps the optional fields when they are sent", async () => {
    const response = await createRoute(
      apiRequest("/api/requests", {
        body: {
          ...validRequest,
          priority: "High",
          category: "Access",
          requestedBy: "Priya Nair",
          dueDate: "2026-12-24",
        },
      }),
    );

    const { request } = await readJson<RequestBody>(response);
    expect(request.priority).toBe("High");
    expect(request.category).toBe("Access");
    expect(request.dueDate).toBe("2026-12-24");
  });

  it("rejects a caller with no identity header", async () => {
    const response = await createRoute(apiRequest("/api/requests", { body: validRequest, userId: null }));
    await expectError(response, 401, "UNAUTHORIZED");
  });

  it("rejects an identity that is not one of the demo users", async () => {
    const response = await createRoute(
      apiRequest("/api/requests", { body: validRequest, userId: "usr_someone_else" }),
    );
    await expectError(response, 401, "UNAUTHORIZED");
  });

  it("rejects a reviewer creating a request", async () => {
    const response = await createRoute(apiRequest("/api/requests", { body: validRequest, userId: REVIEWER }));
    await expectError(response, 403, "FORBIDDEN");
  });

  it("reports a title that is too short against the field", async () => {
    const response = await createRoute(apiRequest("/api/requests", { body: { ...validRequest, title: "ab" } }));
    const body = await expectError(response, 422, "VALIDATION_ERROR");
    expect(body.error.details?.title).toMatch(/at least 3/);
  });

  it("reports a description that is too short against the field", async () => {
    const response = await createRoute(
      apiRequest("/api/requests", { body: { ...validRequest, description: "too short" } }),
    );
    const body = await expectError(response, 422, "VALIDATION_ERROR");
    expect(body.error.details?.description).toMatch(/at least 10/);
  });

  it("rejects a value outside the priority enum", async () => {
    const response = await createRoute(
      apiRequest("/api/requests", { body: { ...validRequest, priority: "Urgent" } }),
    );
    await expectError(response, 422, "VALIDATION_ERROR");
  });

  it("rejects a due date that is not YYYY-MM-DD", async () => {
    const response = await createRoute(
      apiRequest("/api/requests", { body: { ...validRequest, dueDate: "24 December" } }),
    );
    await expectError(response, 422, "VALIDATION_ERROR");
  });

  it("rejects a body that is not JSON", async () => {
    const response = await createRoute(apiRequest("/api/requests", { body: "{not json" }));
    await expectError(response, 422, "VALIDATION_ERROR");
  });

  it("rejects an empty body", async () => {
    const response = await createRoute(apiRequest("/api/requests", { body: "" }));
    await expectError(response, 422, "VALIDATION_ERROR");
  });
});

describe("POST /api/requests/:id/:action", () => {
  it("walks a request from draft to approved", async () => {
    const created = await createDraft();

    const submitted = await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );
    const afterSubmit = await readJson<RequestBody>(submitted);
    expect(afterSubmit.request.status).toBe("Submitted");
    // A creator may still cancel while the request waits on a reviewer.
    expect(afterSubmit.request.availableActions).toEqual(["cancel"]);

    const approved = await actionRoute(
      apiRequest(`/api/requests/${created.id}/approve`, { body: { comment: "Looks good." }, userId: REVIEWER }),
      actionParams(created.id, "approve"),
    );
    const afterApprove = await readJson<RequestBody>(approved);
    expect(afterApprove.request.status).toBe("Approved");
    expect(afterApprove.request.reviewComment).toBe("Looks good.");
    expect(afterApprove.request.availableActions).toEqual([]);
  });

  it("refuses an approve from a creator", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/approve`, { body: {}, userId: CREATOR }),
      actionParams(created.id, "approve"),
    );
    await expectError(response, 403, "FORBIDDEN");
  });

  it("refuses an approve on a draft", async () => {
    const created = await createDraft();

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/approve`, { body: {}, userId: REVIEWER }),
      actionParams(created.id, "approve"),
    );
    const body = await expectError(response, 409, "INVALID_TRANSITION");
    expect(body.error.details?.status).toBe("Draft");
  });

  it("refuses a second decision on a decided request", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/approve`, { body: {}, userId: REVIEWER }),
      actionParams(created.id, "approve"),
    );

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/reject`, { body: { comment: "Changed my mind." }, userId: REVIEWER }),
      actionParams(created.id, "reject"),
    );
    await expectError(response, 409, "INVALID_TRANSITION");
  });

  it("refuses to cancel an approved request", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/approve`, { body: {}, userId: REVIEWER }),
      actionParams(created.id, "approve"),
    );

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/cancel`, { body: {} }),
      actionParams(created.id, "cancel"),
    );
    await expectError(response, 409, "INVALID_TRANSITION");
  });

  it("requires a reason to reject", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/reject`, { body: {}, userId: REVIEWER }),
      actionParams(created.id, "reject"),
    );
    const body = await expectError(response, 422, "VALIDATION_ERROR");
    expect(body.error.details?.comment).toBeDefined();
  });

  it("rejects a reason that is too short", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/reject`, { body: { comment: "no" }, userId: REVIEWER }),
      actionParams(created.id, "reject"),
    );
    await expectError(response, 422, "VALIDATION_ERROR");
  });

  it("refuses an action nobody implements", async () => {
    const created = await createDraft();

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/destroy`, { body: {} }),
      actionParams(created.id, "destroy"),
    );
    await expectError(response, 400, "BAD_REQUEST");
  });

  it("refuses another creator acting on the request", async () => {
    const created = await createDraft(CREATOR);

    const response = await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {}, userId: OTHER_CREATOR }),
      actionParams(created.id, "submit"),
    );
    await expectError(response, 403, "FORBIDDEN");
  });

  it("answers 404 for an id that does not exist", async () => {
    const response = await actionRoute(
      apiRequest("/api/requests/req_missing/submit", { body: {} }),
      actionParams("req_missing", "submit"),
    );
    await expectError(response, 404, "NOT_FOUND");
  });
});

describe("GET /api/requests", () => {
  it("lists the caller's own requests with the actions they can take", async () => {
    const created = await createDraft();

    const response = await listRoute(apiRequest("/api/requests", { method: "GET" }));
    const body = await readJson<{ requests: RequestBody["request"][]; summary: Record<string, number>; viewer: { id: string } }>(
      response,
    );

    expect(body.viewer.id).toBe(CREATOR);
    expect(body.requests.map((row) => row.id)).toContain(created.id);
    expect(body.summary.Draft).toBeGreaterThanOrEqual(1);
  });

  it("keeps a draft away from the reviewer queue", async () => {
    const created = await createDraft();

    const response = await listRoute(apiRequest("/api/requests", { method: "GET", userId: REVIEWER }));
    const body = await readJson<{ requests: RequestBody["request"][] }>(response);

    expect(body.requests.map((row) => row.id)).not.toContain(created.id);
  });

  it("filters by status", async () => {
    const created = await createDraft();
    await actionRoute(
      apiRequest(`/api/requests/${created.id}/submit`, { body: {} }),
      actionParams(created.id, "submit"),
    );

    const response = await listRoute(apiRequest("/api/requests?status=Submitted", { method: "GET" }));
    const body = await readJson<{ requests: RequestBody["request"][] }>(response);

    expect(body.requests.every((row) => row.status === "Submitted")).toBe(true);
    expect(body.requests.map((row) => row.id)).toContain(created.id);
  });

  it("rejects a status that is not part of the workflow", async () => {
    const response = await listRoute(apiRequest("/api/requests?status=Pending", { method: "GET" }));
    await expectError(response, 422, "VALIDATION_ERROR");
  });
});

describe("GET /api/requests/:id", () => {
  it("returns the request to its owner", async () => {
    const created = await createDraft();

    const response = await getOneRoute(apiRequest(`/api/requests/${created.id}`, { method: "GET" }), idParams(created.id));
    const body = await readJson<RequestBody>(response);

    expect(body.request.id).toBe(created.id);
  });

  it("refuses another creator", async () => {
    const created = await createDraft(CREATOR);

    const response = await getOneRoute(
      apiRequest(`/api/requests/${created.id}`, { method: "GET", userId: OTHER_CREATOR }),
      idParams(created.id),
    );
    await expectError(response, 403, "FORBIDDEN");
  });

  it("refuses a reviewer opening a draft", async () => {
    const created = await createDraft();

    const response = await getOneRoute(
      apiRequest(`/api/requests/${created.id}`, { method: "GET", userId: REVIEWER }),
      idParams(created.id),
    );
    await expectError(response, 403, "FORBIDDEN");
  });

  it("answers 404 for an unknown id", async () => {
    const response = await getOneRoute(apiRequest("/api/requests/req_nope", { method: "GET" }), idParams("req_nope"));
    await expectError(response, 404, "NOT_FOUND");
  });
});
