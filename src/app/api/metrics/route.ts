import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function hoursSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / (60 * 60 * 1000);
}

/**
 * GET /api/metrics
 *
 * The numbers the dashboard shows, computed from the stored records so they
 * move the moment a reviewer decides something.
 */
export async function GET(request: Request) {
  return handle(async () => {
    requireUser(request);

    const records = await getStore().list();
    const waiting = records.filter((record) => record.status === "Submitted");
    const ages = waiting.map((record) => hoursSince(record.createdAt)).sort((a, b) => a - b);
    const medianAgeHours = ages.length
      ? ages.length % 2 === 1
        ? ages[(ages.length - 1) / 2]
        : (ages[ages.length / 2 - 1] + ages[ages.length / 2]) / 2
      : 0;

    const decided = records.filter((record) => record.status === "Approved" || record.status === "Rejected");
    const approved = records.filter((record) => record.status === "Approved");
    const rejectedThisWeek = decided.filter(
      (record) =>
        record.status === "Rejected" && record.decidedAt && Date.now() - new Date(record.decidedAt).getTime() < 7 * DAY,
    );
    const approvedThisWeek = approved.filter(
      (record) => record.decidedAt && Date.now() - new Date(record.decidedAt).getTime() < 7 * DAY,
    );

    return {
      metrics: {
        waiting: waiting.length,
        medianWaitHours: Math.round(medianAgeHours * 10) / 10,
        oldestWaitHours: Math.round((ages.at(-1) ?? 0) * 10) / 10,
        approvedThisWeek: approvedThisWeek.length,
        rejectionRate: decided.length ? Math.round((rejectedThisWeek.length / decided.length) * 100) : 0,
        decided: decided.length,
      },
    };
  });
}
