// Contact unlocks (C-43): cost preview, confirmation and entitlement checks.
//
// An unlock is a permanent entitlement of a workspace to one field of one entity (e.g. the
// business email of person X). A refreshed value for the same entity and field stays free.
// It is never a reason to show a record that is deleted, suppressed or restricted: every read
// asks the product's availability check first (Phase 3 provides it; it applies suppression).

import type { Db, DbStatement } from "@/lib/db/types";
import { spend, requestHash, type Ok, type ChargeResult } from "./ledger";
import { creditFail, type CreditActor, type CreditFail } from "./model";
import { currentPrice } from "./prices";
import { getPolicies } from "./settings";

export type UnlockProduct = "b2b" | "local" | "creator" | "identity";
/** Which billable action unlocks which field. Adding a field is a code change reviewed with pricing. */
export const FIELD_ACTIONS: Record<UnlockProduct, Record<string, string>> = {
  b2b: { email: "b2b.email_reveal", phone: "b2b.phone_reveal" },
  local: { contact: "local.contact_reveal" },
  creator: { contact: "creator.contact_reveal" },
  // A contact point (one email or phone value), whichever record shows it (Phase 3.4, C-56).
  identity: { email: "b2b.email_reveal", phone: "b2b.phone_reveal" },
};

export type RecordRef = { product: UnlockProduct; recordType: string; recordId: string };
export type UnlockItem = RecordRef & { fields: string[] };
/**
 * What may NOT be shown, keyed by refKey: the whole record ("all": deleted, suppressed, restricted)
 * or some of its fields. Records not in the map are fine. Provided by the privacy service (2.6a).
 */
export type AvailabilityCheck = (refs: RecordRef[]) => Promise<Map<string, "all" | Set<string>>>;
/**
 * The privacy service as seen by unlocks: a read check, and a guard statement that aborts the
 * charge transaction if any field became suppressed before it commits (no charge, no unlock).
 */
export type PrivacyPort = { check: AvailabilityCheck; guard?: (items: { ref: RecordRef; fields: string[] }[]) => Promise<DbStatement | null> };

export const refKey = (r: RecordRef) => `${r.product}|${r.recordType}|${r.recordId}`;
const fieldKey = (r: RecordRef, f: string) => `${refKey(r)}|${f}`;
const ID = /^[A-Za-z0-9_.:-]{1,128}$/;

export type QuoteLine = { action: string; name: string; fields: number; unitCredits: number; credits: number; priceId: string; isTest: boolean };
export type Quote = {
  records: number;
  recordsAlreadyUnlocked: number;
  fieldsAlreadyUnlocked: number;
  newFields: number;
  unavailable: number;
  /** Fields left out because they're restricted for privacy (never charged). */
  restrictedFields: number;
  lines: QuoteLine[];
  total: number;
  balance: number;
  balanceAfter: number;
  enough: boolean;
  token: string;
};

function validate(items: unknown, max: number): UnlockItem[] | CreditFail {
  if (!Array.isArray(items) || items.length === 0) return creditFail("invalid", "Select at least one record.");
  const out: UnlockItem[] = [];
  let fields = 0;
  for (const i of items as Record<string, unknown>[]) {
    const product = i?.product as UnlockProduct;
    if (!FIELD_ACTIONS[product] || typeof i.recordType !== "string" || !ID.test(i.recordType) || typeof i.recordId !== "string" || !ID.test(i.recordId) || !Array.isArray(i.fields))
      return creditFail("invalid", "Invalid selection.");
    const fs = [...new Set(i.fields as unknown[])];
    if (!fs.length || fs.some((f) => typeof f !== "string" || !FIELD_ACTIONS[product][f])) return creditFail("invalid", "Invalid field.");
    fields += fs.length;
    out.push({ product, recordType: i.recordType, recordId: i.recordId, fields: fs as string[] });
  }
  if (fields > max) return creditFail("invalid", `Select at most ${max.toLocaleString("en-US")} fields at once.`);
  return out;
}

async function existingUnlocks(core: Db, ws: string, items: UnlockItem[]): Promise<Set<string>> {
  const have = new Set<string>();
  // One indexed lookup per record (primary key prefix), 1,000 records per statement. CROSS JOIN
  // keeps the list first: otherwise SQLite may walk every unlock of the workspace and scan the list
  // for each one (measured: ~94M rows read for a 10,000-record export).
  for (let i = 0; i < items.length; i += 1000) {
    const chunk = items.slice(i, i + 1000).map((c) => [c.product, c.recordType, c.recordId]);
    const { results } = await core
      .prepare("SELECT u.product, u.record_type, u.record_id, u.field FROM json_each(?) j CROSS JOIN unlocks u ON u.workspace_id = ? AND u.product = j.value->>0 AND u.record_type = j.value->>1 AND u.record_id = j.value->>2")
      .bind(JSON.stringify(chunk), ws)
      .all<{ product: UnlockProduct; record_type: string; record_id: string; field: string }>();
    for (const r of results) have.add(fieldKey({ product: r.product, recordType: r.record_type, recordId: r.record_id }, r.field));
  }
  return have;
}

