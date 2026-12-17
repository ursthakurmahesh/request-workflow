import type { RequestListFilter, RequestRecord, RequestStore } from "@/lib/store/types";

/**
 * Process-memory store. Keeps the app runnable with no infrastructure, which is
 * what the brief asks for. Data is lost on restart and is not shared between
 * serverless instances.
 */
class MemoryRequestStore implements RequestStore {
  readonly driver = "memory" as const;
  private readonly records = new Map<string, RequestRecord>();

  async list(filter: RequestListFilter = {}): Promise<RequestRecord[]> {
    return [...this.records.values()]
      .filter((record) => (filter.createdBy ? record.createdBy === filter.createdBy : true))
      .filter((record) => (filter.status ? record.status === filter.status : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  async findById(id: string): Promise<RequestRecord | null> {
    const record = this.records.get(id);
    return record ? clone(record) : null;
  }

  async create(record: RequestRecord): Promise<RequestRecord> {
    this.records.set(record.id, clone(record));
    return clone(record);
  }

  async save(record: RequestRecord): Promise<RequestRecord> {
    this.records.set(record.id, clone(record));
    return clone(record);
  }

  async count(): Promise<number> {
    return this.records.size;
  }
}

function clone(record: RequestRecord): RequestRecord {
  return { ...record, history: record.history.map((entry) => ({ ...entry })) };
}

// Survives hot reloads in development and is reused across route invocations in
// the same Node process.
const globalForStore = globalThis as unknown as { __requestStore?: MemoryRequestStore };

export function getMemoryStore(): MemoryRequestStore {
  if (!globalForStore.__requestStore) {
    globalForStore.__requestStore = new MemoryRequestStore();
  }

  return globalForStore.__requestStore;
}
