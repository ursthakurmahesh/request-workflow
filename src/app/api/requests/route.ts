import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { createRequest, getSummary, listRequests } from "@/lib/requests-service";
import { ensureSeedData } from "@/lib/seed";
import { createRequestSchema, listQuerySchema } from "@/lib/validation";
import { availableActions } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** GET /api/requests?status=Submitted — the caller's queue. */
export async function GET(request: Request) {
  return handle(async () => {
    const user = requireUser(request);
    await ensureSeedData();

    const url = new URL(request.url);
    const query = listQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
    });

    const requests = await listRequests(user, query);

    return {
      viewer: user,
      summary: await getSummary(user),
      requests: requests.map((record) => ({
        ...record,
        availableActions: availableActions(record.status, user.role),
      })),
    };
  });
}

/** POST /api/requests — create a draft (Creator only). */
export async function POST(request: Request) {
  return handle(async () => {
    const user = requireUser(request);
    const input = createRequestSchema.parse(await readJson(request));
    const record = await createRequest(user, input);

    return {
      request: { ...record, availableActions: availableActions(record.status, user.role) },
    };
  });
}
