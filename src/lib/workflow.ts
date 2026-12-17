import { ForbiddenError, InvalidTransitionError } from "@/lib/errors";

export const REQUEST_STATUSES = [
  "Draft",
  "Submitted",
  "Approved",
  "Rejected",
  "Cancelled",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_ACTIONS = ["submit", "approve", "reject", "cancel", "undo"] as const;

export type RequestAction = (typeof REQUEST_ACTIONS)[number];

export const ROLES = ["Creator", "Reviewer"] as const;

export type Role = (typeof ROLES)[number];

export interface TransitionRule {
  /** Action that moves a request. */
  action: RequestAction;
  /** States the action may be taken from. */
  from: readonly RequestStatus[];
  /** State the request lands in. */
  to: RequestStatus;
  /** Roles allowed to trigger the action. */
  roles: readonly Role[];
  /** Human readable label used by the UI. */
  label: string;
}

/**
 * Single source of truth for the request workflow. Every state change in the
 * application goes through `applyTransition`, which reads this table, so a new
 * state or rule only ever needs to be described here.
 */
export const TRANSITIONS: Record<RequestAction, TransitionRule> = {
  submit: {
    action: "submit",
    from: ["Draft"],
    to: "Submitted",
    roles: ["Creator"],
    label: "Submit for review",
  },
  approve: {
    action: "approve",
    from: ["Submitted"],
    to: "Approved",
    roles: ["Reviewer"],
    label: "Approve",
  },
  reject: {
    action: "reject",
    from: ["Submitted"],
    to: "Rejected",
    roles: ["Reviewer"],
    label: "Reject",
  },
  undo: {
    action: "undo",
    from: ["Approved", "Rejected"],
    to: "Submitted",
    roles: ["Reviewer"],
    label: "Undo decision",
  },
  cancel: {
    action: "cancel",
    from: ["Draft", "Submitted"],
    to: "Cancelled",
    roles: ["Creator"],
    label: "Cancel request",
  },
};

export const TERMINAL_STATUSES: readonly RequestStatus[] = [
  "Approved",
  "Rejected",
  "Cancelled",
];

export function isTerminal(status: RequestStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export interface TransitionCheck {
  status: RequestStatus;
  action: RequestAction;
  role: Role;
}

/**
 * Validates a transition without throwing. Returns the target status on
 * success, or a machine readable reason on failure.
 */
export function checkTransition({
  status,
  action,
  role,
}: TransitionCheck):
  | { allowed: true; to: RequestStatus }
  | { allowed: false; reason: "forbidden" | "invalid_transition"; message: string } {
  const rule = TRANSITIONS[action];

  if (!rule) {
    return {
      allowed: false,
      reason: "invalid_transition",
      message: `Unknown action "${action}".`,
    };
  }

  if (!rule.roles.includes(role)) {
    return {
      allowed: false,
      reason: "forbidden",
      message: `A ${role} cannot ${action} a request. Allowed roles: ${rule.roles.join(", ")}.`,
    };
  }

  if (!rule.from.includes(status)) {
    return {
      allowed: false,
      reason: "invalid_transition",
      message: `Cannot ${action} a request in status "${status}". Allowed from: ${rule.from.join(", ")}.`,
    };
  }

  return { allowed: true, to: rule.to };
}

/**
 * Throws the correct HTTP-shaped error when a transition is not allowed.
 * Route handlers call this and let `toErrorResponse` turn it into JSON.
 */
export function assertTransition(input: TransitionCheck): RequestStatus {
  const result = checkTransition(input);

  if (result.allowed) {
    return result.to;
  }

  if (result.reason === "forbidden") {
    throw new ForbiddenError(result.message);
  }

  throw new InvalidTransitionError(result.message, {
    status: input.status,
    action: input.action,
  });
}

/**
 * Actions the given role may attempt right now. Used by the UI to decide which
 * buttons to show; the backend still re-validates every request.
 */
export function availableActions(status: RequestStatus, role: Role): RequestAction[] {
  // Undo is offered through the confirmation toast for ten seconds, never as a
  // standing button on a decided request.
  return REQUEST_ACTIONS.filter(
    (action) => action !== "undo" && checkTransition({ status, action, role }).allowed,
  );
}
