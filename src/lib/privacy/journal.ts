// Write-once journal of suppression changes in R2, plus a "head" marker (ADR-0008, 2.6a).
//
// Why: backups restore the database to an earlier moment. A removal made after that backup must
// not come back. Every change is written here too, and the head records the time of the newest
// change. Before any privacy check, the database's newest change is compared with the head: if the
// database is behind (a restore), it is reconciled from the journal first, and if that can't be
// done, every check fails closed. So there is no window in which a restored database can serve a
// removed person. Entries hold hashes and record references only, never personal identifiers.

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

/** The slice of R2 we use (R2Bucket satisfies it; tests use an in-memory store). */
export type JournalStore = {
  put(key: string, value: string, opts?: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } }): Promise<unknown>;
  get(key: string): Promise<{ text(): Promise<string>; etag: string } | null>;
  list(opts: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
};

export const JOURNAL_PREFIX = "privacy/suppression-journal/";
export const HEAD_KEY = "privacy/suppression-journal-head.json";

export type JournalEntry =
  | { action: "applied"; at: string; row: Record<string, unknown> & { id: string } }
  | { action: "lifted"; at: string; id: string; closed_by: string; close_basis: string }
  | { action: "superseded"; at: string; id: string; closed_by: string; superseded_by: string };

export class PrivacyUnavailable extends Error {
  constructor(reason: string) {
    super(`Privacy checks unavailable: ${reason}`);
    this.name = "PrivacyUnavailable";
  }
}

const entryKey = (e: JournalEntry) => `${JOURNAL_PREFIX}${e.at}_${e.action === "applied" ? e.row.id : e.id}_${e.action}.json`;

/** Writes the entry, then moves the head forward (never backwards). Retries briefly; throws if it can't. */
export async function journalWrite(store: JournalStore, e: JournalEntry) {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      await store.put(entryKey(e), JSON.stringify(e));
      await advanceHead(store, e.at);
      return;
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 50 * (i + 1)));
    }
  }
  throw last;
}

async function advanceHead(store: JournalStore, at: string) {
  for (let i = 0; i < 8; i++) {
    const cur = await store.get(HEAD_KEY);
    const curAt = cur ? (JSON.parse(await cur.text()) as { at: string }).at : "";
    if (curAt >= at) return;
    // Conditional write: only if nobody changed the head since we read it (else retry).
    const ok = await store.put(HEAD_KEY, JSON.stringify({ at }), { onlyIf: cur ? { etagMatches: cur.etag } : { etagDoesNotMatch: "*" } });
    if (ok) return;
  }
  throw new Error("Couldn't advance the suppression journal head");
}

export async function readHead(store: JournalStore): Promise<string> {
  const h = await store.get(HEAD_KEY);
  return h ? (JSON.parse(await h.text()) as { at: string }).at : "";
}

/**
 * Starts reading the journal head now; never rejects (the error is returned). Lets a request start
 * this storage read while it does other work: it is still read fresh for that request and compared
 * with the database afterwards, so nothing is cached between requests.
 */
export type HeadRead = Promise<{ at: string; error: unknown }>;
export function startHeadRead(store: JournalStore): HeadRead {
  return readHead(store).then(
    (at) => ({ at, error: null as unknown }),
    (error: unknown) => ({ at: "", error }),
  );
}

/** Time of the newest suppression change the database knows about. */
export const LATEST_CHANGE_SQL = "SELECT MAX(x) AS at FROM (SELECT MAX(created_at) AS x FROM suppression_registry UNION ALL SELECT MAX(closed_at) FROM suppression_registry)";
export async function dbLatestChange(core: Db): Promise<string> {
  const r = await core.prepare(LATEST_CHANGE_SQL).first<{ at: string | null }>();
  return r?.at ?? "";
}

/**
 * Called before every privacy check. If the database is behind the journal (it was restored), it is
 * reconciled first; if storage can't be read or reconciliation doesn't catch up, throws
 * PrivacyUnavailable so the caller serves nothing.
 */
export async function ensureReconciled(core: Db, store: JournalStore): Promise<void> {
  let head: string;
  try {
    head = await readHead(store);
  } catch (e) {
    throw new PrivacyUnavailable(`suppression journal unreadable (${String(e).slice(0, 80)})`);
  }
  if (!head || (await dbLatestChange(core)) >= head) return;
  try {
    await replayJournal(core, store, "system:reconcile-before-read");
  } catch (e) {
    throw new PrivacyUnavailable(`reconciliation failed (${String(e).slice(0, 80)})`);
  }
  if ((await dbLatestChange(core)) < head) throw new PrivacyUnavailable("database is behind the suppression journal");
}

