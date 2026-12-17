import { getMemoryStore } from "@/lib/store/memory";
import { getPostgresStore } from "@/lib/store/postgres";
import type { RequestStore } from "@/lib/store/types";

/**
 * Picks the storage driver once per process. PostgreSQL is used when
 * DATABASE_URL is present, otherwise the in-memory store keeps the app
 * self-contained.
 */
export function getStore(): RequestStore {
  const connectionString = process.env.DATABASE_URL?.trim();

  if (connectionString) {
    return getPostgresStore(connectionString);
  }

  return getMemoryStore();
}

export type { RequestRecord, RequestStore, HistoryEntry, RequestListFilter } from "@/lib/store/types";