async function buildQuote(core: Db, ws: string, raw: unknown, availability: AvailabilityCheck, maxFields?: number): Promise<{ quote: Quote; items: UnlockItem[]; newOnes: { item: UnlockItem; field: string; action: string }[] } | CreditFail> {
  const policies = await getPolicies(core);
  const items = validate(raw, maxFields ?? policies.maxUnlockFields);
  if ("ok" in items) return items;
  const blocked = await availability(items);
  let restricted = 0;
  const usable: UnlockItem[] = [];
  for (const i of items) {
    const b = blocked.get(refKey(i));
    if (b === "all") continue;
    const fields = b ? i.fields.filter((f) => !b.has(f)) : i.fields;
    restricted += i.fields.length - fields.length;
    if (fields.length) usable.push({ ...i, fields });
  }
  const have = await existingUnlocks(core, ws, usable);
  const newOnes: { item: UnlockItem; field: string; action: string }[] = [];
  let already = 0;
  let recordsAlready = 0;
  for (const it of usable) {
    let all = true;
    for (const f of it.fields) {
      if (have.has(fieldKey(it, f))) already++;
      else {
        all = false;
        newOnes.push({ item: it, field: f, action: FIELD_ACTIONS[it.product][f] });
      }
    }
    if (all) recordsAlready++;
  }
  const lines: QuoteLine[] = [];
  for (const action of [...new Set(newOnes.map((n) => n.action))].sort()) {
    const p = await currentPrice(core, action);
    if (!p) return creditFail("unknown_action", "Unknown action.");
    if (!p.price.enabled) return creditFail("action_disabled", `${p.action.name} isn't available right now.`, 403);
    const n = newOnes.filter((x) => x.action === action).length;
    lines.push({ action, name: p.action.name, fields: n, unitCredits: p.price.credits, credits: n * p.price.credits, priceId: p.price.id, isTest: Boolean(p.price.is_test) });
  }
  const total = lines.reduce((n, l) => n + l.credits, 0);
  const acct = await core
    .prepare("SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)")
    .bind(ws, new Date().toISOString())
    .first<{ n: number }>();
  const balance = acct?.n ?? 0;
  const token = await requestHash({ ws, fields: newOnes.map((n) => fieldKey(n.item, n.field)).sort(), prices: lines.map((l) => l.priceId), total });
  return {
    items: usable,
    newOnes,
    quote: { records: items.length, recordsAlreadyUnlocked: recordsAlready, fieldsAlreadyUnlocked: already, newFields: newOnes.length, unavailable: items.filter((i) => blocked.get(refKey(i)) === "all").length, restrictedFields: restricted, lines, total, balance, balanceAfter: balance - total, enough: balance >= total, token },
  };
}

/** The cost preview shown before any unlock (single or bulk). Charges nothing. */
/** Options for callers with their own, server-side limits (exports: records × fields, C-56). */
export type UnlockOptions = {
  maxFields?: number;
  /** Statements committed in the same atomic batch as the charge (e.g. the export's audit row). */
  extra?: (entryIds: string[], credits: number) => DbStatement[];
};

export async function quoteUnlock(core: Db, ws: string, items: unknown, privacy: PrivacyPort, opts: UnlockOptions = {}): Promise<{ ok: true; quote: Quote } | CreditFail> {
  const q = await buildQuote(core, ws, items, privacy.check, opts.maxFields);
  return "ok" in q ? q : { ok: true, quote: q.quote };
}

/**
 * Confirms a previewed unlock. Charges only if the cost is exactly what the customer saw
 * (same fields, same price versions, same total); otherwise returns the new quote to review.
 * If a colleague unlocked some of the fields meanwhile, those become free (never more expensive).
 */
