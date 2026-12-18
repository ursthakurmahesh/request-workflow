/**
 * Shared helpers for the API tests.
 *
 * The route handlers are plain functions that take a `Request` and return a
 * `NextResponse`, so the tests call them directly: no server, no port, no
 * database. That keeps the suite fast and still exercises the real validation,
 * the real service layer and the real error envelope.
 */
import { expect } from "vitest";

export const CREATOR = "usr_mahesh";
export const OTHER_CREATOR = "usr_arun";
export const REVIEWER = "usr_priya";

export function apiRequest(
  path: string,
  options: { method?: string; body?: unknown; userId?: string | null } = {},
): Request {
  const { method = "POST", body, userId = CREATOR } = options;
  const headers: Record<string, string> = { "content-type": "application/json" };

  if (userId) headers["x-user-id"] = userId;

  return new Request(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

export function idParams(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

export function actionParams(id: string, action: string): { params: Promise<{ id: string; action: string }> } {
  return { params: Promise.resolve({ id, action }) };
}

export interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

export async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

/** Asserts the standard error envelope and returns it for further checks. */
export async function expectError(response: Response, status: number, code: string): Promise<ErrorBody> {
  expect(response.status).toBe(status);
  const body = await readJson<ErrorBody>(response);
  expect(body.error.code).toBe(code);
  expect(typeof body.error.message).toBe("string");
  return body;
}

export const validRequest = {
  title: "Rotate the API signing keys",
  description: "Rotate the signing keys and keep the previous key valid for 24 hours.",
};
