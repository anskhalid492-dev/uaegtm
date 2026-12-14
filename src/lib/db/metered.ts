// Wraps a Db and adds up what D1 reports for every query: rows read, rows written (what D1 bills,
// index writes included) and the database size after the last write. Used by the cost test and the
// benchmark so costs are measured, never estimated.
import type { Db, DbRunResult, DbStatement } from "./types";

export type Meter = { rowsRead: number; rowsWritten: number; queries: number; sizeAfter: number | null };
export const newMeter = (): Meter => ({ rowsRead: 0, rowsWritten: 0, queries: 0, sizeAfter: null });

type Meta = { rows_read?: number; rows_written?: number; size_after?: number };
const INNER = Symbol("inner");

export function metered(db: Db, m: Meter): Db {
  const add = (meta: Meta | undefined) => {
    m.queries++;
    m.rowsRead += meta?.rows_read ?? 0;
    m.rowsWritten += meta?.rows_written ?? 0;
    if (typeof meta?.size_after === "number") m.sizeAfter = meta.size_after;
  };
  const wrap = (s: DbStatement): DbStatement => {
    const w = {
      bind: (...v: unknown[]) => wrap(s.bind(...v)),
      // first() returns no meta in D1; reads through first() are counted as one query only.
      first: async <T,>() => {
        m.queries++;
        return s.first<T>();
      },
      all: async <T,>() => {
        const r = await s.all<T>();
        add((r as unknown as { meta?: Meta }).meta);
        return r;
      },
      run: async () => {
        const r = await s.run();
        add(r.meta as Meta);
        return r;
      },
      [INNER]: s,
    };
    return w as unknown as DbStatement;
  };
  return {
    prepare: (sql: string) => wrap(db.prepare(sql)),
    batch: async (st: DbStatement[]): Promise<DbRunResult[]> => {
      const r = await db.batch(st.map((x) => (x as unknown as { [INNER]: DbStatement })[INNER] ?? x));
      for (const x of r) add(x.meta as Meta);
      return r;
    },
  };
}

export const diff = (a: Meter, b: Meter): Meter => ({ rowsRead: b.rowsRead - a.rowsRead, rowsWritten: b.rowsWritten - a.rowsWritten, queries: b.queries - a.queries, sizeAfter: b.sizeAfter });