export async function confirmUnlock(
  core: Db,
  actor: CreditActor & { type: "customer" },
  ws: string,
  items: unknown,
  token: unknown,
  idempotencyKey: string,
  privacy: PrivacyPort,
  opts: UnlockOptions = {},
): Promise<(Ok<ChargeResult> & { unlocked: number; alreadyUnlocked: number }) | (CreditFail & { quote?: Quote })> {
  const availability = privacy.check;
  const first = await buildQuote(core, ws, items, availability, opts.maxFields);
  if ("ok" in first) return first;
  if (typeof token !== "string" || token !== first.quote.token) return { ...creditFail("quote_changed", "The cost changed since you reviewed it. Check the new cost before confirming.", 409), quote: first.quote };
  if (first.newOnes.length === 0) return { ok: true, replayed: false, entryIds: [], charged: 0, balanceAfter: first.quote.balance, priceIds: [], unlocked: 0, alreadyUnlocked: first.quote.fieldsAlreadyUnlocked };
  const agreed = first.quote.lines.map((l) => l.priceId);
  let current = first;
  let guard: DbStatement | null = null;
  const r = await spend(core, {
    workspaceId: ws,
    actor,
    idempotencyKey,
    resourceType: "unlock",
    resourceId: `${first.newOnes.length} fields`,
    expectedPriceIds: agreed,
    maxCredits: first.quote.total,
    lines: first.quote.lines.map((l) => ({ actionKey: l.action, quantity: l.fields })),
    // Re-quote inside each attempt: if a parallel request unlocked some fields, they're free now.
    check: async () => {
      const q = await buildQuote(core, ws, items, availability, opts.maxFields);
      if ("ok" in q) return q;
      if (q.quote.total > first.quote.total || q.quote.lines.some((l) => !agreed.includes(l.priceId))) return creditFail("quote_changed", "The cost changed since you reviewed it.", 409);
      current = q;
      // Re-checked at commit time inside the same transaction: a suppression that lands between
      // this re-quote and the commit aborts the batch (nothing charged), and the retry drops it.
      guard = privacy.guard ? await privacy.guard(groupFields(q.newOnes)) : null;
      return { lines: q.quote.lines.map((l) => ({ actionKey: l.action, quantity: l.fields })) };
    },
    after: (entryIds, priceIds) => {
      const byAction = new Map(current.quote.lines.map((l, i) => [l.action, { entryId: entryIds[i], priceId: priceIds[i] }]));
      const at = new Date().toISOString();
      const rows = current.newOnes.map((n) => [n.item.product, n.item.recordType, n.item.recordId, n.field, byAction.get(n.action)!.entryId, byAction.get(n.action)!.priceId]);
      const out: DbStatement[] = guard ? [guard] : [];
      // Bulk insert, 1,000 fields per statement (an export can unlock up to 20,000 at once).
      for (let i = 0; i < rows.length; i += 1000)
        out.push(
          core
            .prepare(
              `INSERT INTO unlocks (workspace_id, product, record_type, record_id, field, entry_id, price_id, unlocked_by, unlocked_at)
               SELECT ?, value->>0, value->>1, value->>2, value->>3, value->>4, value->>5, ?, ? FROM json_each(?)`,
            )
            .bind(ws, actor.id, at, JSON.stringify(rows.slice(i, i + 1000))),
        );
      if (opts.extra) out.push(...opts.extra(entryIds, current.quote.total));
      return out;
    },
  });
  if (!r.ok) return r;
  return { ...r, unlocked: current.newOnes.length, alreadyUnlocked: current.quote.fieldsAlreadyUnlocked };
}

/**
 * Which of these fields this workspace may see. Unlocked AND the record is still available:
 * an unlock never keeps a deleted, suppressed or restricted record visible.
 */
export async function entitledFields(core: Db, ws: string, refs: RecordRef[], privacy: PrivacyPort): Promise<Set<string>> {
  const blocked = await privacy.check(refs);
  const ok = refs.filter((r) => blocked.get(refKey(r)) !== "all");
  if (!ok.length) return new Set();
  const have = await existingUnlocks(core, ws, ok.map((r) => ({ ...r, fields: [] })));
  // Field-level restrictions also hide fields unlocked earlier.
  return new Set(
    [...have].filter((k) => {
      const i = k.lastIndexOf("|");
      const b = blocked.get(k.slice(0, i));
      return !(b instanceof Set && b.has(k.slice(i + 1)));
    }),
  );
}

function groupFields(newOnes: { item: UnlockItem; field: string }[]): { ref: RecordRef; fields: string[] }[] {
  const m = new Map<string, { ref: RecordRef; fields: string[] }>();
  for (const n of newOnes) {
    const k = refKey(n.item);
    const e = m.get(k) ?? { ref: { product: n.item.product, recordType: n.item.recordType, recordId: n.item.recordId }, fields: [] };
    e.fields.push(n.field);
    m.set(k, e);
  }
  return [...m.values()];
}
