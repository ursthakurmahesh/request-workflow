import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { toErrorBody, ValidationError } from "@/lib/errors";
import { fieldErrors } from "@/lib/validation";

/**
 * Wraps a route handler so every thrown error becomes the same JSON error
 * envelope with the right HTTP status.
 */
export async function handle<T>(run: () => Promise<T>): Promise<NextResponse> {
  try {
    const data = await run();
    return NextResponse.json(data as object);
  } catch (error) {
    if (error instanceof ZodError) {
      const { status, body } = toErrorBody(
        new ValidationError("Some fields are invalid.", fieldErrors(error)),
      );
      return NextResponse.json(body, { status });
    }

    const { status, body } = toErrorBody(error);
    return NextResponse.json(body, { status });
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const raw = await request.text();

  if (!raw.trim()) {
    throw new ValidationError("A JSON body is required.");
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError("The request body is not valid JSON.");
  }
}
