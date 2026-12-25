// Workspace notifications (C-81), run by the 15-minute cron. Read-only on product data: it only reads
// balances, workspace events and paid orders, and writes its own notification_log.
//
// - low_credits: once per UAE day while a workspace's available credits are below its threshold
//   (only workspaces that have had credits). To owners and admins who keep it on.
// - team: someone joined, left, was removed, changed role, or ownership moved. To owners and admins
//   who keep it on, except the person who did it.
// - purchases: a credit purchase was paid. To owners and admins who keep it on.
// - spending: the workspace or a member reached 80% or 100% of a monthly spending limit (100% also when the
//   limit refused a charge). Once per level, limit holder and UAE month; reaching 100% first marks 80% as
//   done so nobody gets two emails at once. To owners and admins who keep it on (and the member, for theirs).
// Each (event, recipient, channel) is logged once by a unique key before anything is sent, so a
// repeated or overlapping run never sends twice. Slack, when connected, gets the same events the
// owner chose. No message bodies or addresses are logged.
import { nowIso, type Db } from "@/lib/db/types";
import type { EmailEnv } from "@/lib/email";
import { sendSystem, type SystemDeps } from "@/lib/email/send";
import { day, money } from "@/lib/email/format";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { getPolicy, postToSlack, type Poster, type SlackEvent } from "@/lib/workspaces/policies";
import { dubaiMonth } from "@/lib/credits/ledger";
import { effectiveLimit, monthBounds, reachedLevels } from "@/lib/credits/spending-limits";

export type NotifyEnv = EmailEnv & PrivacyKeyEnv & { PUBLIC_APP_URL?: string };
export type NotifyDeps = { core: Db; env: NotifyEnv; send?: SystemDeps["send"]; slackFetcher?: Poster; now?: Date };
type Kind = SlackEvent | "spending";
type Recipient = { user_id: string; email: string; name: string | null };

const PREF: Record<Kind, string> = { low_credits: "notify_low_credits", team: "notify_team", purchases: "notify_purchases", spending: "notify_spending" };
const uaeDay = (d: Date) => new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 10);

async function recipients(core: Db, ws: string, kind: Kind, except: string | null, also: string | null = null): Promise<Recipient[]> {
  const { results } = await core
    .prepare(
      `SELECT m.user_id, u.email, u.name FROM workspace_members m JOIN "user" u ON u.id = m.user_id LEFT JOIN user_preferences p ON p.user_id = m.user_id
       WHERE m.workspace_id = ? AND (m.role IN ('owner', 'admin') OR m.user_id = ?) AND COALESCE(p.${PREF[kind]}, 1) = 1 AND (? IS NULL OR m.user_id <> ?)`,
    )
    .bind(ws, also, except, except)
    .all<Recipient>();
  return results;
}

