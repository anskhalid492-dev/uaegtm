// The global suppression service (Phase 2.6a, ADR-0008).
//
// One place answers "may this person, or this field of theirs, be shown, revealed, exported,
// enriched or imported?". Every data path asks it on the server: search, previews, reveals,
// earlier unlocks, saved lists, exports, the API, enrichment and imports. A suppression applies to
// every workspace at once (it's about the person, not a customer).
//
// Storage rules: personal identifiers only as keyed hashes (see keys.ts); internal record
// references as-is. Every change is journalled to R2 so a database restore can't undo a removal.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { email as normEmail, linkedin as normLinkedin, phone as normPhone } from "@/lib/imports/normalize";
import { hmacHex, sha256Hex, type PrivacyKeys } from "./keys";
import { ensureReconciled, journalRow, journalWrite, LATEST_CHANGE_SQL, PrivacyUnavailable, startHeadRead, type HeadRead, type JournalStore } from "./journal";

export type IdentifierKind = "email" | "phone" | "linkedin" | "identity";
export type Identifier = { kind: IdentifierKind; value: string };
export type RefKind = "contact_id" | "source_record";
export type Basis = "removal_request" | "objection" | "restriction" | "consent_withdrawn" | "opt_out" | "legal" | "bounce" | "admin";
/** "legacy" is only carried over when a migrated entry is re-keyed; never chosen by a person. */
type StoredBasis = Basis | "legacy";
export type Effect = "suppress" | "restrict";

/** Everything we know that identifies one subject (a person/contact record). */
export type Subject = { contactIds?: string[]; sourceRecords?: string[]; identifiers?: Identifier[] };
/** What's blocked for a subject: the whole record, or some fields. Absent = nothing blocked. */
export type Blocked = "all" | Set<string>;

export type PrivacyCtx = { core: Db; keys: PrivacyKeys; journal: JournalStore };

// ---------- identifiers ----------

/** Canonical form used for hashing; null if the value isn't a valid identifier of that kind. */
export function normalizeIdentifier(kind: IdentifierKind, value: string): string | null {
  if (kind === "email") {
    const r = normEmail(value);
    return r.ok ? r.value : null;
  }
  if (kind === "phone") {
    const r = normPhone(value);
    return r.ok ? r.value : null;
  }
  if (kind === "linkedin") {
    const r = normLinkedin(value);
    return r.ok ? r.value : null;
  }
  // identity: a free-form identifying string (e.g. "full name|company"), compared case-insensitively.
  const v = value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  return v.length >= 3 && v.length <= 500 ? v : null;
}

type HashCandidate = { scheme: "hmac" | "sha256-legacy"; version: number | null; hash: string };

/** Every hash an identifier may be stored under: each key version, and the legacy unsalted hash. */
async function candidates(keys: PrivacyKeys, kind: IdentifierKind, normalized: string): Promise<HashCandidate[]> {
  const out: HashCandidate[] = [];
  for (const [v, k] of keys.keys) out.push({ scheme: "hmac", version: v, hash: await hmacHex(k, `${kind}:${normalized}`) });
  // Only the old list (0004) used unsalted SHA-256 of the bare value, and only for these kinds.
  if (kind !== "identity") out.push({ scheme: "sha256-legacy", version: null, hash: await sha256Hex(normalized) });
  return out;
}

async function currentHash(keys: PrivacyKeys, kind: IdentifierKind, normalized: string) {
  return hmacHex(keys.keys.get(keys.current)!, `${kind}:${normalized}`);
}

// ---------- applying and lifting ----------

export type SuppressionInput = {
  target: { kind: IdentifierKind; value: string } | { kind: RefKind; ref: string };
  /** null/empty = the whole record; otherwise only these fields (e.g. ["phone"]). */
  fields?: string[] | null;
  effect: Effect;
  /** Required for effect "restrict" (temporary restriction). */
  restrictUntil?: string | null;
  basis: StoredBasis;
  requestRef?: string | null;
  reason: string;
};

const FIELD = /^[a-z][a-z0-9_.]{0,63}$/;
const REF = /^[A-Za-z0-9_.:|/-]{3,300}$/;

export type Fail = { ok: false; code: "invalid" | "not_found" | "conflict" | "not_durable"; message: string; id?: string };
const fail = (code: Fail["code"], message: string): Fail => ({ ok: false, code, message });

/**
 * Adds a suppression (idempotent: an identical active one is returned as-is). The journal is
 * written BEFORE the database: if the database write then fails, a replay can only add a
 * suppression that was asked for (over-protecting), never lose one.
 */
