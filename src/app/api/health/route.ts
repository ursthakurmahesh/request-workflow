import { handle } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Small health probe: which storage driver and extractor are live. */
export async function GET() {
  return handle(async () => {
    const store = getStore();

    return {
      status: "ok",
      storage: store.driver,
      requests: await store.count(),
      // "gemini" when a model key is configured, otherwise the keyless demo
      // extractor that ships with the deployment.
      textExtraction: process.env.GEMINI_API_KEY?.trim() ? "gemini" : "demo",
      time: new Date().toISOString(),
    };
  });
}
