// Contact unlocks (C-43): cost preview, confirmation and entitlement checks.
//
// An unlock is a permanent entitlement of a workspace to one field of one entity (e.g. the
// business email of person X). A refreshed value for the same entity and field stays free.
// It is never a reason to show a record that is deleted, suppressed or restricted: every read
// asks the product's availability check first (Phase 3 provides it; it applies suppression).

import type { Db } from "@/lib/db/types";
import { spend, requestHash, type Ok, type ChargeResult } from "./ledger";
import { creditFail, type CreditActor, type CreditFail } from "./model";
import { currentPrice } from "./prices";
import { getPolicies } from "./settings";

export type UnlockProduct = "b2b" | "local" | "creator";
/** Which billable action unlocks which field. Adding a field is a code change reviewed with pricing. */
export const FIELD_ACTIONS: Record<UnlockProduct, Record<string, string>> = {
  b2b: { email: "b2b.email_reveal", phone: "b2b.phone_reveal" },
  local: { contact: "local.contact_reveal" },
  creator: { contact: "creator.contact_reveal" },
};

export type RecordRef = { product: UnlockProduct; recordType: string; recordId: string };
export type UnlockItem = RecordRef & { fields: string[] };
/** Returns the refs (as keys) that may NOT be shown: deleted, suppressed or restricted. */
export type AvailabilityCheck = (refs: RecordRef[]) => Promise<Set<string>>;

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
  for (let i = 0; i < items.length; i += 40) {
    const chunk = items.slice(i, i + 40);
    const { results } = await core
      .prepare(`SELECT product, record_type, record_id, field FROM unlocks WHERE workspace_id = ? AND (${chunk.map(() => "(product = ? AND record_type = ? AND record_id = ?)").join(" OR ")})`)
      .bind(ws, ...chunk.flatMap((c) => [c.product, c.recordType, c.recordId]))
      .all<{ product: UnlockProduct; record_type: string; record_id: string; field: string }>();
    for (const r of results) have.add(fieldKey({ product: r.product, recordType: r.record_type, recordId: r.record_id }, r.field));
  }
  return have;
}

async function buildQuote(core: Db, ws: string, raw: unknown, availability: AvailabilityCheck): Promise<{ quote: Quote; items: UnlockItem[]; newOnes: { item: UnlockItem; field: string; action: string }[] } | CreditFail> {
  const policies = await getPolicies(core);
  const items = validate(raw, policies.maxUnlockFields);
  if ("ok" in items) return items;
  const blocked = await availability(items);
  const usable = items.filter((i) => !blocked.has(refKey(i)));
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
    quote: { records: items.length, recordsAlreadyUnlocked: recordsAlready, fieldsAlreadyUnlocked: already, newFields: newOnes.length, unavailable: items.length - usable.length, lines, total, balance, balanceAfter: balance - total, enough: balance >= total, token },
  };
}

/** The cost preview shown before any unlock (single or bulk). Charges nothing. */
export async function quoteUnlock(core: Db, ws: string, items: unknown, availability: AvailabilityCheck): Promise<{ ok: true; quote: Quote } | CreditFail> {
  const q = await buildQuote(core, ws, items, availability);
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
  availability: AvailabilityCheck,
): Promise<(Ok<ChargeResult> & { unlocked: number; alreadyUnlocked: number }) | (CreditFail & { quote?: Quote })> {
  const first = await buildQuote(core, ws, items, availability);
  if ("ok" in first) return first;
  if (typeof token !== "string" || token !== first.quote.token) return { ...creditFail("quote_changed", "The cost changed since you reviewed it. Check the new cost before confirming.", 409), quote: first.quote };
  if (first.newOnes.length === 0) return { ok: true, replayed: false, entryIds: [], charged: 0, balanceAfter: first.quote.balance, priceIds: [], unlocked: 0, alreadyUnlocked: first.quote.fieldsAlreadyUnlocked };
  const agreed = first.quote.lines.map((l) => l.priceId);
  let current = first;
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
      const q = await buildQuote(core, ws, items, availability);
      if ("ok" in q) return q;
      if (q.quote.total > first.quote.total || q.quote.lines.some((l) => !agreed.includes(l.priceId))) return creditFail("quote_changed", "The cost changed since you reviewed it.", 409);
      current = q;
      return { lines: q.quote.lines.map((l) => ({ actionKey: l.action, quantity: l.fields })) };
    },
    after: (entryIds, priceIds) => {
      const byAction = new Map(current.quote.lines.map((l, i) => [l.action, { entryId: entryIds[i], priceId: priceIds[i] }]));
      const at = new Date().toISOString();
      const rows = current.newOnes.map((n) => [ws, n.item.product, n.item.recordType, n.item.recordId, n.field, byAction.get(n.action)!.entryId, byAction.get(n.action)!.priceId, actor.id, at]);
      const out = [];
      for (let i = 0; i < rows.length; i += 10) {
        const chunk = rows.slice(i, i + 10);
        out.push(
          core
            .prepare(`INSERT INTO unlocks (workspace_id, product, record_type, record_id, field, entry_id, price_id, unlocked_by, unlocked_at) VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`)
            .bind(...chunk.flat()),
        );
      }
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
export async function entitledFields(core: Db, ws: string, refs: RecordRef[], availability: AvailabilityCheck): Promise<Set<string>> {
  const blocked = await availability(refs);
  const ok = refs.filter((r) => !blocked.has(refKey(r)));
  if (!ok.length) return new Set();
  return existingUnlocks(core, ws, ok.map((r) => ({ ...r, fields: [] })));
}
