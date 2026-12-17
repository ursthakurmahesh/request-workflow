import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { getRequest } from "@/lib/requests-service";
import { availableActions } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** GET /api/requests/:id */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = requireUser(request);
    const { id } = await context.params;
    const record = await getRequest(user, id);

    return {
      viewer: user,
      request: { ...record, availableActions: availableActions(record.status, user.role) },
    };
  });
}