/**
 * Re-applies journal entries the database is missing (after a restore). Safe to run any time:
 * entries already reflected are skipped, and entries are applied in time order, so a newer decision
 * (a lift, a re-key) always ends up on top of the older one it changed. An entry never overwrites a
 * row the database already has.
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
          `INSERT INTO suppression_registry (id, kind, scheme, key_version, value_hash, ref, fields, effect, restrict_until, basis, request_ref, created_at, created_by, journaled_at)
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM suppression_registry WHERE id = ?)
             AND NOT EXISTS (SELECT 1 FROM suppression_registry WHERE status = 'active' AND kind = ? AND scheme = ? AND COALESCE(key_version, 0) = COALESCE(?, 0)
                             AND COALESCE(value_hash, '') = COALESCE(?, '') AND COALESCE(ref, '') = COALESCE(?, '') AND COALESCE(fields, '') = COALESCE(?, ''))`,
        )
        .bind(r.id, r.kind, r.scheme, r.key_version, r.value_hash, r.ref, r.fields, r.effect, r.restrict_until, r.basis, r.request_ref, r.created_at, r.created_by, at, r.id, r.kind, r.scheme, r.key_version, r.value_hash, r.ref, r.fields)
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

/**
 * Journals database changes whose journal write failed earlier (journaled_at IS NULL). Run by the
 * cron. Until then they protect from the database alone; the head can't move past them, because
 * the head only moves when a journal write succeeds.
 */
type RegistryRow = Record<string, string | number | null> & { id: string; created_at: string; status: string; closed_at: string | null; closed_by: string | null; close_basis: string | null; superseded_by: string | null };

/** Journals one registry row (its creation and, if closed, its closing) and marks it journaled. Throws on failure. */
export async function journalRow(core: Db, store: JournalStore, r: RegistryRow): Promise<void> {
  const { journaled_at: _skip, status, closed_at, closed_by, close_basis, superseded_by, ...row } = r;
  void _skip;
  await journalWrite(store, { action: "applied", at: r.created_at, row: row as typeof row & { id: string } });
  if (status === "lifted" && closed_at) await journalWrite(store, { action: "lifted", at: closed_at, id: r.id, closed_by: closed_by!, close_basis: close_basis! });
  if (status === "superseded" && closed_at) await journalWrite(store, { action: "superseded", at: closed_at, id: r.id, closed_by: closed_by!, superseded_by: superseded_by! });
  await core.prepare("UPDATE suppression_registry SET journaled_at = ? WHERE id = ?").bind(nowIso(), r.id).run();
}

/**
 * Journals database changes whose journal write failed earlier (journaled_at IS NULL). Run by the
 * cron. Such changes were never acknowledged as complete (see applySuppression), but they already
 * protect from the database.
 */
export async function journalPending(core: Db, store: JournalStore): Promise<number> {
  const { results } = await core.prepare("SELECT * FROM suppression_registry WHERE journaled_at IS NULL ORDER BY created_at LIMIT 500").all<RegistryRow>();
  for (const r of results) await journalRow(core, store, r);
  return results.length;
}

/** In-memory store for tests (supports etags and conditional writes like R2). */
export function memoryJournal(): JournalStore & { data: Map<string, string>; failWrites: boolean; failReads: boolean } {
  const data = new Map<string, string>();
  const etags = new Map<string, string>();
  let n = 0;
  const store = {
    data,
    failWrites: false,
    failReads: false,
    async put(k: string, v: string, opts?: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } }) {
      if (store.failWrites) throw new Error("R2 unavailable (test)");
      if (opts?.onlyIf?.etagMatches !== undefined && etags.get(k) !== opts.onlyIf.etagMatches) return null;
      if (opts?.onlyIf?.etagDoesNotMatch === "*" && etags.has(k)) return null;
      data.set(k, v);
      etags.set(k, String(++n));
      return { key: k };
    },
    async get(k: string) {
      if (store.failReads) throw new Error("R2 unavailable (test)");
      const v = data.get(k);
      return v === undefined ? null : { text: async () => v, etag: etags.get(k)! };
    },
    async list({ prefix }: { prefix: string }) {
      if (store.failReads) throw new Error("R2 unavailable (test)");
      return { objects: [...data.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), truncated: false };
    },
  };
  return store;
}
