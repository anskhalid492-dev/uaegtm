// The credit pack catalog (pay-as-you-go, C-86): main packages and top-ups, one-time purchases only.
// Admins change name, credits, group, availability, best value and order; a price change appends a new
// version (billing_prices is append-only and test-only). Every change is audited. Checkout reads the
// newest active price at the moment of purchase, and an order keeps the pack, price and credits it was
// created with, so a later change never alters an order already started.

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export type Catalog = "main" | "topup";
export type Pack = {
  id: string;
  name: string;
  credits: number;
  catalog: Catalog;
  bestValue: boolean;
  active: boolean;
  sort: number;
  /** Newest active Stripe test price, in minor units (fils for AED). */
  price: { id: string; version: number; amountMinor: number; currency: string } | null;
};
type Fail = { ok: false; status: 400 | 404 | 409; error: string };
const fail = (status: Fail["status"], error: string): Fail => ({ ok: false, status, error });
type Admin = { email: string; ip?: string | null };

const PROVIDER = "stripe";
const NAME = /^[\p{L}\p{N} ,.&'()+-]{2,40}$/u;

export async function listPacks(core: Db, opts: { activeOnly?: boolean } = {}): Promise<Pack[]> {
  const { results } = await core
    .prepare(
      `SELECT k.id, k.name, k.credits, k.catalog, k.best_value, k.active, k.sort, pr.id AS price_id, pr.version, pr.amount_minor, pr.currency
         FROM billing_packs k
         LEFT JOIN billing_prices pr ON pr.id = (SELECT id FROM billing_prices WHERE pack_id = k.id AND provider = ? AND active = 1 AND is_test = 1 ORDER BY version DESC LIMIT 1)
        WHERE k.kind = 'credit_pack' ${opts.activeOnly ? "AND k.active = 1" : ""}
        ORDER BY k.catalog, k.sort, k.credits`,
    )
    .bind(PROVIDER)
    .all<{ id: string; name: string; credits: number; catalog: Catalog; best_value: number; active: number; sort: number; price_id: string | null; version: number | null; amount_minor: number | null; currency: string | null }>();
  return results.map((r) => ({
    id: r.id,
    name: r.name,
    credits: r.credits,
    catalog: r.catalog,
    bestValue: r.best_value === 1,
    active: r.active === 1,
    sort: r.sort,
    price: r.price_id ? { id: r.price_id, version: r.version!, amountMinor: r.amount_minor!, currency: r.currency! } : null,
  }));
}

/** Price per credit in fils, for display (e.g. 2.5 fils = AED 0.025). */
export const perCredit = (p: Pack) => (p.price ? p.price.amountMinor / p.credits : null);

function validate(input: Record<string, unknown>, partial: boolean): { name?: string; credits?: number; catalog?: Catalog; bestValue?: boolean; active?: boolean; sort?: number } | Fail {
  const out: { name?: string; credits?: number; catalog?: Catalog; bestValue?: boolean; active?: boolean; sort?: number } = {};
  if (!partial || input.name !== undefined) {
    const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
    if (!NAME.test(name)) return fail(400, "Give the pack a name of 2 to 40 characters.");
    out.name = name;
  }
  if (!partial || input.credits !== undefined) {
    if (typeof input.credits !== "number" || !Number.isInteger(input.credits) || input.credits < 1 || input.credits > 10_000_000) return fail(400, "Credits must be a whole number from 1 to 10,000,000.");
    out.credits = input.credits;
  }
  if (!partial || input.catalog !== undefined) {
    if (input.catalog !== "main" && input.catalog !== "topup") return fail(400, "Choose main package or top-up.");
    out.catalog = input.catalog;
  }
  if (input.bestValue !== undefined) out.bestValue = input.bestValue === true;
  if (input.active !== undefined) out.active = input.active === true;
  if (input.sort !== undefined) {
    if (typeof input.sort !== "number" || !Number.isInteger(input.sort) || input.sort < 0 || input.sort > 10_000) return fail(400, "Order must be a whole number from 0 to 10,000.");
    out.sort = input.sort;
  }
  return out;
}

function validPrice(amountMinor: unknown): number | Fail {
  if (typeof amountMinor !== "number" || !Number.isInteger(amountMinor) || amountMinor < 100 || amountMinor > 100_000_000) return fail(400, "Enter a price from AED 1 to AED 1,000,000.");
  return amountMinor;
}
const reasonOf = (raw: unknown): string | Fail => {
  const r = typeof raw === "string" ? raw.trim() : "";
  return r.length >= 3 && r.length <= 300 ? r : fail(400, "Give a reason (3 to 300 characters).");
};

export async function createPack(core: Db, admin: Admin, input: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const v = validate(input, false);
  if ("ok" in v) return v;
  const amount = validPrice(input.amountMinor);
  if (typeof amount !== "number") return amount;
  const reason = reasonOf(input.reason);
  if (typeof reason !== "string") return reason;
  const id = `pack_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const at = nowIso();
  const stmts = [
    core
      .prepare("INSERT INTO billing_packs (id, kind, name, credits, active, sort, created_at, catalog, best_value, updated_at) VALUES (?, 'credit_pack', ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, v.name, v.credits, v.active === false ? 0 : 1, v.sort ?? 500, at, v.catalog, v.bestValue ? 1 : 0, at),
    core
      .prepare("INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, provider_ref, reason, created_by, created_at) VALUES (?, ?, ?, 1, ?, 'AED', 1, 1, NULL, ?, ?, ?)")
      .bind(`bpr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`, id, PROVIDER, amount, reason, admin.email, at),
    ...(v.bestValue ? [core.prepare("UPDATE billing_packs SET best_value = 0 WHERE catalog = ? AND id <> ?").bind(v.catalog, id)] : []),
    auditStatement(core, { actor: admin.email, action: "billing.pack_created", targetType: "billing_pack", targetId: id, ip: admin.ip ?? null, detail: { name: v.name, credits: v.credits, catalog: v.catalog, amountMinor: amount, currency: "AED", reason } }, at),
  ];
  await core.batch(stmts);
  return { ok: true, id };
}

/** Change a pack's details (not its price). At most one best-value pack per group. */
export async function updatePack(core: Db, admin: Admin, id: unknown, input: Record<string, unknown>): Promise<{ ok: true } | Fail> {
  if (typeof id !== "string") return fail(404, "Pack not found.");
  const cur = await core.prepare("SELECT id, name, credits, catalog, best_value, active, sort FROM billing_packs WHERE id = ? AND kind = 'credit_pack'").bind(id).first<{ id: string; name: string; credits: number; catalog: Catalog; best_value: number; active: number; sort: number }>();
  if (!cur) return fail(404, "Pack not found.");
  const v = validate(input, true);
  if ("ok" in v) return v;
  const reason = reasonOf(input.reason);
  if (typeof reason !== "string") return reason;
  const next = { name: v.name ?? cur.name, credits: v.credits ?? cur.credits, catalog: v.catalog ?? cur.catalog, best_value: v.bestValue === undefined ? cur.best_value : v.bestValue ? 1 : 0, active: v.active === undefined ? cur.active : v.active ? 1 : 0, sort: v.sort ?? cur.sort };
  const changed = Object.fromEntries(Object.entries(next).filter(([k, val]) => (cur as Record<string, unknown>)[k] !== val).map(([k, val]) => [k, { from: (cur as Record<string, unknown>)[k], to: val }]));
  if (!Object.keys(changed).length) return { ok: true };
  const at = nowIso();
  await core.batch([
    ...(next.best_value ? [core.prepare("UPDATE billing_packs SET best_value = 0 WHERE catalog = ? AND id <> ?").bind(next.catalog, id)] : []),
    core.prepare("UPDATE billing_packs SET name = ?, credits = ?, catalog = ?, best_value = ?, active = ?, sort = ?, updated_at = ? WHERE id = ?").bind(next.name, next.credits, next.catalog, next.best_value, next.active, next.sort, at, id),
    auditStatement(core, { actor: admin.email, action: "billing.pack_changed", targetType: "billing_pack", targetId: id, ip: admin.ip ?? null, detail: { changed, reason } }, at),
  ]);
  return { ok: true };
}

/** A new price version for a pack (Stripe, test mode, AED). Earlier versions stay as history. */
export async function setPackPrice(core: Db, admin: Admin, id: unknown, amountMinor: unknown, rawReason: unknown): Promise<{ ok: true; version: number } | Fail> {
  if (typeof id !== "string") return fail(404, "Pack not found.");
  const pack = await core.prepare("SELECT id FROM billing_packs WHERE id = ? AND kind = 'credit_pack'").bind(id).first();
  if (!pack) return fail(404, "Pack not found.");
  const amount = validPrice(amountMinor);
  if (typeof amount !== "number") return amount;
  const reason = reasonOf(rawReason);
  if (typeof reason !== "string") return reason;
  const prev = await core.prepare("SELECT max(version) AS v, (SELECT amount_minor FROM billing_prices WHERE pack_id = ?1 AND provider = ?2 ORDER BY version DESC LIMIT 1) AS amount FROM billing_prices WHERE pack_id = ?1 AND provider = ?2").bind(id, PROVIDER).first<{ v: number | null; amount: number | null }>();
  const version = (prev?.v ?? 0) + 1;
  const at = nowIso();
  try {
    await core.batch([
      core
        .prepare("INSERT INTO billing_prices (id, pack_id, provider, version, amount_minor, currency, is_test, active, provider_ref, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?, 'AED', 1, 1, NULL, ?, ?, ?)")
        .bind(`bpr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`, id, PROVIDER, version, amount, reason, admin.email, at),
      core.prepare("UPDATE billing_packs SET updated_at = ? WHERE id = ?").bind(at, id),
      auditStatement(core, { actor: admin.email, action: "billing.pack_price_changed", targetType: "billing_pack", targetId: id, ip: admin.ip ?? null, detail: { from: prev?.amount ?? null, to: amount, currency: "AED", version, reason } }, at),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "Someone changed this price at the same time. Reload and try again.");
    throw e;
  }
  return { ok: true, version };
}
