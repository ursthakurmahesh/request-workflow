import { handle } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Small health probe: which storage driver is live and how many requests exist. */
export async function GET() {
  return handle(async () => {
    const store = getStore();

    return {
      status: "ok",
      storage: store.driver,
      requests: await store.count(),
      textExtraction: Boolean(process.env.GEMINI_API_KEY?.trim()),
      time: new Date().toISOString(),
    };
  });
}