/** Claims a dedupe key; true when this run is the first to do so. */
async function claim(core: Db, key: string, ws: string, kind: Kind, channel: "email" | "slack", userId: string | null): Promise<string | null> {
  const id = `ntf_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const r = await core.prepare("INSERT OR IGNORE INTO notification_log (id, dedupe_key, workspace_id, kind, channel, user_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'skipped', ?)").bind(id, key, ws, kind, channel, userId, nowIso()).run();
  return r.meta.changes ? id : null;
}
const mark = (core: Db, id: string, status: "sent" | "failed" | "skipped") => core.prepare("UPDATE notification_log SET status = ? WHERE id = ?").bind(status, id).run();

/** A notification: which system email (C-140), its values, and the one-line text for Slack. */
type Msg = { template: string; vars: Record<string, string>; slack: string; link: string };

async function deliver(d: NotifyDeps, ws: string, kind: Kind, key: string, except: string | null, msg: Msg, also: string | null = null) {
  const app = (d.env.PUBLIC_APP_URL ?? "https://uaegtm.com").replace(/\/$/, "");
  for (const r of await recipients(d.core, ws, kind, except, also)) {
    const id = await claim(d.core, `${key}:email:${r.user_id}`, ws, kind, "email", r.user_id);
    if (!id) continue;
    const out = await sendSystem({ core: d.core, env: d.env, send: d.send }, msg.template, r.email, msg.vars, { workspaceId: ws }).catch(() => "failed" as const);
    await mark(d.core, id, out === "sent" ? "sent" : out === "failed" ? "failed" : "skipped");
  }
  const policy = await getPolicy(d.core, ws);
  if (kind !== "spending" && policy.slack.connected && policy.slack.events.includes(kind)) {
    const id = await claim(d.core, `${key}:slack`, ws, kind, "slack", null);
    if (id) await mark(d.core, id, (await postToSlack(d.core, d.env, ws, `${msg.slack} ${app}${msg.link}`, d.slackFetcher)) === "sent" ? "sent" : "failed");
  }
}

const n = (x: number) => x.toLocaleString("en-US");

const TEAM: Record<string, (who: string, whom: string) => string> = {
  "invitation.accepted": (who) => `${who} joined the workspace.`,
  "member.left": (who) => `${who} left the workspace.`,
  "member.removed": (who, whom) => `${who} removed ${whom} from the workspace.`,
  "member.role_changed": (who, whom) => `${who} changed the role of ${whom}.`,
  "ownership.transferred": (who, whom) => `${who} transferred ownership to ${whom}.`,
};

/** Marks lower alert levels as done for everyone who would get them, without sending anything. */
async function skipLevels(d: NotifyDeps, ws: string, keys: string[], also: string | null) {
  for (const r of await recipients(d.core, ws, "spending", null, also)) for (const k of keys) await claim(d.core, `${k}:email:${r.user_id}`, ws, "spending", "email", r.user_id);
}

async function spendingAlerts(d: NotifyDeps, now: Date): Promise<number> {
  const month = dubaiMonth(now);
  const { start, end } = monthBounds(month);
  let sent = 0;
  const { results: wss } = await d.core
    .prepare(
      `SELECT w.id, w.name, o.monthly_limit AS owner, a.monthly_limit AS admin, COALESCE(u.used, 0) AS used,
              EXISTS (SELECT 1 FROM credit_failures f WHERE f.workspace_id = w.id AND f.code = 'workspace_limit_reached' AND f.created_at >= ? AND f.created_at < ?) AS refused
         FROM workspaces w LEFT JOIN credit_workspace_owner_limits o ON o.workspace_id = w.id LEFT JOIN credit_workspace_limits a ON a.workspace_id = w.id
         LEFT JOIN credit_workspace_usage u ON u.workspace_id = w.id AND u.month = ?
        WHERE w.status = 'active' AND (o.monthly_limit IS NOT NULL OR a.monthly_limit IS NOT NULL)`,
    )
    .bind(start, end, month)
    .all<{ id: string; name: string; owner: number | null; admin: number | null; used: number; refused: number }>();
  for (const w of wss) {
    const limit = effectiveLimit(w.owner, w.admin);
    const levels = reachedLevels(w.used, limit, w.refused === 1);
    if (!levels.length || limit === null) continue;
    const top = levels[levels.length - 1];
    const key = (l: number) => `spending:ws:${w.id}:${month}:${l}`;
    await skipLevels(d, w.id, levels.slice(0, -1).map(key), null);
    sent++;
    await deliver(d, w.id, "spending", key(top), null, {
      template: "workspace.spending_limit",
      vars: { workspace_name: w.name, percent: String(top), used: n(w.used), limit: n(limit), paused_line: top === 100 ? "Reveals and exports are paused until the limit is raised or the month ends." : "" },
      slack: `${w.name} has used ${n(w.used)} of its ${n(limit)}-credit monthly spending limit.`,
      link: "/app/settings/spending",
    });
  }
  const { results: members } = await d.core
    .prepare(
      `SELECT l.workspace_id AS ws, l.user_id AS uid, w.name AS ws_name, COALESCE(NULLIF(x.name, ''), x.email) AS who, l.monthly_limit AS lim, COALESCE(g.used, 0) AS used,
              EXISTS (SELECT 1 FROM credit_failures f WHERE f.workspace_id = l.workspace_id AND f.actor_id = l.user_id AND f.code = 'member_limit_reached' AND f.created_at >= ? AND f.created_at < ?) AS refused
         FROM credit_member_limits l JOIN workspaces w ON w.id = l.workspace_id JOIN workspace_members m ON m.workspace_id = l.workspace_id AND m.user_id = l.user_id JOIN "user" x ON x.id = l.user_id
         LEFT JOIN credit_member_usage g ON g.workspace_id = l.workspace_id AND g.user_id = l.user_id AND g.month = ?
        WHERE w.status = 'active' AND l.monthly_limit IS NOT NULL`,
    )
    .bind(start, end, month)
    .all<{ ws: string; uid: string; ws_name: string; who: string; lim: number; used: number; refused: number }>();
  for (const m of members) {
    const levels = reachedLevels(m.used, m.lim, m.refused === 1);
    if (!levels.length) continue;
    const top = levels[levels.length - 1];
    const key = (l: number) => `spending:member:${m.ws}:${m.uid}:${month}:${l}`;
    await skipLevels(d, m.ws, levels.slice(0, -1).map(key), m.uid);
    sent++;
    await deliver(d, m.ws, "spending", key(top), null, {
      template: "workspace.member_limit",
      vars: { workspace_name: m.ws_name, member_name: m.who, percent: String(top), used: n(m.used), limit: n(m.lim) },
      slack: `${m.ws_name}: ${m.who} has used ${n(m.used)} of their ${n(m.lim)}-credit monthly allowance.`,
      link: "/app/settings/spending",
    }, m.uid);
  }
  return sent;
}

/**
 * Required emails to a workspace's owners (C-140): account status, refunds and disputes. No preference can
 * turn them off; the email log's dedupe key (event + owner) makes sure each one goes out once.
 */
async function toOwners(d: NotifyDeps, ws: string, template: string, vars: Record<string, string>, key: string): Promise<number> {
  const { results } = await d.core.prepare(`SELECT m.user_id, u.email FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? AND m.role = 'owner'`).bind(ws).all<{ user_id: string; email: string }>();
  let sent = 0;
  for (const o of results) if ((await sendSystem({ core: d.core, env: d.env, send: d.send }, template, o.email, vars, { workspaceId: ws, dedupeKey: `${key}:${o.user_id}` }).catch(() => "failed")) === "sent") sent++;
  return sent;
}

const STATUS_EMAIL: Record<string, string> = { "workspace.restricted": "workspace.restricted", "workspace.restriction_lifted": "workspace.restriction_lifted", "workspace.suspended": "workspace.suspended", "workspace.reactivated": "workspace.reactivated" };

export async function runNotifications(d: NotifyDeps): Promise<{ lowCredits: number; team: number; purchases: number; spending: number; status: number; billing: number; expiring: number }> {
  const now = d.now ?? new Date();
  const since = new Date(now.getTime() - 2 * 3600_000).toISOString();
  const out = { lowCredits: 0, team: 0, purchases: 0, spending: 0, status: 0, billing: 0, expiring: 0 };

  // Low balance (workspaces that have had credits), once per UAE day.
  const { results: low } = await d.core
    .prepare(
      `SELECT w.id, w.name, COALESCE(p.low_credit_threshold, 20) AS threshold,
              COALESCE((SELECT SUM(l.remaining) FROM credit_lots l WHERE l.workspace_id = w.id AND l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > ?)), 0) AS available
       FROM workspaces w LEFT JOIN workspace_policies p ON p.workspace_id = w.id
       WHERE w.status = 'active' AND EXISTS (SELECT 1 FROM credit_lots l WHERE l.workspace_id = w.id)`,
    )
    .bind(now.toISOString())
    .all<{ id: string; name: string; threshold: number; available: number }>();
  for (const w of low.filter((x) => x.threshold > 0 && x.available < x.threshold)) {
    out.lowCredits++;
    await deliver(d, w.id, "low_credits", `low_credits:${w.id}:${uaeDay(now)}`, null, {
      template: "credits.low_balance",
      vars: { workspace_name: w.name, available: n(w.available), threshold: n(w.threshold) },
      slack: `${w.name} has ${n(w.available)} credits available, below the ${n(w.threshold)}-credit alert set for the workspace.`,
      link: "/app/credits",
    });
  }

  // Team changes in the last two hours (the job runs every 15 minutes; the key prevents repeats).
  const { results: events } = await d.core
    .prepare(
      `SELECT e.id, e.workspace_id, e.action, e.actor_id, w.name AS ws_name, a.name AS actor_name, a.email AS actor_email, t.name AS target_name, t.email AS target_email
       FROM workspace_events e JOIN workspaces w ON w.id = e.workspace_id LEFT JOIN "user" a ON a.id = e.actor_id LEFT JOIN "user" t ON t.id = e.target
       WHERE e.created_at >= ? AND e.action IN ('invitation.accepted', 'member.left', 'member.removed', 'member.role_changed', 'ownership.transferred') ORDER BY e.created_at LIMIT 500`,
    )
    .bind(since)
    .all<{ id: string; workspace_id: string; action: string; actor_id: string | null; ws_name: string; actor_name: string | null; actor_email: string | null; target_name: string | null; target_email: string | null }>();
  for (const e of events) {
    out.team++;
    const who = e.actor_name || e.actor_email || (e.actor_id ? "Someone" : "UAEGTM support"); // admin changes have no customer actor
    const whom = e.target_name || e.target_email || "a member";
    const change = TEAM[e.action](who, whom);
    await deliver(d, e.workspace_id, "team", `team:${e.id}`, e.actor_id, { template: "workspace.team_change", vars: { workspace_name: e.ws_name, change }, slack: `${e.ws_name}: ${change}`, link: "/app/settings/team" });
  }

  // Paid credit purchases in the last two hours.
  const { results: orders } = await d.core
    .prepare(
      `SELECT o.id, o.workspace_id, o.credits, o.amount_minor, o.currency, o.paid_at, w.name AS ws_name, COALESCE(k.name, 'Credits') AS pack,
              (SELECT l.expires_at FROM billing_payments p JOIN credit_lots l ON l.id = p.credit_lot_id WHERE p.order_id = o.id LIMIT 1) AS expires_at
         FROM billing_orders o JOIN workspaces w ON w.id = o.workspace_id LEFT JOIN billing_packs k ON k.id = o.pack_id
        WHERE o.status = 'paid' AND o.paid_at >= ? LIMIT 500`,
    )
    .bind(since)
    .all<{ id: string; workspace_id: string; credits: number; amount_minor: number; currency: string; paid_at: string; ws_name: string; pack: string; expires_at: string | null }>();
  for (const o of orders) {
    out.purchases++;
    await deliver(d, o.workspace_id, "purchases", `purchase:${o.id}`, null, {
      template: "credits.purchased",
      vars: { workspace_name: o.ws_name, package_name: o.pack, credits_added: n(o.credits), amount: money(o.amount_minor, o.currency), payment_date: day(o.paid_at), expiry_date: o.expires_at ? day(o.expires_at) : "", transaction_id: o.id },
      slack: `${o.ws_name}: a purchase of ${n(o.credits)} credits was paid and added to the workspace.`,
      link: "/app/settings/billing",
    });
  }
  out.spending = await spendingAlerts(d, now);

  // Workspace status changes made by UAEGTM (restricted, lifted, suspended, reactivated): owners, always.
  const { results: status } = await d.core
    .prepare(`SELECT e.id, e.workspace_id, e.action, w.name FROM workspace_events e JOIN workspaces w ON w.id = e.workspace_id WHERE e.created_at >= ? AND e.action IN ('workspace.restricted', 'workspace.restriction_lifted', 'workspace.suspended', 'workspace.reactivated') ORDER BY e.created_at LIMIT 200`)
    .bind(since)
    .all<{ id: string; workspace_id: string; action: string; name: string }>();
  for (const e of status) out.status += await toOwners(d, e.workspace_id, STATUS_EMAIL[e.action], { workspace_name: e.name }, `status:${e.id}`);

  // Refunds the payment provider confirmed, and disputes it reported: owners, always.
  const { results: refunds } = await d.core
    .prepare(`SELECT r.id, r.workspace_id, r.amount_minor, r.currency, p.order_id, w.name FROM billing_refunds r JOIN billing_payments p ON p.id = r.payment_id JOIN workspaces w ON w.id = r.workspace_id WHERE r.status = 'succeeded' AND r.updated_at >= ? LIMIT 200`)
    .bind(since)
    .all<{ id: string; workspace_id: string; amount_minor: number; currency: string; order_id: string | null; name: string }>();
  for (const r of refunds) out.billing += await toOwners(d, r.workspace_id, "billing.refund_completed", { workspace_name: r.name, amount: money(r.amount_minor, r.currency), transaction_id: r.order_id ?? r.id }, `refund:${r.id}`);
  const { results: disputes } = await d.core
    .prepare(`SELECT x.id, x.workspace_id, x.amount_minor, x.currency, p.order_id, w.name FROM billing_disputes x JOIN billing_payments p ON p.id = x.payment_id JOIN workspaces w ON w.id = x.workspace_id WHERE x.created_at >= ? LIMIT 200`)
    .bind(since)
    .all<{ id: string; workspace_id: string; amount_minor: number; currency: string; order_id: string | null; name: string }>();
  for (const x of disputes) out.billing += await toOwners(d, x.workspace_id, "billing.dispute_opened", { workspace_name: x.name, amount: money(x.amount_minor, x.currency), transaction_id: x.order_id ?? x.id }, `dispute:${x.id}`);

  // Credits expiring within 7 days, once per lot (owners and admins who keep balance alerts on).
  const week = new Date(now.getTime() + 7 * 86_400_000).toISOString();
  const { results: lots } = await d.core
    .prepare(`SELECT l.id, l.workspace_id, l.remaining, l.expires_at, w.name FROM credit_lots l JOIN workspaces w ON w.id = l.workspace_id WHERE w.status = 'active' AND l.status = 'active' AND l.remaining > 0 AND l.expires_at > ? AND l.expires_at <= ? LIMIT 500`)
    .bind(now.toISOString(), week)
    .all<{ id: string; workspace_id: string; remaining: number; expires_at: string; name: string }>();
  for (const l of lots) {
    out.expiring++;
    await deliver(d, l.workspace_id, "low_credits", `expiring:${l.id}`, null, {
      template: "credits.expiring_soon",
      vars: { workspace_name: l.name, credits: n(l.remaining), expiry_date: day(l.expires_at) },
      slack: `${l.name}: ${n(l.remaining)} credits expire on ${day(l.expires_at)}.`,
      link: "/app/credits",
    });
  }
  return out;
}
