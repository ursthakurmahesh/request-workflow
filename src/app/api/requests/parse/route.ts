import { requireUser } from "@/lib/auth";
import { UpstreamError } from "@/lib/errors";
import { extractWithRules } from "@/lib/extract";
import { handle, readJson } from "@/lib/http";
import { extractedRequestSchema, parseRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const MODEL = "gemini-2.0-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const PROMPT = [
  "Turn the note below into one structured internal change request.",
  'Reply with JSON only, shaped {"title": string, "description": string, "priority": "Low" | "Medium" | "High", "category": "Access" | "Data" | "Infrastructure" | "Reporting" | "Process", "requestedBy": string, "dueDate": "YYYY-MM-DD"}.',
  "title: 3-100 characters, imperative, no trailing period.",
  "description: 2-4 sentences that keep every fact from the note and invent nothing.",
  "priority: High only when the note says the work is urgent, blocking or breaking something.",
  "category: pick the single closest of the five values.",
  "requestedBy: the person named as asking, as written. Omit when nobody is named.",
  "dueDate: only when the note names a deadline. Resolve it against today's date, which is",
].join("\n");

/**
 * POST /api/requests/parse
 *
 * Turns a paragraph of free text into structured fields. Uses Gemini when a key
 * is configured and the deterministic rule extractor otherwise, and reports
 * which one answered so the UI can label the result honestly. Nothing is saved
 * here: the creator reviews the fields and creates the draft themselves.
 */
export async function POST(request: Request) {
  return handle(async () => {
    requireUser(request);

    const { text } = parseRequestSchema.parse(await readJson(request));
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return {
        draft: extractedRequestSchema.parse(extractWithRules(text)),
        mode: "demo",
        model: "rule-based demo extractor",
      };
    }

    const response = await fetch(`${ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${PROMPT}\n${new Date().toISOString().slice(0, 10)}\n\nNote:\n${text}` }],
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
              priority: { type: "string", enum: ["Low", "Medium", "High"] },
              category: { type: "string", enum: ["Access", "Data", "Infrastructure", "Reporting", "Process"] },
              requestedBy: { type: "string" },
              dueDate: { type: "string" },
            },
            required: ["title", "description", "priority", "category"],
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

    return { draft: extracted.data, mode: "gemini", model: MODEL };
  });
}
