// Versioned credit prices (C-43). A change inserts a new version; old versions and the entries
// that used them never change. The current price of an action is its highest version whose
// effective date has passed.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db } from "@/lib/db/types";
import { creditFail, isInt, type CreditFail, type Product } from "./model";

export type Price = {
  id: string;
  action_key: string;
  version: number;
  credits: number;
  description: string;
  enabled: number;
  is_test: number;
  effective_at: string;
  reason: string;
  created_by: string;
  created_at: string;
};
export type ActionRow = { key: string; product: Product; name: string; unit: string; sort_order: number };
export type PricedAction = ActionRow & { current: Price | null; scheduled: Price | null };

const CURRENT = `SELECT * FROM credit_prices p WHERE p.action_key = ?1 AND p.effective_at <= ?2 ORDER BY p.version DESC LIMIT 1`;

export async function currentPrice(core: Db, actionKey: string, now = new Date()): Promise<{ action: ActionRow; price: Price } | null> {
  const action = await core.prepare("SELECT key, product, name, unit, sort_order FROM credit_actions WHERE key = ?").bind(actionKey).first<ActionRow>();
  if (!action) return null;
  const price = await core.prepare(CURRENT).bind(actionKey, now.toISOString()).first<Price>();
  return price ? { action, price } : null;
}

/** Every action with its current price and any future (scheduled) version. */
export async function listPricedActions(core: Db, now = new Date()): Promise<PricedAction[]> {
  const [{ results: actions }, { results: prices }] = await Promise.all([
    core.prepare("SELECT key, product, name, unit, sort_order FROM credit_actions ORDER BY sort_order").all<ActionRow>(),
    core.prepare("SELECT * FROM credit_prices ORDER BY action_key, version").all<Price>(),
  ]);
  const at = now.toISOString();
  return actions.map((a) => {
    const mine = prices.filter((p) => p.action_key === a.key);
    const current = [...mine].reverse().find((p) => p.effective_at <= at) ?? null;
    const scheduled = [...mine].reverse().find((p) => p.effective_at > at && (!current || p.version > current.version)) ?? null;
    return { ...a, current, scheduled };
  });
}

export async function priceHistory(core: Db, actionKey: string): Promise<Price[]> {
  const { results } = await core.prepare("SELECT * FROM credit_prices WHERE action_key = ? ORDER BY version DESC").bind(actionKey).all<Price>();
  return results;
}

export type PriceChange = { credits: unknown; description: unknown; enabled: unknown; isTest: unknown; effectiveAt: unknown; reason: unknown };

/** Adds a new price version. Takes effect at `effectiveAt` (now if empty); never rewrites history. */
export async function changePrice(core: Db, admin: { email: string; ip?: string | null }, actionKey: string, c: PriceChange): Promise<{ ok: true; price: Price } | CreditFail> {
  if (!isInt(c.credits, 0, 1_000_000)) return creditFail("invalid", "Credits must be a whole number from 0 (free) to 1,000,000.");
  const description = typeof c.description === "string" ? c.description.trim() : "";
  if (description.length < 3 || description.length > 300) return creditFail("invalid", "Write a description of 3 to 300 characters.");
  const reason = typeof c.reason === "string" ? c.reason.trim() : "";
  if (reason.length < 3 || reason.length > 500) return creditFail("invalid", "Give a reason for the change (3 to 500 characters).");
  if (typeof c.enabled !== "boolean" || typeof c.isTest !== "boolean") return creditFail("invalid", "Invalid settings.");
  const now = new Date();
  let effective = now.toISOString();
  if (typeof c.effectiveAt === "string" && c.effectiveAt) {
    const d = new Date(c.effectiveAt);
    if (Number.isNaN(d.getTime())) return creditFail("invalid", "Enter a valid effective date.");
    if (d.getTime() < now.getTime() - 60_000) return creditFail("invalid", "The effective date can't be in the past; history isn't rewritten.");
    effective = d.toISOString();
  }
  const action = await core.prepare("SELECT key FROM credit_actions WHERE key = ?").bind(actionKey).first();
  if (!action) return creditFail("not_found", "Unknown action.", 404);
  const last = await core.prepare("SELECT MAX(version) AS v FROM credit_prices WHERE action_key = ?").bind(actionKey).first<{ v: number | null }>();
  const id = newId();
  const at = nowIso();
  const version = (last?.v ?? 0) + 1;
  try {
    await core.batch([
      core
        .prepare("INSERT INTO credit_prices (id, action_key, version, credits, description, enabled, is_test, effective_at, reason, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, actionKey, version, c.credits, description, c.enabled ? 1 : 0, c.isTest ? 1 : 0, effective, reason, admin.email, at),
      auditStatement(core, { actor: admin.email, action: "credits.price_changed", targetType: "credit_action", targetId: actionKey, ip: admin.ip, detail: { version, credits: c.credits, enabled: c.enabled, isTest: c.isTest, effectiveAt: effective, reason } }, at),
    ]);
  } catch (e) {
    // Two admins saving at once: the version number is unique, so one of them retries.
    if (String(e).includes("UNIQUE")) return creditFail("conflict", "Someone changed this price at the same time. Reload and try again.", 409);
    throw e;
  }
  const price = await core.prepare("SELECT * FROM credit_prices WHERE id = ?").bind(id).first<Price>();
  return { ok: true, price: price! };
}
