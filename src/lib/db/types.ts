// The small slice of the Cloudflare D1 API our code uses. D1Database satisfies it,
// and tests run the same code against a real SQLite database (see sqlite-d1.testutil.ts).

export type DbRunResult = { meta: { changes?: number; last_row_id?: number } };
/** In a batch, statements that return rows (SELECT) carry them, as in D1. */
export type DbBatchResult = DbRunResult & { results?: unknown[] };

export interface DbStatement {
  bind(...values: unknown[]): DbStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<DbRunResult>;
}

export interface Db {
  prepare(sql: string): DbStatement;
  /** Runs all statements in one transaction: all succeed or none do. */
  batch(statements: DbStatement[]): Promise<DbBatchResult[]>;
}

export const nowIso = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

/** True for SQLite UNIQUE constraint failures (same message text in D1). */
export function isUniqueViolation(e: unknown, column?: string): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes("UNIQUE constraint failed") && (!column || msg.includes(column));
}
