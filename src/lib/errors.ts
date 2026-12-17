/**
 * Every error the API returns is one of these. They carry an HTTP status and a
 * stable machine readable code so clients can branch on the response body
 * instead of parsing prose.
 */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_TRANSITION"
  | "UPSTREAM_ERROR";

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(message: string, status: number, code: ErrorCode, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 422, "VALIDATION_ERROR", details);
  }
}

/** A request the server could not even read: bad JSON, unknown action. */
export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, "BAD_REQUEST", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Missing or unknown user identity.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Your role is not allowed to perform this action.") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Request not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class InvalidTransitionError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 409, "INVALID_TRANSITION", details);
  }
}

export class UpstreamError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 502, "UPSTREAM_ERROR", details);
  }
}

export interface ErrorBody {
  error: {
    code: ErrorCode | "INTERNAL_ERROR";
    message: string;
    details?: unknown;
  };
}

export function toErrorBody(error: unknown): { status: number; body: ErrorBody } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: { error: { code: error.code, message: error.message, details: error.details } },
    };
  }

  const message = error instanceof Error ? error.message : "Unexpected error.";

  return {
    status: 500,
    body: { error: { code: "INTERNAL_ERROR", message } },
  };
}
