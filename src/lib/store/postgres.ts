import { Pool, type PoolClient } from "pg";

import type { RequestListFilter, RequestRecord, RequestStore } from "@/lib/store/types";

const CREATE_TABLE = `
  create table if not exists requests (
    id text primary key,
    title text not null,
    description text not null,
    status text not null,
    created_by text not null,
    created_by_name text not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    reviewer_id text,
    reviewer_name text,
    review_comment text,
    decided_at timestamptz,
    history jsonb not null default '[]'::jsonb
  );
`;

interface RequestRow {
  id: string;
  title: string;
  description: string;
  status: string;
  created_by: string;
  created_by_name: string;
  created_at: Date;
  updated_at: Date;
  reviewer_id: string | null;
  reviewer_name: string | null;
  review_comment: string | null;
  decided_at: Date | null;
  history: RequestRecord["history"];
}

/**
 * PostgreSQL store, used when DATABASE_URL is set (Supabase, Neon, local
 * Postgres). The schema is created on first use so a fresh database works with
 * no migration step.
 */
class PostgresRequestStore implements RequestStore {
  readonly driver = "postgres" as const;
  private readonly pool: Pool;
  private ready: Promise<void> | null = null;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      ssl: connectionString.includes("sslmode=disable") ? undefined : { rejectUnauthorized: false },
      max: 3,
    });
  }

  private async init(): Promise<void> {
    if (!this.ready) {
      this.ready = this.withClient(async (client) => {
        await client.query(CREATE_TABLE);
      });
    }

    return this.ready;
  }

  private async withClient<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      return await run(client);
    } finally {
      client.release();
    }
  }

  async list(filter: RequestListFilter = {}): Promise<RequestRecord[]> {
    await this.init();

    const clauses: string[] = [];
    const values: unknown[] = [];

    if (filter.createdBy) {
      values.push(filter.createdBy);
      clauses.push(`created_by = $${values.length}`);
    }

    if (filter.status) {
      values.push(filter.status);
      clauses.push(`status = $${values.length}`);
    }

    const where = clauses.length ? `where ${clauses.join(" and ")}` : "";
    const { rows } = await this.pool.query<RequestRow>(
      `select * from requests ${where} order by created_at desc`,
      values,
    );

    return rows.map(toRecord);
  }

  async findById(id: string): Promise<RequestRecord | null> {
    await this.init();
    const { rows } = await this.pool.query<RequestRow>("select * from requests where id = $1", [id]);
    return rows.length ? toRecord(rows[0]) : null;
  }

  async create(record: RequestRecord): Promise<RequestRecord> {
    await this.init();
    await this.pool.query(
      `insert into requests (
        id, title, description, status, created_by, created_by_name,
        created_at, updated_at, reviewer_id, reviewer_name, review_comment, decided_at, history
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        record.id,
        record.title,
        record.description,
        record.status,
        record.createdBy,
        record.createdByName,
        record.createdAt,
        record.updatedAt,
        record.reviewerId ?? null,
        record.reviewerName ?? null,
        record.reviewComment ?? null,
        record.decidedAt ?? null,
        JSON.stringify(record.history),
      ],
    );

    return record;
  }

  async save(record: RequestRecord): Promise<RequestRecord> {
    await this.init();
    await this.pool.query(
      `update requests set
        title = $2,
        description = $3,
        status = $4,
        updated_at = $5,
        reviewer_id = $6,
        reviewer_name = $7,
        review_comment = $8,
        decided_at = $9,
        history = $10
      where id = $1`,
      [
        record.id,
        record.title,
        record.description,
        record.status,
        record.updatedAt,
        record.reviewerId ?? null,
        record.reviewerName ?? null,
        record.reviewComment ?? null,
        record.decidedAt ?? null,
        JSON.stringify(record.history),
      ],
    );

    return record;
  }

  async count(): Promise<number> {
    await this.init();
    const { rows } = await this.pool.query<{ count: string }>("select count(*)::text as count from requests");
    return Number(rows[0]?.count ?? 0);
  }
}

function toRecord(row: RequestRow): RequestRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status as RequestRecord["status"],
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    reviewerId: row.reviewer_id ?? undefined,
    reviewerName: row.reviewer_name ?? undefined,
    reviewComment: row.review_comment ?? undefined,
    decidedAt: row.decided_at ? new Date(row.decided_at).toISOString() : undefined,
    history: row.history ?? [],
  };
}

const globalForPg = globalThis as unknown as { __postgresStore?: PostgresRequestStore };

export function getPostgresStore(connectionString: string): PostgresRequestStore {
  if (!globalForPg.__postgresStore) {
    globalForPg.__postgresStore = new PostgresRequestStore(connectionString);
  }

  return globalForPg.__postgresStore;
}
