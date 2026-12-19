// Free trials (C-43). Off until the founder turns them on. When on, a new workspace gets trial
// credits if its creator passes the rules: one per person, one per company domain (exempt
// domains skip the domain rule). Every decision is recorded; admins can override.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db } from "@/lib/db/types";
import { grant } from "./ledger";
import { creditFail } from "./model";
import { getTrialSettings, type TrialSettings } from "./settings";

export const domainOf = (email: string) => email.trim().toLowerCase().split("@").pop() ?? "";

export type TrialDecision = "granted" | "denied_person" | "denied_domain" | "disabled";

export async function decideTrial(core: Db, t: TrialSettings, userId: string, email: string): Promise<TrialDecision> {
  if (!t.enabled) return "disabled";
  if (t.onePerPerson) {
    const p = await core.prepare("SELECT 1 AS x FROM trial_attempts WHERE user_id = ? AND outcome IN ('granted','override') LIMIT 1").bind(userId).first();
    if (p) return "denied_person";
  }
  const d = domainOf(email);
  if (t.onePerDomain && !t.exemptDomains.includes(d)) {
    const p = await core.prepare("SELECT 1 AS x FROM trial_attempts WHERE email_domain = ? AND outcome IN ('granted','override') LIMIT 1").bind(d).first();
    if (p) return "denied_domain";
  }
  return "granted";
}

/** Called after a workspace is created. Does nothing while trials are off. */
export async function maybeGrantTrial(core: Db, ws: string, user: { id: string; email: string }) {
  const t = await getTrialSettings(core);
  if (!t.enabled) return { outcome: "disabled" as const };
  const outcome = await decideTrial(core, t, user.id, user.email);
  const at = nowIso();
  const attemptId = newId();
  if (outcome !== "granted") {
    await core
      .prepare("INSERT INTO trial_attempts (id, workspace_id, user_id, email_domain, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(attemptId, ws, user.id, domainOf(user.email), outcome, at)
      .run();
    return { outcome };
  }
  // Record the decision first: the unique index allows one automatic trial per person even if
  // two workspaces are created at the same moment.
  try {
    await core
      .prepare("INSERT INTO trial_attempts (id, workspace_id, user_id, email_domain, outcome, created_at) VALUES (?, ?, ?, ?, 'granted', ?)")
      .bind(attemptId, ws, user.id, domainOf(user.email), at)
      .run();
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { outcome: "denied_person" as const };
    throw e;
  }
  const g = await grant(core, {
    workspaceId: ws,
    source: "trial",
    credits: t.credits,
    expiresAt: new Date(Date.now() + t.expiryDays * 86_400_000).toISOString(),
    actor: { type: "system", id: null },
    reason: "Free trial",
    idempotencyKey: `trial:${attemptId}`,
  });
  return { outcome: "granted" as const, lotId: g.ok ? g.lotId : null };
}

/** Admin override: grants a trial despite the rules (e.g. an agency on a shared domain). */
export async function overrideTrial(core: Db, a: { email: string; ip?: string | null }, ws: string, userId: string, credits: unknown, days: unknown, reason: unknown) {
  if (typeof reason !== "string" || reason.trim().length < 3) return creditFail("invalid", "Give a reason (3 to 500 characters).");
  const t = await getTrialSettings(core);
  const c = typeof credits === "number" ? credits : t.credits;
  const d = typeof days === "number" ? days : t.expiryDays;
  if (!Number.isInteger(d) || d < 1 || d > 365) return creditFail("invalid", "Trial length must be 1 to 365 days.");
  const u = await core
    .prepare(`SELECT u.email FROM "user" u JOIN workspace_members m ON m.user_id = u.id WHERE u.id = ? AND m.workspace_id = ?`)
    .bind(userId, ws)
    .first<{ email: string }>();
  if (!u) return creditFail("not_found", "That person isn't a member of this workspace.", 404);
  const attemptId = newId();
  const g = await grant(core, {
    workspaceId: ws,
    source: "trial",
    credits: c as number,
    expiresAt: new Date(Date.now() + d * 86_400_000).toISOString(),
    actor: { type: "admin", id: a.email },
    reason: `Trial override: ${reason.trim()}`,
    idempotencyKey: `trial:${attemptId}`,
  });
  if (!g.ok) return g;
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO trial_attempts (id, workspace_id, user_id, email_domain, outcome, lot_id, decided_by, reason, created_at) VALUES (?, ?, ?, ?, 'override', ?, ?, ?, ?)")
      .bind(attemptId, ws, userId, domainOf(u.email), g.lotId || null, a.email, reason.trim(), at),
    auditStatement(core, { actor: a.email, action: "credits.trial_override", targetType: "workspace", targetId: ws, ip: a.ip, detail: { userId, credits: c, days: d, reason: reason.trim() } }, at),
  ]);
  return { ok: true as const, lotId: g.lotId };
}

export type TrialAttemptRow = { id: string; workspace_id: string; workspace_name: string; user_email: string | null; email_domain: string; outcome: string; decided_by: string | null; reason: string | null; created_at: string };

export async function listTrialAttempts(core: Db, filter: "all" | "denied" = "all"): Promise<TrialAttemptRow[]> {
  const { results } = await core
    .prepare(
      `SELECT t.id, t.workspace_id, w.name AS workspace_name, u.email AS user_email, t.email_domain, t.outcome, t.decided_by, t.reason, t.created_at
         FROM trial_attempts t JOIN workspaces w ON w.id = t.workspace_id LEFT JOIN "user" u ON u.id = t.user_id
        WHERE ?1 = 'all' OR t.outcome LIKE 'denied_%' ORDER BY t.created_at DESC LIMIT 200`,
    )
    .bind(filter)
    .all<TrialAttemptRow>();
  return results;
}

/** Suspicious activity: domains and people with repeated denied trial attempts. */
export async function suspiciousTrialActivity(core: Db) {
  const { results } = await core
    .prepare(
      `SELECT email_domain, COUNT(*) AS attempts, SUM(outcome LIKE 'denied_%') AS denied, MAX(created_at) AS last_at
         FROM trial_attempts GROUP BY email_domain HAVING SUM(outcome LIKE 'denied_%') >= 2 ORDER BY denied DESC, last_at DESC LIMIT 50`,
    )
    .all<{ email_domain: string; attempts: number; denied: number; last_at: string }>();
  return results;
}

export type TrialUsage = { trials: number; granted: number; available: number; expired: number; other: number };

/** Trial credits across all workspaces, straight from the lots and the ledger's expiry moves. */
export async function trialUsage(core: Db): Promise<TrialUsage> {
  const r = await core
    .prepare(
      `SELECT COUNT(*) AS trials, COALESCE(SUM(granted), 0) AS granted,
              COALESCE(SUM(CASE WHEN status = 'active' THEN remaining ELSE 0 END), 0) AS available,
              (SELECT COALESCE(-SUM(mv.amount), 0) FROM credit_lot_moves mv JOIN credit_ledger e ON e.id = mv.entry_id JOIN credit_lots t ON t.id = mv.lot_id
                WHERE t.source = 'trial' AND e.type = 'expire') AS expired
         FROM credit_lots WHERE source = 'trial'`,
    )
    .first<{ trials: number; granted: number; available: number; expired: number }>();
  const v = r ?? { trials: 0, granted: 0, available: 0, expired: 0 };
  return { ...v, other: Math.max(0, v.granted - v.available - v.expired) };
}
