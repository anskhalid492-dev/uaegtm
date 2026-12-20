// Contact reveals for B2B people and companies (Phase 3.4, C-56 §1), and for local businesses
// (founder, 2026-12-20): the same contact-point unlock, prices and checks; a business's main email
// and phone are the contact points linked to it as 'location' / 'main' in the identity database.
//
// - A contact value is decrypted only on the server. The browser gets a MASKED value until the
//   workspace has unlocked that contact point; then (and only then) the full value.
// - An unlock is per CONTACT POINT (product 'identity'): the same email or phone is never charged
//   twice in a workspace, whichever person, company or product shows it. Never shared across workspaces.
// - Charging goes through the existing credit service (quoteUnlock / confirmUnlock): atomic,
//   idempotent, refused with quote_changed when the price moved, and guarded by privacy_guard so a
//   removal that lands before the commit means no charge and no unlock.
// - Only published, visible records; never a suppressed person, value or source record; never real
//   data before L3; never in production before activation (access/settings.ts).

import { gate, getAccess } from "@/lib/access/settings";
import { confirmUnlock, entitledFields, quoteUnlock, refKey, type PrivacyPort, type Quote, type RecordRef } from "@/lib/credits/unlocks";
import { creditFail, type CreditFail } from "@/lib/credits/model";
import type { Db } from "@/lib/db/types";
import { decryptValue, type ContactKeys, type ContactKind } from "@/lib/identity/crypto";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";
import { checkSubjects, guardStatement, type PrivacyCtx, type Subject } from "@/lib/privacy/suppression";
import { sourceRefForms } from "@/lib/sources/key";
import { cachedStatuses, passes, verifyEmails, type VerifyDeps } from "@/lib/verification/service";
import { EV_LABELS, type EvDisplay, type EvStatus } from "@/lib/verification/types";

export type RevealField = "email" | "phone";
export const REVEAL_FIELDS: RevealField[] = ["email", "phone"];
/** Which kinds of link supply each field, by owner (C-54: a switchboard is never a person's phone). */
const ROLES: Record<"contact" | "company", Record<RevealField, string[]>> = {
  contact: { email: ["work_email", "personal"], phone: ["direct_phone"] },
  company: { email: ["generic_email"], phone: ["switchboard"] },
};
export const REF = /^(b2b:(ct|co)_[a-f0-9]{24}|local:loc_[A-Za-z0-9_-]{1,80})$/;
const j = (v: unknown) => JSON.stringify(v);

export type RevealDeps = {
  core: Db;
  b2b: Db;
  /** The Local Business database (local business reveals); absent where it isn't bound. */
  local?: Db;
  identity: Db;
  contactKeys: ContactKeys;
  privacy: PrivacyCtx;
  appEnv: string | undefined;
  /** Email verification (C-80): present only when an admin switched it on. */
  verify?: VerifyDeps | null;
};

/** "j•••@example.com" / "+971 5• ••• ••12": enough to recognise, never enough to use. */
export function mask(kind: ContactKind, value: string): string {
  if (kind === "email") {
    const at = value.lastIndexOf("@");
    if (at < 1) return "•••";
    return `${value[0]}•••@${value.slice(at + 1)}`;
  }
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+971") && digits.length >= 11) {
    const n = digits.slice(3);
    return `+971 ${n[0]}• ••• ••${n.slice(-2)}`;
  }
  if (digits.length < 6) return "•••";
  return `+${digits.slice(0, Math.max(1, digits.length - 9))} ••• ••${digits.slice(-2)}`;
}

export type Target = { ref: string; field: RevealField; cpId: string; kind: ContactKind; value: string; subject: Subject };
export type Owner = { ref: string; available: boolean; real: boolean; subject: Subject };

