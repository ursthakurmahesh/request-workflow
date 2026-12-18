import { describe, expect, it } from "vitest";

import { ForbiddenError, InvalidTransitionError } from "@/lib/errors";
import {
  assertTransition,
  availableActions,
  checkTransition,
  isTerminal,
  TRANSITIONS,
} from "@/lib/workflow";

describe("checkTransition", () => {
  it("lets a creator submit a draft", () => {
    expect(checkTransition({ status: "Draft", action: "submit", role: "Creator" })).toEqual({
      allowed: true,
      to: "Submitted",
    });
  });

  it("blocks a reviewer from submitting", () => {
    const result = checkTransition({ status: "Draft", action: "submit", role: "Reviewer" });
    expect(result.allowed).toBe(false);
    expect(result.allowed === false && result.reason).toBe("forbidden");
  });

  it("blocks a creator from approving", () => {
    const result = checkTransition({ status: "Submitted", action: "approve", role: "Creator" });
    expect(result.allowed === false && result.reason).toBe("forbidden");
  });

  it("only approves from Submitted", () => {
    for (const status of ["Draft", "Approved", "Rejected", "Cancelled"] as const) {
      const result = checkTransition({ status, action: "approve", role: "Reviewer" });
      expect(result.allowed === false && result.reason).toBe("invalid_transition");
    }
  });

  it("only rejects from Submitted", () => {
    const result = checkTransition({ status: "Draft", action: "reject", role: "Reviewer" });
    expect(result.allowed === false && result.reason).toBe("invalid_transition");
  });

  it("cancels a draft or a submitted request, but never an approved one", () => {
    expect(checkTransition({ status: "Draft", action: "cancel", role: "Creator" })).toEqual({
      allowed: true,
      to: "Cancelled",
    });
    expect(checkTransition({ status: "Submitted", action: "cancel", role: "Creator" })).toEqual({
      allowed: true,
      to: "Cancelled",
    });

    const approved = checkTransition({ status: "Approved", action: "cancel", role: "Creator" });
    expect(approved.allowed === false && approved.reason).toBe("invalid_transition");
  });
});

describe("assertTransition", () => {
  it("throws a forbidden error for the wrong role", () => {
    expect(() => assertTransition({ status: "Submitted", action: "approve", role: "Creator" })).toThrow(
      ForbiddenError,
    );
  });

  it("throws an invalid transition error for the wrong status", () => {
    expect(() => assertTransition({ status: "Approved", action: "cancel", role: "Creator" })).toThrow(
      InvalidTransitionError,
    );
  });
});

describe("availableActions", () => {
  it("gives a creator submit and cancel on a draft", () => {
    expect(availableActions("Draft", "Creator")).toEqual(["submit", "cancel"]);
  });

  it("gives a reviewer nothing on a draft", () => {
    expect(availableActions("Draft", "Reviewer")).toEqual([]);
  });

  it("gives a reviewer approve and reject on a submitted request", () => {
    expect(availableActions("Submitted", "Reviewer")).toEqual(["approve", "reject"]);
  });

  it("gives nobody anything on a decided request", () => {
    for (const status of ["Approved", "Rejected", "Cancelled"] as const) {
      expect(availableActions(status, "Creator")).toEqual([]);
      expect(availableActions(status, "Reviewer")).toEqual([]);
    }
  });
});

describe("workflow table", () => {
  it("keeps terminal statuses terminal", () => {
    expect(isTerminal("Approved")).toBe(true);
    expect(isTerminal("Rejected")).toBe(true);
    expect(isTerminal("Cancelled")).toBe(true);
    expect(isTerminal("Draft")).toBe(false);
    expect(isTerminal("Submitted")).toBe(false);
  });

  it("never allows a transition out of a terminal status except the reviewer's undo", () => {
    for (const rule of Object.values(TRANSITIONS)) {
      const terminalSources = rule.from.filter((status) => isTerminal(status));

      if (terminalSources.length === 0) {
        continue;
      }

      // Undo is the one way back out of a decision. The table only says a
      // reviewer may do it; the ten second window is enforced in the service,
      // which is where the test below pins it.
      expect(rule.action).toBe("undo");
      expect(rule.roles).toEqual(["Reviewer"]);
      expect(rule.to).toBe("Submitted");
      expect([...terminalSources].sort()).toEqual(["Approved", "Rejected"]);
    }
  });
});
