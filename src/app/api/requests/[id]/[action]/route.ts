import { requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { handle, readJson } from "@/lib/http";
import { transitionRequest } from "@/lib/requests-service";
import { decisionSchema } from "@/lib/validation";
import { availableActions, REQUEST_ACTIONS, type RequestAction } from "@/lib/workflow";

export const dynamic = "force-dynamic";

const NO_BODY_ACTIONS: RequestAction[] = ["submit", "cancel"];

/**
 * POST /api/requests/:id/:action
 * action is one of submit | approve | reject | cancel. Role and status rules are
 * enforced in the service layer through the shared transition table.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; action: string }> },
) {
  return handle(async () => {
    const user = requireUser(request);
    const { id, action } = await context.params;

    if (!REQUEST_ACTIONS.includes(action as RequestAction)) {
      throw new ValidationError(
        `Unknown action "${action}". Use one of: ${REQUEST_ACTIONS.join(", ")}.`,
      );
    }

    const typedAction = action as RequestAction;
    const body = NO_BODY_ACTIONS.includes(typedAction)
      ? {}
      : decisionSchema.parse((await safeJson(request)) ?? {});

    const record = await transitionRequest(user, id, typedAction, body.comment);

    return {
      viewer: user,
      request: { ...record, availableActions: availableActions(record.status, user.role) },
    };
  });
}

async function safeJson(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) return null;

  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError("The request body is not valid JSON.");
  }
}
