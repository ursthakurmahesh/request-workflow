/**
 * The structured extraction path, with the model stubbed.
 *
 * `POST /api/requests/parse` is the one place the app calls out to a model, so
 * these tests replace `fetch` and assert on the contract around it: the fields
 * that come back, and what the API does when the model answers badly. Nothing
 * here needs a key or a network.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST as parseRoute } from "../src/app/api/requests/parse/route";
import { REVIEWER, apiRequest, expectError, readJson } from "./helpers";

interface ParseBody {
  draft: {
    title: string;
    description: string;
    priority: string;
    category: string;
    requestedBy?: string;
    dueDate?: string;
  };
  mode: string;
  model: string;
}

const NOTE =
  "Priya needs the finance export as CSV and XLSX by Friday. It is blocking the monthly close.";

function modelReply(payload: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: typeof payload === "string" ? payload : JSON.stringify(payload) }] } }],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

function stubModel(handler: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(handler);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/requests/parse without a key", () => {
  it("answers with the rule based extractor and says so", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const fetchMock = stubModel(() => modelReply({}));

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    const body = await readJson<ParseBody>(response);

    expect(response.status).toBe(200);
    expect(body.mode).toBe("demo");
    expect(body.model).toMatch(/rule-based/);
    expect(body.draft.title.length).toBeGreaterThanOrEqual(3);
    expect(body.draft.description).toContain("finance export");
    expect(body.draft.priority).toBe("High");
    expect(body.draft.category).toBe("Reporting");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("POST /api/requests/parse with a key", () => {
  it("returns the model's fields once they validate", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    const fetchMock = stubModel(() =>
      modelReply({
        title: "Export finance data as CSV and XLSX",
        description: "Finance needs the monthly export in CSV and XLSX before the close.",
        priority: "High",
        category: "Reporting",
        requestedBy: "Priya",
        dueDate: "2026-12-19",
      }),
    );

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    const body = await readJson<ParseBody>(response);

    expect(response.status).toBe(200);
    expect(body.mode).toBe("gemini");
    expect(body.model).toBe("gemini-2.0-flash");
    expect(body.draft).toEqual({
      title: "Export finance data as CSV and XLSX",
      description: "Finance needs the monthly export in CSV and XLSX before the close.",
      priority: "High",
      category: "Reporting",
      requestedBy: "Priya",
      dueDate: "2026-12-19",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("test-key");
    expect(init.method).toBe("POST");
    expect(String(init.body)).toContain("finance export");
  });

  it("fills the optional fields when the model leaves them out", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    stubModel(() =>
      modelReply({
        title: "Export finance data as CSV and XLSX",
        description: "Finance needs the monthly export in CSV and XLSX before the close.",
        priority: "High",
        category: "Reporting",
      }),
    );

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    const body = await readJson<ParseBody>(response);

    expect(body.draft.priority).toBe("High");
    expect(body.draft.requestedBy).toBeUndefined();
    expect(body.draft.dueDate).toBeUndefined();
  });

  it("fails loudly when the model answers with prose", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    stubModel(() => modelReply("Sure! Here is the request you asked for."));

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    await expectError(response, 502, "UPSTREAM_ERROR");
  });

  it("fails loudly when the model returns fields that do not validate", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    stubModel(() =>
      modelReply({
        title: "Export finance data",
        description: "Finance needs the monthly export in CSV and XLSX before the close.",
        priority: "Urgent",
        category: "Reporting",
      }),
    );

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    const body = await expectError(response, 502, "UPSTREAM_ERROR");
    expect(body.error.details?.issues).toBeDefined();
  });

  it("fails loudly when the model call itself fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    stubModel(() => new Response("quota exceeded", { status: 429 }));

    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE } }));
    const body = await expectError(response, 502, "UPSTREAM_ERROR");
    expect(body.error.details?.status).toBe(429);
  });
});

describe("POST /api/requests/parse input checks", () => {
  it("rejects a note that is too short", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: "help" } }));
    const body = await expectError(response, 422, "VALIDATION_ERROR");
    expect(body.error.details?.text).toMatch(/at least 10/);
  });

  it("requires an identity", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE }, userId: null }));
    await expectError(response, 401, "UNAUTHORIZED");
  });

  it("is open to a reviewer too, because it saves nothing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await parseRoute(apiRequest("/api/requests/parse", { body: { text: NOTE }, userId: REVIEWER }));
    expect(response.status).toBe(200);
  });
});