export async function applySuppression(ctx: PrivacyCtx, input: SuppressionInput, actor: string, ip?: string | null): Promise<{ ok: true; id: string; existing: boolean } | Fail> {
  const reason = input.reason?.trim() ?? "";
  if (reason.length < 3 || reason.length > 500) return fail("invalid", "Give a reason (3 to 500 characters).");
  const fields = input.fields?.length ? [...new Set(input.fields)].sort() : null;
  if (fields && fields.some((f) => !FIELD.test(f))) return fail("invalid", "Invalid field name.");
  if (input.effect === "restrict") {
    if (!input.restrictUntil || Number.isNaN(Date.parse(input.restrictUntil)) || Date.parse(input.restrictUntil) <= Date.now()) return fail("invalid", "A temporary restriction needs a future end date.");
  }
  const restrictUntil = input.effect === "restrict" ? new Date(input.restrictUntil!).toISOString() : null;

  let kind: string, scheme: "hmac" | "ref", keyVersion: number | null, valueHash: string | null, ref: string | null;
  if ("value" in input.target) {
    const n = normalizeIdentifier(input.target.kind, input.target.value);
    if (!n) return fail("invalid", `That isn't a valid ${input.target.kind}.`);
    kind = input.target.kind;
    scheme = "hmac";
    keyVersion = ctx.keys.current;
    valueHash = await currentHash(ctx.keys, input.target.kind, n);
    ref = null;
  } else {
    if (!REF.test(input.target.ref)) return fail("invalid", "Invalid record reference.");
    kind = input.target.kind;
    scheme = "ref";
    keyVersion = null;
    valueHash = null;
    ref = input.target.ref;
  }

  const fieldsJson = fields ? JSON.stringify(fields) : null;
  const existing = await ctx.core
    .prepare(
      "SELECT id FROM suppression_registry WHERE status = 'active' AND kind = ? AND scheme = ? AND COALESCE(key_version, 0) = ? AND COALESCE(value_hash, '') = ? AND COALESCE(ref, '') = ? AND COALESCE(fields, '') = ?",
    )
    .bind(kind, scheme, keyVersion ?? 0, valueHash ?? "", ref ?? "", fieldsJson ?? "")
    .first<{ id: string }>();
  if (existing) return acknowledge(ctx, existing.id, true);

  const id = newId();
  const at = nowIso();
  const row = { id, kind, scheme, key_version: keyVersion, value_hash: valueHash, ref, fields: fieldsJson, effect: input.effect, restrict_until: restrictUntil, basis: input.basis, request_ref: input.requestRef ?? null, created_at: at, created_by: actor };
  // Journal first: if the database write then fails, a replay can only add a suppression that was
  // asked for (over-protecting). If the journal is down, the suppression is still applied now
  // (protection never waits for backup storage) and the cron journals it later (journaled_at NULL).
  let journaledAt: string | null = null;
  try {
    await journalWrite(ctx.journal, { action: "applied", at, row });
    journaledAt = nowIso();
  } catch (e) {
    console.error("suppression journal write failed; applying anyway, will retry", { id, error: String(e).slice(0, 120) });
  }
  try {
    await ctx.core.batch([
      ctx.core
        .prepare(
          "INSERT INTO suppression_registry (id, kind, scheme, key_version, value_hash, ref, fields, effect, restrict_until, basis, request_ref, created_at, created_by, journaled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(id, kind, scheme, keyVersion, valueHash, ref, fieldsJson, input.effect, restrictUntil, input.basis, input.requestRef ?? null, at, actor, journaledAt),
      ctx.core.prepare("INSERT INTO suppression_events (suppression_id, action, actor, reason, at) VALUES (?, 'applied', ?, ?, ?)").bind(id, actor, reason, at),
      // Audit: the suppression id and kind only, never the identifier.
      auditStatement(ctx.core, { actor, action: "privacy.suppression_applied", targetType: "suppression", targetId: id, ip, detail: { kind, effect: input.effect, basis: input.basis, fields, requestRef: input.requestRef ?? null, journaled: Boolean(journaledAt) } }, at),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) {
      const again = await ctx.core
        .prepare("SELECT id FROM suppression_registry WHERE status = 'active' AND kind = ? AND scheme = ? AND COALESCE(value_hash, '') = ? AND COALESCE(ref, '') = ? AND COALESCE(fields, '') = ?")
        .bind(kind, scheme, valueHash ?? "", ref ?? "", fieldsJson ?? "")
        .first<{ id: string }>();
      if (again) return acknowledge(ctx, again.id, true);
    }
    throw e;
  }
  return journaledAt ? { ok: true, id, existing: false } : acknowledge(ctx, id, false);
}

const NOT_DURABLE =
  "The suppression is applied in the database, but it could not be saved to backup storage, so it is not confirmed yet. Try again; until it is confirmed, don't tell the requester it is complete.";

/**
 * A suppression is acknowledged (ok: true) only once it is in the R2 journal as well as the
 * database, so a later database restore can't lose it. If the journal can't be written, the caller
 * gets "not_durable": the database already protects, the cron keeps retrying, and the request must
 * not be reported as complete.
 */
async function acknowledge(ctx: PrivacyCtx, id: string, existing: boolean): Promise<{ ok: true; id: string; existing: boolean } | Fail> {
  const row = await ctx.core.prepare("SELECT * FROM suppression_registry WHERE id = ?").bind(id).first<Parameters<typeof journalRow>[2]>();
  if (row && row.journaled_at === null) {
    try {
      await journalRow(ctx.core, ctx.journal, row);
    } catch {
      return { ok: false, code: "not_durable", message: NOT_DURABLE, id };
    }
  }
  return { ok: true, id, existing };
}

/**
 * Lifts a suppression. Deliberately demanding: a documented legal basis and a reason, recorded
 * as a new event (the original stays). Callers must also re-authenticate the admin (2.6c).
 * The database changes first, then the journal: if the journal write fails the lift is reported
 * as failed to journal and a later replay could re-apply it (over-protecting, never exposing).
 */
export async function liftSuppression(ctx: PrivacyCtx, id: string, basis: string, reason: string, actor: string, ip?: string | null): Promise<{ ok: true; journalPending?: true } | Fail> {
  const b = basis?.trim() ?? "";
  const r = reason?.trim() ?? "";
  if (b.length < 3 || b.length > 300) return fail("invalid", "State the legal basis for lifting this suppression.");
  if (r.length < 3 || r.length > 500) return fail("invalid", "Give a reason (3 to 500 characters).");
  const row = await ctx.core.prepare("SELECT status FROM suppression_registry WHERE id = ?").bind(id).first<{ status: string }>();
  if (!row) return fail("not_found", "Suppression not found.");
  if (row.status !== "active") return fail("conflict", "This suppression is no longer active.");
  const at = nowIso();
  try {
    await ctx.core.batch([
      ctx.core.prepare("UPDATE suppression_registry SET status = 'lifted', closed_at = ?, closed_by = ?, close_basis = ? WHERE id = ?").bind(at, actor, b, id),
      ctx.core.prepare("INSERT INTO suppression_events (suppression_id, action, actor, reason, at) VALUES (?, 'lifted', ?, ?, ?)").bind(id, actor, `${b}: ${r}`, at),
      auditStatement(ctx.core, { actor, action: "privacy.suppression_lifted", targetType: "suppression", targetId: id, ip, detail: { basis: b, reason: r } }, at),
    ]);
  } catch (e) {
    if (String(e).includes("suppression_closed")) return fail("conflict", "This suppression is no longer active.");
    throw e;
  }
  try {
    await journalWrite(ctx.journal, { action: "lifted", at, id, closed_by: actor, close_basis: b });
  } catch {
    // The lift is in effect. Until the journal has it, a restore would re-apply the suppression
    // (over-protecting, never exposing). Mark it for the cron to journal.
    await ctx.core.prepare("UPDATE suppression_registry SET journaled_at = NULL WHERE id = ?").bind(id).run();
    return { ok: true, journalPending: true };
  }
  return { ok: true };
}

// ---------- checking ----------

type Hashed = { subject: string; hashes: string[]; refs: string[]; legacy: Map<string, { kind: IdentifierKind; normalized: string }> };

async function hashSubjects(keys: PrivacyKeys, subjects: Map<string, Subject>): Promise<Hashed[]> {
  const out: Hashed[] = [];
  for (const [key, s] of subjects) {
    const hashes: string[] = [];
    const legacy = new Map<string, { kind: IdentifierKind; normalized: string }>();
    for (const id of s.identifiers ?? []) {
      const n = normalizeIdentifier(id.kind, id.value);
      if (!n) continue;
      for (const c of await candidates(keys, id.kind, n)) {
        hashes.push(c.hash);
        if (c.scheme === "sha256-legacy") legacy.set(c.hash, { kind: id.kind, normalized: n });
      }
    }
    const refs = [...(s.contactIds ?? []).map((r) => `contact_id:${r}`), ...(s.sourceRecords ?? []).map((r) => `source_record:${r}`)];
    out.push({ subject: key, hashes, refs, legacy });
  }
  return out;
}

/** Active now: permanent suppressions, and temporary restrictions that haven't ended. */
const ACTIVE = "r.status = 'active' AND (r.effect = 'suppress' OR r.restrict_until > ?)";

/**
 * What's blocked for each subject (only blocked subjects are returned). Used by every read path:
 * search results, previews, reveals, earlier unlocks, lists, exports, API, enrichment.
 */
/** `head`: a journal-head read this request already started (startHeadRead); started here otherwise. */
export async function checkSubjects(ctx: PrivacyCtx, subjects: Map<string, Subject>, now = new Date(), head?: HeadRead): Promise<Map<string, Blocked>> {
  // One round trip instead of three: the journal head (R2) is read while the database answers, in
  // one batch, both "newest change you know about" and the registry lookup. The fail-closed rule is
  // unchanged: if the head can't be read, or the database is behind it (a restore), nothing is
  // served until the database is reconciled, and then the lookup runs again.
  const headP = head ?? startHeadRead(ctx.journal);
  const hashed = await hashSubjects(ctx.keys, subjects);
  const allHashes = [...new Set(hashed.flatMap((h) => h.hashes))];
  const allRefs = [...new Set(hashed.flatMap((h) => h.refs))];
  // JSON arrays as one parameter each: no limit on how many identifiers are checked at once.
  const statements = [ctx.core.prepare(LATEST_CHANGE_SQL)];
  for (let i = 0; i < Math.max(allHashes.length, allRefs.length); i += 500) {
    statements.push(
      ctx.core
        .prepare(
          // Two indexed lookups (hash, ref) instead of one OR that scans every active entry.
          `SELECT r.kind, r.value_hash, r.ref, r.fields FROM suppression_registry r
            WHERE ${ACTIVE} AND r.value_hash IN (SELECT value FROM json_each(?))
           UNION
           SELECT r.kind, r.value_hash, r.ref, r.fields FROM suppression_registry r
            WHERE ${ACTIVE} AND r.ref IN (SELECT substr(value, instr(value, ':') + 1) FROM json_each(?)) AND (r.kind || ':' || r.ref) IN (SELECT value FROM json_each(?))`,
        )
        .bind(now.toISOString(), JSON.stringify(allHashes.slice(i, i + 500)), now.toISOString(), JSON.stringify(allRefs.slice(i, i + 500)), JSON.stringify(allRefs.slice(i, i + 500))),
    );
  }
  let results = await ctx.core.batch(statements);
  const h = await headP;
  if (h.error) throw new PrivacyUnavailable(`suppression journal unreadable (${String(h.error).slice(0, 80)})`);
  const latest = ((results[0]?.results?.[0] as { at: string | null } | undefined)?.at ?? "");
  if (h.at && latest < h.at) {
    await ensureReconciled(ctx.core, ctx.journal); // throws PrivacyUnavailable unless caught up
    results = await ctx.core.batch(statements);
  }
  const rows = results.slice(1).flatMap((r) => (r.results ?? []) as { kind: string; value_hash: string | null; ref: string | null; fields: string | null }[]);
  const blocked = new Map<string, Blocked>();
  for (const h of hashed) {
    let b: Blocked | undefined;
    for (const r of rows) {
      const hit = (r.value_hash && h.hashes.includes(r.value_hash)) || (r.ref && h.refs.includes(`${r.kind}:${r.ref}`));
      if (!hit) continue;
      if (!r.fields) {
        b = "all";
        break;
      }
      const set: Set<string> = b instanceof Set ? b : new Set<string>();
      for (const f of JSON.parse(r.fields) as string[]) set.add(f);
      b = set;
    }
    if (b) blocked.set(h.subject, b);
  }
  return blocked;
}

export const isBlocked = (b: Blocked | undefined, field?: string) => Boolean(b && (b === "all" || (field !== undefined && b.has(field))));

/**
 * A statement for a charge/reveal batch: it aborts the whole transaction ("suppressed") if any of
 * these subjects or fields is suppressed at commit time. This is what makes a reveal and a removal
 * arriving at the same moment safe: whichever commits second sees the other.
 */
export async function guardStatement(ctx: PrivacyCtx, subjects: { subject: Subject; fields: string[] }[], now = new Date()): Promise<DbStatement | null> {
  await ensureReconciled(ctx.core, ctx.journal);
  const map = new Map(subjects.map((s, i) => [String(i), s.subject]));
  const hashed = await hashSubjects(ctx.keys, map);
  const hashes = [...new Set(hashed.flatMap((h) => h.hashes))];
  const refs = [...new Set(hashed.flatMap((h) => h.refs))];
  if (!hashes.length && !refs.length) return null;
  const fields = [...new Set(subjects.flatMap((s) => s.fields))];
  return ctx.core
    .prepare(
      // Two indexed EXISTS (hash, ref) rather than one OR that scans every active entry.
      `INSERT INTO privacy_guard (blocked)
       SELECT EXISTS (SELECT 1 FROM suppression_registry r
         WHERE ${ACTIVE} AND r.value_hash IN (SELECT value FROM json_each(?))
           AND (r.fields IS NULL OR EXISTS (SELECT 1 FROM json_each(r.fields) f WHERE f.value IN (SELECT value FROM json_each(?)))))
       OR EXISTS (SELECT 1 FROM suppression_registry r
         WHERE ${ACTIVE} AND r.ref IN (SELECT substr(value, instr(value, ':') + 1) FROM json_each(?)) AND (r.kind || ':' || r.ref) IN (SELECT value FROM json_each(?))
           AND (r.fields IS NULL OR EXISTS (SELECT 1 FROM json_each(r.fields) f WHERE f.value IN (SELECT value FROM json_each(?)))))`,
    )
    .bind(now.toISOString(), JSON.stringify(hashes), JSON.stringify(fields), now.toISOString(), JSON.stringify(refs), JSON.stringify(refs), JSON.stringify(fields));
}

/**
 * Import/refresh check: which of these identifiers are suppressed (whole-record suppressions).
 * Matches on a legacy hash are re-keyed to the current key on the spot, so the old unsalted hashes
 * disappear as identifiers are seen again (nothing is lost: the legacy entry is marked superseded
 * only after its keyed replacement exists).
 */
export async function suppressedIdentifiers(ctx: PrivacyCtx, idents: Identifier[], actor = "import"): Promise<Set<string>> {
  const out = new Set<string>();
  const subjects = new Map<string, Subject>();
  for (const i of idents) {
    const n = normalizeIdentifier(i.kind, i.value);
    if (n) subjects.set(`${i.kind}:${i.value}`, { identifiers: [i] });
  }
  const blocked = await checkSubjects(ctx, subjects);
  for (const [k, b] of blocked) if (b === "all") out.add(k);
  if (out.size) await rekeyLegacy(ctx, idents.filter((i) => out.has(`${i.kind}:${i.value}`)), actor);
  return out;
}

async function rekeyLegacy(ctx: PrivacyCtx, idents: Identifier[], actor: string) {
  for (const i of idents) {
    if (i.kind === "identity") continue;
    const n = normalizeIdentifier(i.kind, i.value);
    if (!n) continue;
    const legacyHash = await sha256Hex(n);
    const { results } = await ctx.core
      .prepare("SELECT id, fields, effect, restrict_until, basis, request_ref FROM suppression_registry WHERE status = 'active' AND scheme = 'sha256-legacy' AND kind = ? AND value_hash = ?")
      .bind(i.kind, legacyHash)
      .all<{ id: string; fields: string | null; effect: Effect; restrict_until: string | null; basis: string; request_ref: string | null }>();
    for (const old of results) {
      const added = await applySuppression(
        ctx,
        { target: { kind: i.kind, value: i.value }, fields: old.fields ? JSON.parse(old.fields) : null, effect: old.effect, restrictUntil: old.restrict_until, basis: old.basis as StoredBasis, requestRef: old.request_ref, reason: "Re-keyed from the previous suppression list" },
        actor,
      );
      if (!added.ok) continue;
      const at = nowIso();
      await ctx.core.batch([
        ctx.core.prepare("UPDATE suppression_registry SET status = 'superseded', closed_at = ?, closed_by = ?, close_basis = 'Re-keyed to a keyed hash', superseded_by = ? WHERE id = ? AND status = 'active'").bind(at, actor, added.id, old.id),
        ctx.core.prepare("INSERT INTO suppression_events (suppression_id, action, actor, reason, at) VALUES (?, 'superseded', ?, ?, ?)").bind(old.id, actor, `Replaced by ${added.id}`, at),
      ]);
      try {
        await journalWrite(ctx.journal, { action: "superseded", at, id: old.id, closed_by: actor, superseded_by: added.id });
      } catch {
        await ctx.core.prepare("UPDATE suppression_registry SET journaled_at = NULL WHERE id = ?").bind(old.id).run();
      }
    }
  }
}
