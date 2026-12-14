// Admin credit actions (C-43) behind POST /api/admin/credits. The route checks admin access and
// same-origin; this validates the body and calls the credit service. Every action needs a reason
// and is written to the admin audit log in the same transaction as the change.

import type { Db } from "@/lib/db/types";
import { adminDebit, adminReleaseHold, changeExpiry, grant, refund, resolveShortfall, revokeLot, setReview, setSpendingBlocked } from "./ledger";
import { creditFail, SOURCES, type CreditFail, type Source } from "./model";
import { changePrice } from "./prices";
import { savePolicies, saveTrialSettings, validatePolicies, validateTrial } from "./settings";
import { overrideTrial } from "./trials";

type Admin = { email: string; ip?: string | null };
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_.:-]{1,128}$/.test(v) ? v : "");
const reasonOk = (r: unknown): r is string => typeof r === "string" && r.trim().length >= 3 && r.trim().length <= 500;

export async function runAdminCreditAction(core: Db, a: Admin, raw: unknown): Promise<{ ok: true; [k: string]: unknown } | CreditFail> {
  if (!raw || typeof raw !== "object") return creditFail("invalid", "Invalid request.");
  const b = raw as Record<string, unknown>;
  const key = id(b.idempotencyKey);
  const needsKey = ["grant", "deduct", "refund", "revoke_lot", "chargeback", "change_expiry"].includes(String(b.action));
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
