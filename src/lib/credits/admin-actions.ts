// Admin credit actions (C-43) behind POST /api/admin/credits. The route checks admin access and
// same-origin; this validates the body and calls the credit service. Every action needs a reason
// and is written to the admin audit log in the same transaction as the change.

import type { Db } from "@/lib/db/types";
import { auditStatement } from "@/lib/audit/log";
import { nowIso } from "@/lib/db/types";
import { adminDebit, adminReleaseHold, changeExpiry, grant, memberLimitStatement, memberLimitValid, refund, resolveShortfall, revokeLot, setReview, setSpendingBlocked } from "./ledger";
import { CONTROL_REASON_MIN, creditFail, SOURCES, type CreditFail, type Source } from "./model";
import { changePrice } from "./prices";
import { historyStatement } from "./spending-limits";
import { savePolicies, saveTrialSettings, validatePolicies, validateTrial } from "./settings";
import { overrideTrial } from "./trials";

type Admin = { email: string; ip?: string | null };
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_.:-]{1,128}$/.test(v) ? v : "");
const reasonOk = (r: unknown): r is string => typeof r === "string" && r.trim().length >= 3 && r.trim().length <= 500;

export async function runAdminCreditAction(core: Db, a: Admin, raw: unknown): Promise<{ ok: true; [k: string]: unknown } | CreditFail> {
  if (!raw || typeof raw !== "object") return creditFail("invalid", "Invalid request.");
  const b = raw as Record<string, unknown>;
  const key = id(b.idempotencyKey);
  const needsKey = ["grant", "deduct", "refund", "refund_export", "revoke_lot", "chargeback", "change_expiry"].includes(String(b.action));
  if (needsKey && !key) return creditFail("invalid", "Missing request ID. Reload the page and try again.");
  const ws = id(b.workspaceId);

  switch (b.action) {
    case "grant": {
      const source = b.source as Source;
      if (!(SOURCES as readonly string[]).includes(source)) return creditFail("invalid", "Choose an allocation type.");
      const exists = await core.prepare("SELECT 1 AS x FROM workspaces WHERE id = ?").bind(ws).first();
      if (!exists) return creditFail("not_found", "Workspace not found.", 404);
      return grant(core, {
        workspaceId: ws,
        source,
        credits: b.credits as number,
        expiresAt: typeof b.expiresAt === "string" && b.expiresAt ? new Date(b.expiresAt).toISOString() : null,
        campaign: typeof b.campaign === "string" ? b.campaign : null,
        actor: { type: "admin", id: a.email },
        reason: String(b.reason ?? ""),
        idempotencyKey: `admin:${key}`,
        audit: a,
      });
    }
    case "deduct":
      return adminDebit(core, a, ws, b.credits, b.reason, `admin:${key}`);
    case "refund":
      return refund(core, a, ws, id(b.entryId), b.reason, `admin:${key}`);
    case "refund_export": {
      // Exceptional cases only (C-91 B): a failed delivery is never refunded automatically, because
      // the fields stay unlocked. Same refund as any charge (reason, audit), then the export is marked.
      const exp = await core.prepare("SELECT ledger_entry_id, refunded_at FROM exports WHERE id = ? AND workspace_id = ?").bind(id(b.exportId), ws).first<{ ledger_entry_id: string | null; refunded_at: string | null }>();
      if (!exp) return creditFail("not_found", "Export not found.", 404);
      if (!exp.ledger_entry_id) return creditFail("invalid", "This export didn't charge any credits.");
      const r = await refund(core, a, ws, exp.ledger_entry_id, b.reason, `admin:${key}`);
      if (!r.ok && r.code !== "conflict") return r;
      await core.prepare("UPDATE exports SET refunded_at = COALESCE(refunded_at, ?) WHERE id = ?").bind(nowIso(), id(b.exportId)).run();
      return r.ok ? r : { ok: true, alreadyRefunded: true };
    }
    case "revoke_lot":
      return revokeLot(core, a, id(b.lotId), "reversal", b.reason, `admin:${key}`);
    case "chargeback":
      return revokeLot(core, a, id(b.lotId), "chargeback", b.reason, `admin:${key}`, { blockSpending: b.blockSpending !== false });
    case "change_expiry":
      return changeExpiry(core, a, id(b.lotId), b.expiresAt === "" || b.expiresAt === null ? null : b.expiresAt, b.reason, `admin:${key}`);
    case "release_hold":
      return adminReleaseHold(core, a, id(b.holdId), b.reason);
    case "set_spending":
      if (typeof b.blocked !== "boolean") return creditFail("invalid", "Invalid request.");
      return setSpendingBlocked(core, a, ws, b.blocked, b.reason);
    case "set_review":
      if (typeof b.review !== "boolean") return creditFail("invalid", "Invalid request.");
      return setReview(core, a, ws, b.review, b.reason);
    case "set_member_limit":
      return setMemberLimitAdmin(core, a, ws, id(b.userId), b);
    case "resolve_shortfall":
      return resolveShortfall(core, a, id(b.shortfallId), b.reason);
    case "change_price": {
      const r = await changePrice(core, a, id(b.actionKey), { credits: b.credits, description: b.description, enabled: b.enabled, isTest: b.isTest, effectiveAt: b.effectiveAt, reason: b.reason });
      return r.ok ? { ok: true, version: r.price.version } : r;
    }
    case "save_policies": {
      if (!reasonOk(b.reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
      const v = validatePolicies(b.policies);
      if (typeof v === "string") return creditFail("invalid", v);
      await savePolicies(core, v, a, b.reason.trim());
      return { ok: true };
    }
    case "save_trial": {
      if (!reasonOk(b.reason)) return creditFail("invalid", "Give a reason (3 to 500 characters).");
      const v = validateTrial(b.trial);
      if (typeof v === "string") return creditFail("invalid", v);
      await saveTrialSettings(core, v, a, b.reason.trim());
      return { ok: true };
    }
    case "trial_override":
      return overrideTrial(core, a, ws, id(b.userId), b.credits, b.days, b.reason);
    default:
      return creditFail("invalid", "Unknown action.");
  }
}

/**
 * W3.2 (C-67 decision 2): an admin sets one member's spending on/off and monthly limit. The member
 * must belong to the (not deleted) workspace; a meaningful reason is required; the limit and its audit
 * entry are written in one batch, so neither exists without the other. Enforcement is unchanged: the
 * database and the credit service already refuse charges over the limit (0010).
 */
async function setMemberLimitAdmin(core: Db, a: Admin, ws: string, userId: string, b: Record<string, unknown>) {
  const reason = typeof b.reason === "string" ? b.reason.trim() : "";
  if (reason.length < CONTROL_REASON_MIN || reason.length > 500) return creditFail("invalid", `Give a reason (${CONTROL_REASON_MIN} to 500 characters).`);
  const v = { spendingEnabled: b.spendingEnabled as boolean, monthlyLimit: (b.monthlyLimit ?? null) as number | null };
  if (!memberLimitValid(v)) return creditFail("invalid", "Enter a whole number of credits, or no limit.");
  const member = await core
    .prepare("SELECT 1 AS x FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.workspace_id = ? AND m.user_id = ? AND w.status != 'deleted'")
    .bind(ws, userId)
    .first();
  if (!member) return creditFail("not_found", "That person isn't a member of this workspace.", 404);
  const prev = await core
    .prepare("SELECT spending_enabled, monthly_limit FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?")
    .bind(ws, userId)
    .first<{ spending_enabled: number; monthly_limit: number | null }>();
  const at = nowIso();
  await core.batch([
    historyStatement(core, ws, "member_spending", userId, "SELECT COALESCE((SELECT spending_enabled FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?), 1)", [ws, userId], v.spendingEnabled ? 1 : 0, `admin:${a.email}`, reason, at),
    historyStatement(core, ws, "member_limit", userId, "SELECT monthly_limit FROM credit_member_limits WHERE workspace_id = ? AND user_id = ?", [ws, userId], v.monthlyLimit, `admin:${a.email}`, reason, at),
    memberLimitStatement(core, ws, userId, a.email, v, at),
    auditStatement(
      core,
      {
        actor: a.email,
        action: "credits.member_limit_changed",
        targetType: "workspace",
        targetId: ws,
        ip: a.ip,
        detail: {
          userId,
          before: prev ? { spendingEnabled: prev.spending_enabled === 1, monthlyLimit: prev.monthly_limit } : null,
          after: v,
          reason,
        },
      },
      at,
    ),
  ]);
  return { ok: true as const };
}
