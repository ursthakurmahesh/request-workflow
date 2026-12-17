import { randomUUID } from "node:crypto";

import { getStore } from "@/lib/store";
import type { RequestRecord } from "@/lib/store/types";

/**
 * Adds a few example requests the first time the app runs against an empty
 * store, so the dashboard and the reviewer queue are not blank on a fresh
 * deploy. Set SEED_DEMO_DATA=false to disable.
 */
let seeding: Promise<void> | null = null;

export function ensureSeedData(): Promise<void> {
  if (!seeding) {
    // Concurrent requests share one seeding run. The handle is cleared once it
    // settles so an empty store is refilled again if the data is ever wiped.
    seeding = seed().finally(() => {
      seeding = null;
    });
  }

  return seeding;
}

async function seed(): Promise<void> {
  if (process.env.SEED_DEMO_DATA === "false") return;

  const store = getStore();
  if ((await store.count()) > 0) return;

  const now = Date.now();
  const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  const id = () => `req_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const evt = () => `evt_${randomUUID().replace(/-/g, "").slice(0, 12)}`;

  const samples: RequestRecord[] = [
    {
      id: id(),
      title: "Upgrade the reporting export to CSV and XLSX",
      description:
        "Finance needs the monthly reporting export in both CSV and XLSX, with the same column order as the current PDF. Please include a header row and keep numbers unformatted.",
      status: "Submitted",
      priority: "High",
      category: "Reporting",
      requestedBy: "Priya Nair",
      dueDate: at(0).slice(0, 10),
      createdBy: "usr_mahesh",
      createdByName: "Mahesh Thakur",
      createdAt: at(180),
      updatedAt: at(150),
      history: [
        {
          id: evt(),
          action: "created",
          from: null,
          to: "Draft",
          actorId: "usr_mahesh",
          actorName: "Mahesh Thakur",
          actorRole: "Creator",
          at: at(180),
        },
        {
          id: evt(),
          action: "submit",
          from: "Draft",
          to: "Submitted",
          actorId: "usr_mahesh",
          actorName: "Mahesh Thakur",
          actorRole: "Creator",
          at: at(150),
        },
      ],
    },
    {
      id: id(),
      title: "Add SSO to the internal admin panel",
      description:
        "Admins currently sign in with a shared password. We want Google SSO for the admin panel with a role mapping table, so access can be granted per person.",
      status: "Approved",
      priority: "High",
      category: "Access",
      requestedBy: "Arun Verma",
      dueDate: at(0).slice(0, 10),
      createdBy: "usr_arun",
      createdByName: "Arun Verma",
      createdAt: at(1440),
      updatedAt: at(1200),
      reviewerId: "usr_priya",
      reviewerName: "Priya Nair",
      reviewComment: "Approved. Please keep the shared password path as a fallback for one release.",
      decidedAt: at(1200),
      history: [
        {
          id: evt(),
          action: "created",
          from: null,
          to: "Draft",
          actorId: "usr_arun",
          actorName: "Arun Verma",
          actorRole: "Creator",
          at: at(1440),
        },
        {
          id: evt(),
          action: "submit",
          from: "Draft",
          to: "Submitted",
          actorId: "usr_arun",
          actorName: "Arun Verma",
          actorRole: "Creator",
          at: at(1300),
        },
        {
          id: evt(),
          action: "approve",
          from: "Submitted",
          to: "Approved",
          actorId: "usr_priya",
          actorName: "Priya Nair",
          actorRole: "Reviewer",
          comment: "Approved. Please keep the shared password path as a fallback for one release.",
          at: at(1200),
        },
      ],
    },
    {
      id: id(),
      title: "Move the cron jobs to a queue",
      description:
        "Nightly jobs collide when a report run takes longer than usual. Move them to a queue with retries and a dead letter list we can inspect.",
      status: "Draft",
      priority: "Medium",
      category: "Infrastructure",
      requestedBy: "Priya Nair",
      dueDate: at(0).slice(0, 10),
      createdBy: "usr_mahesh",
      createdByName: "Mahesh Thakur",
      createdAt: at(60),
      updatedAt: at(60),
      history: [
        {
          id: evt(),
          action: "created",
          from: null,
          to: "Draft",
          actorId: "usr_mahesh",
          actorName: "Mahesh Thakur",
          actorRole: "Creator",
          at: at(60),
        },
      ],
    },
    {
      id: id(),
      title: "Delete the legacy staging database",
      description:
        "The old staging database has not been used since the migration in March. Requesting permission to delete it and reclaim the disk.",
      status: "Rejected",
      priority: "Low",
      category: "Data",
      requestedBy: "Arun Verma",
      dueDate: at(0).slice(0, 10),
      createdBy: "usr_arun",
      createdByName: "Arun Verma",
      createdAt: at(2880),
      updatedAt: at(2700),
      reviewerId: "usr_priya",
      reviewerName: "Priya Nair",
      reviewComment: "Not yet: a team is still reading logs from it. Re-submit in January.",
      decidedAt: at(2700),
      history: [
        {
          id: evt(),
          action: "created",
          from: null,
          to: "Draft",
          actorId: "usr_arun",
          actorName: "Arun Verma",
          actorRole: "Creator",
          at: at(2880),
        },
        {
          id: evt(),
          action: "submit",
          from: "Draft",
          to: "Submitted",
          actorId: "usr_arun",
          actorName: "Arun Verma",
          actorRole: "Creator",
          at: at(2760),
        },
        {
          id: evt(),
          action: "reject",
          from: "Submitted",
          to: "Rejected",
          actorId: "usr_priya",
          actorName: "Priya Nair",
          actorRole: "Reviewer",
          comment: "Not yet: a team is still reading logs from it. Re-submit in January.",
          at: at(2700),
        },
      ],
    },
  ];

  for (const sample of samples) {
    await store.create(sample);
  }
}
