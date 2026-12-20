// Workspace notifications (C-81), run by the 15-minute cron. Read-only on product data: it only reads
// balances, workspace events and paid orders, and writes its own notification_log.
//
// - low_credits: once per UAE day while a workspace's available credits are below its threshold
//   (only workspaces that have had credits). To owners and admins who keep it on.
// - team: someone joined, left, was removed, changed role, or ownership moved. To owners and admins
//   who keep it on, except the person who did it.
// - purchases: a credit purchase was paid. To owners and admins who keep it on.
// Each (event, recipient, channel) is logged once by a unique key before anything is sent, so a
// repeated or overlapping run never sends twice. Slack, when connected, gets the same events the
// owner chose. No message bodies or addresses are logged.
import { nowIso, type Db } from "@/lib/db/types";
import { sendEmail, type EmailEnv } from "@/lib/email";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { getPolicy, postToSlack, type Poster, type SlackEvent } from "@/lib/workspaces/policies";

export type NotifyEnv = EmailEnv & PrivacyKeyEnv & { PUBLIC_APP_URL?: string };
export type NotifyDeps = { core: Db; env: NotifyEnv; send?: typeof sendEmail; slackFetcher?: Poster; now?: Date };
type Kind = SlackEvent;
type Recipient = { user_id: string; email: string; name: string | null };

const PREF: Record<Kind, string> = { low_credits: "notify_low_credits", team: "notify_team", purchases: "notify_purchases" };
const uaeDay = (d: Date) => new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function recipients(core: Db, ws: string, kind: Kind, except: string | null): Promise<Recipient[]> {
  const { results } = await core
    .prepare(
      `SELECT m.user_id, u.email, u.name FROM workspace_members m JOIN "user" u ON u.id = m.user_id LEFT JOIN user_preferences p ON p.user_id = m.user_id
       WHERE m.workspace_id = ? AND m.role IN ('owner', 'admin') AND COALESCE(p.${PREF[kind]}, 1) = 1 AND (? IS NULL OR m.user_id <> ?)`,
    )
    .bind(ws, except, except)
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

async function deliver(d: NotifyDeps, ws: string, kind: Kind, key: string, except: string | null, msg: { subject: string; text: string; link: string }) {
  const send = d.send ?? sendEmail;
  const app = (d.env.PUBLIC_APP_URL ?? "https://uaegtm.com").replace(/\/$/, "");
  for (const r of await recipients(d.core, ws, kind, except)) {
    const id = await claim(d.core, `${key}:email:${r.user_id}`, ws, kind, "email", r.user_id);
    if (!id) continue;
    const res = await send(d.env, {
      to: r.email,
      subject: msg.subject,
      text: `${msg.text}\n\n${app}${msg.link}\n\nYou can change these emails in Settings → Notifications.`,
      html: `<p>${esc(msg.text)}</p><p><a href="${esc(app + msg.link)}">Open UAEGTM</a></p><p style="color:#666;font-size:12px">You can change these emails in Settings → Notifications.</p>`,
    }).catch(() => ({ ok: false as const, error: "send failed" }));
    await mark(d.core, id, res.ok ? ("skipped" in res ? "skipped" : "sent") : "failed");
  }
  const policy = await getPolicy(d.core, ws);
  if (policy.slack.connected && policy.slack.events.includes(kind)) {
    const id = await claim(d.core, `${key}:slack`, ws, kind, "slack", null);
    if (id) await mark(d.core, id, (await postToSlack(d.core, d.env, ws, `${msg.text} ${app}${msg.link}`, d.slackFetcher)) === "sent" ? "sent" : "failed");
  }
}

const TEAM: Record<string, (who: string, whom: string) => string> = {
  "invitation.accepted": (who) => `${who} joined the workspace.`,
  "member.left": (who) => `${who} left the workspace.`,
  "member.removed": (who, whom) => `${who} removed ${whom} from the workspace.`,
  "member.role_changed": (who, whom) => `${who} changed the role of ${whom}.`,
  "ownership.transferred": (who, whom) => `${who} transferred ownership to ${whom}.`,
};

export async function runNotifications(d: NotifyDeps): Promise<{ lowCredits: number; team: number; purchases: number }> {
  const now = d.now ?? new Date();
  const since = new Date(now.getTime() - 2 * 3600_000).toISOString();
  const out = { lowCredits: 0, team: 0, purchases: 0 };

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
      subject: `${w.name}: ${w.available} credits left`,
      text: `${w.name} has ${w.available.toLocaleString("en-US")} credits available, below the ${w.threshold.toLocaleString("en-US")}-credit alert set for the workspace.`,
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
    await deliver(d, e.workspace_id, "team", `team:${e.id}`, e.actor_id, { subject: `${e.ws_name}: team change`, text: `${e.ws_name}: ${TEAM[e.action](who, whom)}`, link: "/app/settings/team" });
  }

  // Paid credit purchases in the last two hours.
  const { results: orders } = await d.core
    .prepare("SELECT o.id, o.workspace_id, o.credits, w.name AS ws_name FROM billing_orders o JOIN workspaces w ON w.id = o.workspace_id WHERE o.status = 'paid' AND o.paid_at >= ? LIMIT 500")
    .bind(since)
    .all<{ id: string; workspace_id: string; credits: number; ws_name: string }>();
  for (const o of orders) {
    out.purchases++;
    await deliver(d, o.workspace_id, "purchases", `purchase:${o.id}`, null, { subject: `${o.ws_name}: credits purchased`, text: `${o.ws_name}: a purchase of ${o.credits.toLocaleString("en-US")} credits was paid and added to the workspace.`, link: "/app/settings/billing" });
  }
  return out;
}
