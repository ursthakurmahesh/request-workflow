import { DEMO_USERS } from "@/lib/auth";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

/** The demo identities the client can switch between. */
export async function GET() {
  return handle(async () => ({
    users: DEMO_USERS.map(({ id, name, role, email }) => ({ id, name, role, email })),
  }));
}
