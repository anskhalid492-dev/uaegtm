// Test helper: a D1-compatible database backed by Node's built-in SQLite, with
// every migration in /migrations applied in order. Lets tests exercise the real
// schema (constraints, triggers, indexes) instead of mocks.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Db, DbRunResult, DbStatement } from "./types";

type Param = string | number | bigint | null | Uint8Array;

const MIGRATIONS = join(__dirname, "../../../migrations");

export type MigrationSet = "core" | "b2b" | "local" | "identity";

class Stmt implements DbStatement {
  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string,
    private readonly params: Param[] = [],
  ) {}

  bind(...values: unknown[]): DbStatement {
    for (const v of values) {
      if (v === undefined) throw new Error("D1_TYPE_ERROR: undefined is not a supported bind value");
    }
    return new Stmt(this.db, this.sql, values.map((v) => (typeof v === "boolean" ? Number(v) : v)) as Param[]);
  }
  async first<T>(): Promise<T | null> {
    return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }
  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[] };
  }
  async run(): Promise<DbRunResult> {
    return { meta: this.exec() };
  }
  /** As in a D1 batch: statements that return rows carry them. */
  batchItem(): { meta: ReturnType<Stmt["exec"]>; results?: unknown[] } {
    const st = this.db.prepare(this.sql);
    if (st.columns().length) return { meta: { changes: 0, last_row_id: 0, rows_written: 0 }, results: st.all(...this.params) };
    return { meta: this.exec() };
  }
  exec() {
    const r = this.db.prepare(this.sql).run(...this.params);
    // rows_written approximates D1's figure (D1 also counts index writes): real costs come from *.d1.test.ts.
    return { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid), rows_written: Number(r.changes) };
  }
}

export function createTestDb(set: MigrationSet = "core"): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON;");
  const dir = join(MIGRATIONS, set);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    raw.exec(readFileSync(join(dir, f), "utf8"));
  }
  return wrapTestDb(raw);
}

/** The D1-compatible wrapper around an existing SQLite database (e.g. one migrated part-way). */
export function wrapTestDb(raw: DatabaseSync): Db & { raw: DatabaseSync } {
  return {
    raw,
    prepare: (sql) => new Stmt(raw, sql),
    async batch(statements) {
      raw.exec("BEGIN");
      try {
        const out = statements.map((s) => (s as Stmt).batchItem());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
