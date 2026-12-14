// Write-once journal of suppression changes in R2 (ADR-0008, 2.6a).
//
// Why: backups restore the database to an earlier moment. A removal made after that backup would
// silently disappear. Every suppression change is also written here; after any restore, replaying
// the journal puts back every suppression (and lift) the restored database is missing.
// Entries hold hashes and record references only, never personal identifiers.

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

/** The slice of R2 we use (R2Bucket satisfies it; tests use an in-memory map). */
export type JournalStore = {
  put(key: string, value: string): Promise<unknown>;
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  list(opts: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
};

export const JOURNAL_PREFIX = "privacy/suppression-journal/";

export type JournalEntry =
  | { action: "applied"; at: string; row: Record<string, unknown> & { id: string } }
  | { action: "lifted"; at: string; id: string; closed_by: string; close_basis: string }
  | { action: "superseded"; at: string; id: string; closed_by: string; superseded_by: string };

export async function journalWrite(store: JournalStore, e: JournalEntry) {
  const id = e.action === "applied" ? e.row.id : e.id;
  // Sortable by time; unique per change.
  await store.put(`${JOURNAL_PREFIX}${e.at}_${id}_${e.action}.json`, JSON.stringify(e));
}

/**
 * Re-applies journal entries the database is missing (after a restore). Safe to run any time:
 * entries already reflected are skipped. Lifts are only re-applied to suppressions that exist.
 */
export async function replayJournal(core: Db, store: JournalStore, actor: string): Promise<{ scanned: number; restored: number; lifted: number; superseded: number }> {
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await store.list({ prefix: JOURNAL_PREFIX, cursor, limit: 1000 });
    keys.push(...page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  keys.sort();
  let restored = 0;
  let lifted = 0;
  let superseded = 0;
  for (const k of keys) {
    const obj = await store.get(k);
    if (!obj) continue;
    const e = JSON.parse(await obj.text()) as JournalEntry;
    const at = nowIso();
    if (e.action === "applied") {
      const r = e.row as Record<string, string | number | null> & { id: string };
      const ins = await core
        .prepare(
          `INSERT INTO suppression_registry (id, kind, scheme, key_version, value_hash, ref, fields, effect, restrict_until, basis, request_ref, created_at, created_by)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM suppression_registry WHERE id = ?)
             AND NOT EXISTS (SELECT 1 FROM suppression_registry WHERE status = 'active' AND kind = ? AND scheme = ? AND COALESCE(key_version, 0) = COALESCE(?, 0)
                             AND COALESCE(value_hash, '') = COALESCE(?, '') AND COALESCE(ref, '') = COALESCE(?, '') AND COALESCE(fields, '') = COALESCE(?, ''))`,
        )
        .bind(r.id, r.kind, r.scheme, r.key_version, r.value_hash, r.ref, r.fields, r.effect, r.restrict_until, r.basis, r.request_ref, r.created_at, r.created_by, r.id, r.kind, r.scheme, r.key_version, r.value_hash, r.ref, r.fields)
        .run();
      if (ins.meta.changes) {
        restored++;
        await core.prepare("INSERT INTO suppression_events (suppression_id, action, actor, reason, at) VALUES (?, 'replayed', ?, 'Restored from the suppression journal', ?)").bind(r.id, actor, at).run();
      }
    } else {
      const status = e.action === "lifted" ? "lifted" : "superseded";
      const upd = await core
        .prepare(`UPDATE suppression_registry SET status = ?, closed_at = ?, closed_by = ?, close_basis = ?, superseded_by = ? WHERE id = ? AND status = 'active'`)
        .bind(status, e.at, e.closed_by, e.action === "lifted" ? e.close_basis : "Re-keyed to a keyed hash", e.action === "superseded" ? e.superseded_by : null, e.id)
        .run();
      if (upd.meta.changes) {
        if (e.action === "lifted") lifted++;
        else superseded++;
        await core.prepare("INSERT INTO suppression_events (suppression_id, action, actor, reason, at) VALUES (?, 'replayed', ?, ?, ?)").bind(e.id, actor, `Re-applied ${e.action} from the journal`, at).run();
      }
    }
  }
  if (restored || lifted || superseded)
    await auditStatement(core, { actor, action: "privacy.suppression_replayed", targetType: "suppression", targetId: "journal", detail: { scanned: keys.length, restored, lifted, superseded } }).run();
  return { scanned: keys.length, restored, lifted, superseded };
}

/** In-memory store for tests. */
export function memoryJournal(): JournalStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async put(k, v) {
      data.set(k, v);
    },
    async get(k) {
      const v = data.get(k);
      return v === undefined ? null : { text: async () => v };
    },
    async list({ prefix }) {
      return { objects: [...data.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), truncated: false };
    },
  };
}
