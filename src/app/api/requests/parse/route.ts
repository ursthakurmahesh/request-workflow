import { requireUser } from "@/lib/auth";
import { AppError, UpstreamError } from "@/lib/errors";
import { handle, readJson } from "@/lib/http";
import { extractedRequestSchema, parseRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const MODEL = "gemini-2.0-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

/**
 * POST /api/requests/parse
 *
 * Optional helper: turns a paragraph of free text into a structured
 * { title, description } pair using Gemini, and validates the model's answer
 * with the same Zod schema the create endpoint uses. Nothing is saved here; the
 * creator still reviews the fields and creates the draft themselves.
 */
export async function POST(request: Request) {
  return handle(async () => {
    requireUser(request);

    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      throw new AppError(
        "Text extraction is not configured on this deployment. Set GEMINI_API_KEY to enable it, or type the title and description yourself.",
        503,
        "UPSTREAM_ERROR",
      );
    }

    const { text } = parseRequestSchema.parse(await readJson(request));

    const response = await fetch(`${ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: [
                  "Turn the note below into a short internal change request.",
                  'Reply with JSON only, shaped {"title": string, "description": string}.',
                  "title: 3-100 characters, imperative, no trailing period.",
                  "description: 2-4 sentences, keep every fact from the note, do not invent details.",
                  "",
                  "Note:",
                  text,
                ].join("\n"),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: "object",
            properties: {
              title: { type: "string" },
              description: { type: "string" },
            },
            required: ["title", "description"],
          },
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new UpstreamError("The extraction model rejected the request.", {
        status: response.status,
        detail: detail.slice(0, 300),
      });
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };

    const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new UpstreamError("The extraction model returned something that was not JSON.");
    }

    const extracted = extractedRequestSchema.safeParse(parsed);

    if (!extracted.success) {
      throw new UpstreamError("The extraction model returned fields that failed validation.", {
        issues: extracted.error.issues.map((issue) => issue.message),
      });
    }

    return { draft: extracted.data, model: MODEL };
  });
}