/** Owners that are published and visible, and whether their data is real (refused before L3). */
export async function owners(deps: RevealDeps, refs: string[]): Promise<Map<string, Owner>> {
  const people = refs.filter((r) => r.startsWith("b2b:ct_")).map((r) => r.slice(4));
  const companies = refs.filter((r) => r.startsWith("b2b:co_")).map((r) => r.slice(4));
  const places = refs.filter((r) => r.startsWith("local:loc_")).map((r) => r.slice(6));
  const [{ results: ps }, { results: cs }, { results: ls }] = await Promise.all([
    people.length
      ? deps.b2b
          .prepare("SELECT c.id, c.origin_source_id, c.origin_record_key, c.batch_id FROM contacts c JOIN search_people p ON p.contact_id = c.id WHERE c.id IN (SELECT value FROM json_each(?)) AND c.publish_status = 'published' AND p.visible = 1")
          .bind(j(people))
          .all<{ id: string; origin_source_id: string; origin_record_key: string; batch_id: string }>()
      : Promise.resolve({ results: [] as { id: string; origin_source_id: string; origin_record_key: string; batch_id: string }[] }),
    companies.length
      ? deps.b2b.prepare("SELECT c.id, c.batch_id FROM companies c JOIN search_companies s ON s.company_id = c.id WHERE c.id IN (SELECT value FROM json_each(?)) AND c.publish_status = 'published' AND s.visible = 1").bind(j(companies)).all<{ id: string; batch_id: string }>()
      : Promise.resolve({ results: [] as { id: string; batch_id: string }[] }),
    places.length && deps.local
      ? deps.local
          .prepare("SELECT l.id, l.origin_source_id, l.origin_record_key, l.batch_id FROM locations l JOIN search_local s ON s.location_id = l.id WHERE l.id IN (SELECT value FROM json_each(?)) AND l.publish_status = 'published' AND s.visible = 1")
          .bind(j(places))
          .all<{ id: string; origin_source_id: string; origin_record_key: string; batch_id: string }>()
      : Promise.resolve({ results: [] as { id: string; origin_source_id: string; origin_record_key: string; batch_id: string }[] }),
  ]);
  // Real or synthetic, from the source of the batch that created the record (each product has its own batches).
  const batches = [...new Set([...ps, ...cs].map((r) => r.batch_id))];
  const localBatches = [...new Set(ls.map((r) => r.batch_id))];
  const [{ results: b2bBs }, { results: localBs }] = await Promise.all([
    batches.length ? deps.b2b.prepare("SELECT batch_id, source_id FROM normalize_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(batches)).all<{ batch_id: string; source_id: string }>() : Promise.resolve({ results: [] as { batch_id: string; source_id: string }[] }),
    localBatches.length && deps.local ? deps.local.prepare("SELECT batch_id, source_id FROM normalize_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(localBatches)).all<{ batch_id: string; source_id: string }>() : Promise.resolve({ results: [] as { batch_id: string; source_id: string }[] }),
  ]);
  const bs = [...b2bBs, ...localBs];
  const { results: srcs } = bs.length ? await deps.core.prepare("SELECT id, data_kind FROM data_sources WHERE id IN (SELECT value FROM json_each(?))").bind(j(bs.map((b) => b.source_id))).all<{ id: string; data_kind: string }>() : { results: [] };
  const kindOf = new Map(srcs.map((s) => [s.id, s.data_kind]));
  const sourceOf = new Map(bs.map((b) => [b.batch_id, b.source_id]));
  const real = (batch: string) => kindOf.get(sourceOf.get(batch) ?? "") !== "synthetic";
  const forms = await sourceRefForms(deps.core, [...ps, ...ls].map((p) => `${p.origin_source_id}:${p.origin_record_key}`));
  const out = new Map<string, Owner>(refs.map((r) => [r, { ref: r, available: false, real: true, subject: {} }]));
  ps.forEach((p, i) => out.set(`b2b:${p.id}`, { ref: `b2b:${p.id}`, available: true, real: real(p.batch_id), subject: { sourceRecords: forms[i], contactIds: [`b2b:contact:${p.id}`] } }));
  for (const c of cs) out.set(`b2b:${c.id}`, { ref: `b2b:${c.id}`, available: true, real: real(c.batch_id), subject: {} });
  ls.forEach((l, i) => out.set(`local:${l.id}`, { ref: `local:${l.id}`, available: true, real: real(l.batch_id), subject: { sourceRecords: forms[ps.length + i] } }));
  return out;
}

/** The contact point behind each (owner, field), with its value decrypted in memory (server only). */
export async function targets(deps: RevealDeps, own: Map<string, Owner>, fields: RevealField[]): Promise<Target[]> {
  const refs = [...own.values()].filter((o) => o.available).map((o) => o.ref);
  if (!refs.length) return [];
  const { results } = await deps.identity
    .prepare(
      `SELECT l.owner_ref, l.owner_type, l.role, c.id, c.kind, c.value_enc, c.enc_key_version FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id
       WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND l.valid_to IS NULL AND c.value_enc <> '' ORDER BY l.owner_ref, l.role, c.id`,
    )
    .bind(j(refs))
    .all<{ owner_ref: string; owner_type: "contact" | "company" | "location"; role: string; id: string; kind: ContactKind; value_enc: string; enc_key_version: number }>();
  // Rows by owner (one pass): a lookup per owner instead of a scan of every row, which was
  // quadratic (measured ~3.8 s CPU for 10,000 records).
  const byOwner = new Map<string, typeof results>();
  for (const r of results) {
    const list = byOwner.get(r.owner_ref);
    if (list) list.push(r);
    else byOwner.set(r.owner_ref, [r]);
  }
  const out: Target[] = [];
  for (const ref of refs)
    for (const field of fields) {
      const mine = byOwner.get(ref) ?? [];
      // Local businesses: the first main email or phone linked to the business (WhatsApp is not a reveal field).
      // B2B: first matching kind in priority order (e.g. a work email before a personal one).
      const row = ref.startsWith("local:")
        ? mine.find((r) => r.owner_type === "location" && r.role === "main" && r.kind === field)
        : ROLES[ref.startsWith("b2b:ct_") ? "contact" : "company"][field].map((role) => mine.find((r) => r.role === role && r.owner_type === (ref.startsWith("b2b:ct_") ? "contact" : "company"))).find(Boolean);
      if (!row) continue;
      const value = await decryptValue(deps.contactKeys, row.kind, row.value_enc, row.enc_key_version);
      const o = own.get(ref)!;
      out.push({ ref, field, cpId: row.id, kind: row.kind, value, subject: { ...o.subject, identifiers: [{ kind: row.kind === "email" ? "email" : "phone", value }] } });
    }
  return out;
}

export const cpRef = (t: Target): RecordRef => ({ product: "identity", recordType: "cp", recordId: t.cpId });

/** The credit service's view of privacy for these targets: a read check and the commit-time guard. */
export function port(deps: RevealDeps, ts: Target[]): PrivacyPort {
  const byCp = new Map<string, Target[]>();
  for (const t of ts) byCp.set(t.cpId, [...(byCp.get(t.cpId) ?? []), t]);
  const merged = (cp: string): Subject => {
    const list = byCp.get(cp) ?? [];
    return { sourceRecords: list.flatMap((t) => t.subject.sourceRecords ?? []), contactIds: list.flatMap((t) => t.subject.contactIds ?? []), identifiers: list.flatMap((t) => t.subject.identifiers ?? []).slice(0, 1) };
  };
  // A port lives for one request: each contact point is checked once per request, not once per
  // quote (a 10,000-record export quotes several times). The commit itself is still guarded inside
  // the charge batch (guard below), so a removal that lands meanwhile still blocks the charge.
  const seen = new Map<string, "all" | Set<string> | null>();
  return {
    check: async (refs) => {
      const missing = refs.filter((r) => !seen.has(refKey(r)));
      if (missing.length) {
        const b = await checkSubjects(deps.privacy, new Map(missing.map((r) => [refKey(r), merged(r.recordId)])));
        for (const r of missing) seen.set(refKey(r), b.get(refKey(r)) ?? null);
      }
      const out = new Map<string, "all" | Set<string>>();
      for (const r of refs) {
        const v = seen.get(refKey(r));
        if (v) out.set(refKey(r), v);
      }
      return out;
    },
    guard: async (items) => guardStatement(deps.privacy, items.map((i) => ({ subject: merged(i.ref.recordId), fields: i.fields }))),
  };
}

export type RevealLine = { ref: string; field: RevealField; state: "unlocked" | "new" | "unavailable" | "failed_verification"; verification?: EvStatus };
export type RevealPreview = { quote: Quote; lines: RevealLine[]; selected: number; unavailableRecords: number; verification: { enabled: boolean; failed: number } };

/**
 * Emails this workspace hasn't unlocked yet whose cached (unexpired) verification fails the policy:
 * they're left out of the quote and never charged. Only the cache is read here (no provider call).
 */
async function cachedFailures(deps: RevealDeps, ts: Target[], have: Set<string>): Promise<Map<string, EvStatus>> {
  const v = deps.verify;
  if (!v) return new Map();
  const newEmails = ts.filter((t) => t.kind === "email" && !have.has(`${refKey(cpRef(t))}|${t.kind}`));
  const cached = await cachedStatuses(deps.core, v.keys, newEmails.map((t) => t.value), v.now?.() ?? new Date());
  const out = new Map<string, EvStatus>();
  for (const t of newEmails) {
    const s = cached.get(t.value);
    if (s && !passes(s, v.settings)) out.set(t.cpId, s);
  }
  return out;
}

const withoutCps = <T extends { recordId: string }>(items: T[], cps: Set<string>) => items.filter((i) => !cps.has(i.recordId));
const listStatuses = (m: Map<string, EvStatus>) => [...new Set(m.values())].map((s) => EV_LABELS[s].toLowerCase()).join(", ");

/** Validated selection: owner refs and fields. */
function parse(raw: unknown, max: number): { refs: string[]; fields: RevealField[] } | CreditFail {
  const o = (raw ?? {}) as { refs?: unknown; fields?: unknown };
  if (!Array.isArray(o.refs) || !o.refs.length || o.refs.length > max || o.refs.some((r) => typeof r !== "string" || !REF.test(r))) return creditFail("invalid", `Select between 1 and ${max} records.`);
  if (!Array.isArray(o.fields) || !o.fields.length || o.fields.some((f) => !REVEAL_FIELDS.includes(f as RevealField))) return creditFail("invalid", "Choose what to reveal.");
  return { refs: [...new Set(o.refs as string[])], fields: [...new Set(o.fields as RevealField[])] };
}

async function prepare(deps: RevealDeps, raw: unknown) {
  const settings = await getAccess(deps.core);
  const g = gate("reveals", settings, deps.appEnv);
  if (!g.ok) return creditFail("action_disabled", g.message, 403);
  const sel = parse(raw, settings.maxBulkRevealRecords);
  if ("ok" in sel) return sel;
  const own = await owners(deps, sel.refs);
  // C-49 / L3: real data is never revealed before the legal review.
  if (!REAL_DATA_PROCESSING_APPROVED && [...own.values()].some((o) => o.available && o.real)) return creditFail("action_disabled", "Contact details from real data can't be revealed until the legal review is complete.", 403);
  const ts = await targets(deps, own, sel.fields);
  const items = [...new Map(ts.map((t) => [t.cpId, { product: "identity" as const, recordType: "cp", recordId: t.cpId, fields: [t.kind] }])).values()];
  return { sel, own, ts, items, privacy: port(deps, ts) };
}

/** The preview shown before any charge: what's already unlocked, what's new, the cost and the balance. */
export async function previewReveal(deps: RevealDeps, workspaceId: string, raw: unknown): Promise<{ ok: true; preview: RevealPreview } | CreditFail> {
  const p = await prepare(deps, raw);
  if ("ok" in p) return p;
  if (!p.items.length) return creditFail("invalid", "Nothing to reveal: no selected record has these details on file.");
  const have = await entitledFields(deps.core, workspaceId, p.items, p.privacy);
  const failed = await cachedFailures(deps, p.ts, have);
  const items = withoutCps(p.items, new Set(failed.keys()));
  if (!items.length) return creditFail("verification_failed", `This email can't be revealed: verification found it ${listStatuses(failed)}. Nothing is charged.`, 409);
  const q = await quoteUnlock(deps.core, workspaceId, items, p.privacy);
  if (!q.ok) return q;
  const blocked = await p.privacy.check(items);
  const lines: RevealLine[] = p.ts.map((t) => {
    const f = failed.get(t.cpId);
    if (f) return { ref: t.ref, field: t.field, state: "failed_verification", verification: f };
    return { ref: t.ref, field: t.field, state: blocked.get(refKey(cpRef(t))) === "all" ? "unavailable" : have.has(`${refKey(cpRef(t))}|${t.kind}`) ? "unlocked" : "new" };
  });
  return { ok: true, preview: { quote: q.quote, lines, selected: p.sel.refs.length, unavailableRecords: [...p.own.values()].filter((o) => !o.available).length, verification: { enabled: !!deps.verify, failed: failed.size } } };
}

/** Confirms a previewed reveal. Charges at most what was previewed; repeats with the same key charge once. */
export async function confirmReveal(deps: RevealDeps, workspaceId: string, actorId: string, raw: unknown, token: unknown, idempotencyKey: unknown) {
  if (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{16,80}$/.test(idempotencyKey)) return creditFail("invalid", "Invalid request.");
  const p = await prepare(deps, raw);
  if ("ok" in p) return p;
  if (!deps.verify) return confirmUnlock(deps.core, { type: "customer", id: actorId }, workspaceId, p.items, token, `reveal:${idempotencyKey}`, p.privacy);

  // Email verification (C-80): every email this workspace hasn't unlocked yet is verified BEFORE the
  // charge. Failing emails are left out (never charged); a provider problem stops everything (nothing
  // revealed, nothing charged, nothing marked verified). Verification never authorises a reveal by
  // itself: permissions, credits, limits and privacy are still checked by confirmUnlock.
  const have = await entitledFields(deps.core, workspaceId, p.items, p.privacy);
  const newEmails = p.ts.filter((t) => t.kind === "email" && !have.has(`${refKey(cpRef(t))}|${t.kind}`));
  if (newEmails.length) {
    // Don't spend a provider call on a reveal that can't be paid for.
    const pre = await quoteUnlock(deps.core, workspaceId, p.items, p.privacy);
    if (pre.ok && !pre.quote.enough) return confirmUnlock(deps.core, { type: "customer", id: actorId }, workspaceId, p.items, token, `reveal:${idempotencyKey}`, p.privacy);
  }
  const v = newEmails.length ? await verifyEmails(deps.verify, workspaceId, newEmails.map((t) => t.value)) : { ok: true as const, verdicts: new Map() };
  if (!v.ok)
    return creditFail(
      "verification_unavailable",
      v.error === "rate_limited" || v.error === "busy" ? "Email verification is busy. Nothing was charged. Try again in a minute." : "We couldn't verify this email right now. Nothing was revealed or charged. Try again in a minute.",
      409,
    );
  const failed = new Map<string, EvStatus>();
  for (const t of newEmails) {
    const verdict = v.verdicts.get(t.value);
    if (verdict && !verdict.passes) failed.set(t.cpId, verdict.status);
  }
  const items = withoutCps(p.items, new Set(failed.keys()));
  if (!items.length) return creditFail("verification_failed", `This email can't be revealed: verification found it ${listStatuses(failed)}. Nothing was charged.`, 409);
  const r = await confirmUnlock(deps.core, { type: "customer", id: actorId }, workspaceId, items, token, `reveal:${idempotencyKey}`, p.privacy);
  // Newly failed emails change the quote: show the new cost (without them); nothing was charged.
  if (!r.ok && r.code === "quote_changed" && failed.size)
    return { ...r, code: "verification_excluded" as const, message: `${failed.size === 1 ? "1 email" : `${failed.size} emails`} failed verification (${listStatuses(failed)}) and ${failed.size === 1 ? "was" : "were"} left out. Nothing was charged. Check the new cost and confirm again.` };
  return r;
}

/** verification: UAEGTM's own check (cached, unexpired), unlocked emails only; "unverified" when we haven't checked. Never shown before a reveal. */
export type FieldView = { field: RevealField; state: "unlocked"; value: string; verification?: EvDisplay } | { field: RevealField; state: "locked"; masked: string; verification?: EvDisplay };

/**
 * What a profile shows for each contact field: the full value only where this workspace unlocked
 * that contact point and nothing is suppressed; otherwise a masked value. Fields not on file are absent.
 */
export async function contactFieldViews(deps: RevealDeps, workspaceId: string, ref: string): Promise<FieldView[]> {
  if (!REF.test(ref)) return [];
  const own = await owners(deps, [ref]);
  const ts = await targets(deps, own, REVEAL_FIELDS);
  if (!ts.length) return [];
  const privacy = port(deps, ts);
  const blocked = await privacy.check(ts.map(cpRef));
  const have = await entitledFields(deps.core, workspaceId, ts.map(cpRef), privacy);
  const emails = ts.filter((t) => t.kind === "email").map((t) => t.value);
  const checked = emails.length ? await cachedStatuses(deps.core, deps.privacy.keys, emails) : new Map<string, EvStatus>();
  const ver = (t: Target): { verification?: EvDisplay } => (t.kind === "email" ? { verification: checked.get(t.value) ?? "unverified" } : {});
  return ts
    .filter((t) => blocked.get(refKey(cpRef(t))) !== "all")
    .map((t) => (have.has(`${refKey(cpRef(t))}|${t.kind}`) ? { field: t.field, state: "unlocked" as const, value: t.value, ...ver(t) } : { field: t.field, state: "locked" as const, masked: mask(t.kind, t.value) }));
}
