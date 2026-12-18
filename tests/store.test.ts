/**
 * Store tests: one contract that every driver has to pass.
 *
 * The in-memory driver always runs. The Postgres driver runs when
 * TEST_DATABASE_URL points at a scratch database, so the SQL and the row
 * mapping are exercised against a real server:
 *
 *   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/request_workflow_test npm test
 */
import { describe, expect, it } from "vitest";

import { getMemoryStore } from "../src/lib/store/memory";
import { getPostgresStore } from "../src/lib/store/postgres";
import type { RequestRecord, RequestStore } from "../src/lib/store/types";

function record(overrides: Partial<RequestRecord> = {}): RequestRecord {
  const now = new Date().toISOString();
  return {
    id: `req_test_${Math.random().toString(36).slice(2, 10)}`,
    title: "A request worth storing",
    description: "Enough description for the record to be a realistic row.",
    status: "Draft",
    priority: "Medium",
    category: "Process",
    createdBy: "usr_mahesh",
    createdByName: "Mahesh Thakur",
    createdAt: now,
    updatedAt: now,
    history: [
      {
        id: `evt_${Math.random().toString(36).slice(2, 10)}`,
        action: "created",
        from: null,
        to: "Draft",
        actorId: "usr_mahesh",
        actorName: "Mahesh Thakur",
        actorRole: "Creator",
        at: now,
      },
    ],
    ...overrides,
  };
}

/** Behaviour every driver must share. */
function storeContract(name: string, makeStore: () => RequestStore) {
  describe(name, () => {
    it("stores a record and reads it back whole", async () => {
      const store = makeStore();
      const row = record({ dueDate: "2026-12-24", requestedBy: "Priya Nair" });

      await store.create(row);
      const found = await store.findById(row.id);

      expect(found).not.toBeNull();
      expect(found?.title).toBe(row.title);
      expect(found?.status).toBe("Draft");
      expect(found?.priority).toBe("Medium");
      expect(found?.category).toBe("Process");
      expect(found?.requestedBy).toBe("Priya Nair");
      expect(found?.dueDate).toBe("2026-12-24");
      expect(found?.history).toHaveLength(1);
      expect(found?.history[0].action).toBe("created");
    });

    it("saves a decision and keeps the history", async () => {
      const store = makeStore();
      const row = record();
      await store.create(row);

      const found = (await store.findById(row.id)) as RequestRecord;
      const decided: RequestRecord = {
        ...found,
        status: "Approved",
        reviewerId: "usr_priya",
        reviewerName: "Priya Nair",
        reviewComment: "Approved, with one note.",
        decidedAt: new Date().toISOString(),
        history: [
          ...found.history,
          {
            id: "evt_approved",
            action: "approve",
            from: "Submitted",
            to: "Approved",
            actorId: "usr_priya",
            actorName: "Priya Nair",
            actorRole: "Reviewer",
            comment: "Approved, with one note.",
            at: new Date().toISOString(),
          },
        ],
      };

      await store.save(decided);
      const reread = (await store.findById(row.id)) as RequestRecord;

      expect(reread.status).toBe("Approved");
      expect(reread.reviewerId).toBe("usr_priya");
      expect(reread.reviewComment).toBe("Approved, with one note.");
      expect(reread.decidedAt).toBeDefined();
      expect(reread.history).toHaveLength(2);
      expect(reread.history[1].comment).toBe("Approved, with one note.");
    });

    it("filters by owner and by status", async () => {
      const store = makeStore();
      const mine = record({ createdBy: "usr_mahesh", status: "Draft" });
      const theirs = record({ createdBy: "usr_arun", status: "Submitted" });

      await store.create(mine);
      await store.create(theirs);

      const byOwner = await store.list({ createdBy: "usr_mahesh" });
      expect(byOwner.map((row) => row.id)).toContain(mine.id);
      expect(byOwner.map((row) => row.id)).not.toContain(theirs.id);

      const byStatus = await store.list({ status: "Submitted" });
      expect(byStatus.map((row) => row.id)).toContain(theirs.id);
      expect(byStatus.every((row) => row.status === "Submitted")).toBe(true);
    });

    it("returns null for an id it has never seen", async () => {
      const store = makeStore();
      expect(await store.findById("req_never_stored")).toBeNull();
    });

    it("counts what it holds", async () => {
      const store = makeStore();
      const before = await store.count();
      await store.create(record());
      expect(await store.count()).toBe(before + 1);
    });
  });
}

storeContract("memory store", () => getMemoryStore());

describe("memory store isolation", () => {
  it("hands out copies, so a caller cannot edit the stored record by reference", async () => {
    const store = getMemoryStore();
    const row = record();
    await store.create(row);

    const found = (await store.findById(row.id)) as RequestRecord;
    found.title = "Edited in place";
    found.history.push({
      id: "evt_ghost",
      action: "submit",
      from: "Draft",
      to: "Submitted",
      actorId: "usr_mahesh",
      actorName: "Mahesh Thakur",
      actorRole: "Creator",
      at: new Date().toISOString(),
    });

    const reread = (await store.findById(row.id)) as RequestRecord;
    expect(reread.title).toBe(row.title);
    expect(reread.history).toHaveLength(1);
  });
});

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const postgresSuite = TEST_DATABASE_URL ? describe : describe.skip;

postgresSuite("postgres store (TEST_DATABASE_URL)", () => {
  storeContract("postgres store", () => getPostgresStore(TEST_DATABASE_URL as string));

  it("reports the driver it is using", () => {
    expect(getPostgresStore(TEST_DATABASE_URL as string).driver).toBe("postgres");
  });
});
