import { UnauthorizedError } from "@/lib/errors";
import type { Role } from "@/lib/workflow";

export interface DemoUser {
  id: string;
  name: string;
  role: Role;
  email: string;
}

/**
 * Demo identities. Authentication is explicitly out of scope in the brief (a
 * user only has an id and a role), so the app identifies the caller with an
 * `x-user-id` header and looks the role up here. Swap this module for real auth
 * (session cookie, OAuth, JWT) without touching the workflow or the routes.
 */
export const DEMO_USERS: readonly DemoUser[] = [
  { id: "usr_mahesh", name: "Mahesh Thakur", role: "Creator", email: "mahesh@example.com" },
  { id: "usr_priya", name: "Priya Nair", role: "Reviewer", email: "priya@example.com" },
  { id: "usr_arun", name: "Arun Verma", role: "Creator", email: "arun@example.com" },
];

export function findUser(id: string | null | undefined): DemoUser | null {
  if (!id) return null;
  return DEMO_USERS.find((user) => user.id === id) ?? null;
}

export function requireUser(request: Request): DemoUser {
  const header = request.headers.get("x-user-id");
  const user = findUser(header);

  if (!user) {
    throw new UnauthorizedError(
      "Send a valid user id in the x-user-id header. Try usr_mahesh (Creator) or usr_priya (Reviewer).",
    );
  }

  return user;
}
