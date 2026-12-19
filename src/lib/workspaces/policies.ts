// Workspace security policies and the Slack integration (C-81). Owners change them (policies.manage);
// every member can read what applies to them. Enforcement is on the server, where each action runs:
// invitations (workspace service), exports and reveals (actions + download route).
import { masterKeys } from "@/lib/ai/settings";
import { nowIso, type Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { fail, type Actor, type Fail, type Role } from "./model";
import { authorize, eventStatement } from "./service";

export const SLACK_EVENTS = ["low_credits", "team", "purchases"] as const;
export type SlackEvent = (typeof SLACK_EVENTS)[number];
export type Policy = {
  inviteDomains: string[];
  exportsAdminsOnly: boolean;
  revealsAdminsOnly: boolean;
  lowCreditThreshold: number;
  slack: { connected: boolean; events: SlackEvent[]; setAt: string | null; setBy: string | null; lastOkAt: string | null; lastError: string | null };
};
export const DEFAULT_POLICY: Policy = { inviteDomains: [], exportsAdminsOnly: false, revealsAdminsOnly: false, lowCreditThreshold: 20, slack: { connected: false, events: [...SLACK_EVENTS], setAt: null, setBy: null, lastOkAt: null, lastError: null } };

type Row = {
  invite_domains: string;
  exports_admins_only: number;
  reveals_admins_only: number;
  low_credit_threshold: number;
  slack_webhook_enc: string | null;
  slack_key_version: number | null;
  slack_events: string;
  slack_set_at: string | null;
  slack_set_by: string | null;
  slack_last_ok_at: string | null;
  slack_last_error: string | null;
};
const arr = (v: string) => {
  try {
    const a = JSON.parse(v) as unknown;
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const toPolicy = (r: Row | null): Policy =>
  r
    ? {
        inviteDomains: arr(r.invite_domains),
        exportsAdminsOnly: r.exports_admins_only === 1,
        revealsAdminsOnly: r.reveals_admins_only === 1,
        lowCreditThreshold: r.low_credit_threshold,
        slack: { connected: !!r.slack_webhook_enc, events: arr(r.slack_events).filter((e): e is SlackEvent => (SLACK_EVENTS as readonly string[]).includes(e)), setAt: r.slack_set_at, setBy: r.slack_set_by, lastOkAt: r.slack_last_ok_at, lastError: r.slack_last_error },
      }
    : DEFAULT_POLICY;

async function row(core: Db, ws: string) {
  return core.prepare("SELECT * FROM workspace_policies WHERE workspace_id = ?").bind(ws).first<Row>();
}
export async function getPolicy(core: Db, ws: string): Promise<Policy> {
  return toPolicy(await row(core, ws));
}

// ---------- enforcement (pure) ----------

const DOMAIN = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const emailDomain = (email: string) => email.trim().toLowerCase().split("@").pop() ?? "";
/** Invitations only to the listed domains (or their subdomains); an empty list allows any. */
export function inviteAllowed(p: Pick<Policy, "inviteDomains">, email: string): boolean {
  if (!p.inviteDomains.length) return true;
  const d = emailDomain(email);
  return p.inviteDomains.some((x) => d === x || d.endsWith(`.${x}`));
}
/** Exports and reveals can be limited to owners and admins. */
export function actionAllowed(p: Pick<Policy, "exportsAdminsOnly" | "revealsAdminsOnly">, role: Role, action: "export" | "reveal"): boolean {
  const limited = action === "export" ? p.exportsAdminsOnly : p.revealsAdminsOnly;
  return !limited || role === "owner" || role === "admin";
}
export const policyMessage = (action: "export" | "reveal") => `Your workspace allows only owners and admins to ${action === "export" ? "export" : "reveal contact details"}. Ask one of them.`;

// ---------- changes (owners only, recorded in the workspace activity log) ----------

async function upsert(core: Db, ws: string, cols: Record<string, string | number | null>, by: string, event: { actor: string; action: string; detail: Record<string, unknown> }) {
  const at = nowIso();
  const keys = Object.keys(cols);
  await core.batch([
    core
      .prepare(
        `INSERT INTO workspace_policies (workspace_id, ${keys.join(", ")}, updated_at, updated_by) VALUES (?, ${keys.map(() => "?").join(", ")}, ?, ?)
         ON CONFLICT (workspace_id) DO UPDATE SET ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .bind(ws, ...keys.map((k) => cols[k]), at, by),
    eventStatement(core, ws, event.actor, event.action, null, event.detail, at),
  ]);
}

export async function updatePolicy(core: Db, actor: Actor, ws: string, b: { inviteDomains: unknown; exportsAdminsOnly: unknown; revealsAdminsOnly: unknown; lowCreditThreshold: unknown }): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, ws, "policies.manage");
  if (!a.ok) return a;
  if (!Array.isArray(b.inviteDomains) || b.inviteDomains.length > 20) return fail(400, "List up to 20 email domains.");
  const domains = [...new Set(b.inviteDomains.map((d) => String(d).trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
  const bad = domains.find((d) => !DOMAIN.test(d));
  if (bad) return fail(400, `"${bad}" isn't an email domain like company.ae.`);
  if (domains.length && !inviteAllowed({ inviteDomains: domains }, actor.email)) return fail(400, `Include your own domain (${emailDomain(actor.email)}), or you couldn't invite colleagues from it.`);
  if (typeof b.exportsAdminsOnly !== "boolean" || typeof b.revealsAdminsOnly !== "boolean") return fail(400, "Invalid request.");
  const t = Number(b.lowCreditThreshold);
  if (!Number.isInteger(t) || t < 0 || t > 1_000_000) return fail(400, "Use a whole number of credits for the low-balance alert.");
  const before = await getPolicy(core, ws);
  await upsert(
    core,
    ws,
    { invite_domains: JSON.stringify(domains), exports_admins_only: b.exportsAdminsOnly ? 1 : 0, reveals_admins_only: b.revealsAdminsOnly ? 1 : 0, low_credit_threshold: t },
    actor.userId,
    { actor: actor.userId, action: "workspace.policy_changed", detail: { from: { inviteDomains: before.inviteDomains, exportsAdminsOnly: before.exportsAdminsOnly, revealsAdminsOnly: before.revealsAdminsOnly, lowCreditThreshold: before.lowCreditThreshold }, to: { inviteDomains: domains, exportsAdminsOnly: b.exportsAdminsOnly, revealsAdminsOnly: b.revealsAdminsOnly, lowCreditThreshold: t } } },
  );
  return { ok: true };
}

// ---------- Slack (incoming webhook; the address is a secret) ----------

const SLACK_URL = /^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9]+\/[A-Za-z0-9]+\/[A-Za-z0-9]+$/;
const enc = new TextEncoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function connectSlack(core: Db, env: PrivacyKeyEnv, actor: Actor, ws: string, url: unknown, events: unknown): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, ws, "policies.manage");
  if (!a.ok) return a;
  const ev = Array.isArray(events) ? events.filter((e): e is SlackEvent => (SLACK_EVENTS as readonly unknown[]).includes(e)) : null;
  if (!ev) return fail(400, "Choose what to post.");
  if (url === undefined || url === null || url === "") {
    // Only the choice of events changes.
    if (!(await getPolicy(core, ws)).slack.connected) return fail(400, "Paste a Slack webhook address first.");
    await upsert(core, ws, { slack_events: JSON.stringify(ev) }, actor.userId, { actor: actor.userId, action: "integration.slack_updated", detail: { events: ev } });
    return { ok: true };
  }
  if (typeof url !== "string" || !SLACK_URL.test(url.trim())) return fail(400, "Paste the Slack incoming-webhook address (it starts with https://hooks.slack.com/services/).");
  const k = await masterKeys(env);
  if (!k.ok) return fail(409, "Integrations aren't available right now.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`slack:${ws}`) }, k.keys.keys.get(k.keys.current)!, enc.encode(url.trim())));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  await upsert(core, ws, { slack_webhook_enc: toB64(out), slack_key_version: k.keys.current, slack_events: JSON.stringify(ev), slack_set_at: nowIso(), slack_set_by: actor.email, slack_last_ok_at: null, slack_last_error: null }, actor.userId, { actor: actor.userId, action: "integration.slack_connected", detail: { events: ev } });
  return { ok: true };
}

export async function disconnectSlack(core: Db, actor: Actor, ws: string): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, ws, "policies.manage");
  if (!a.ok) return a;
  await upsert(core, ws, { slack_webhook_enc: null, slack_key_version: null, slack_set_at: null, slack_set_by: null, slack_last_ok_at: null, slack_last_error: null }, actor.userId, { actor: actor.userId, action: "integration.slack_disconnected", detail: {} });
  return { ok: true };
}

export type Poster = (url: string, init: RequestInit) => Promise<Response>;

/** Posts a plain message to the workspace's Slack (server only). Records success or the error, never the address. */
export async function postToSlack(core: Db, env: PrivacyKeyEnv, ws: string, text: string, fetcher: Poster = fetch): Promise<"sent" | "not_connected" | "failed"> {
  const r = await row(core, ws);
  if (!r?.slack_webhook_enc || !r.slack_key_version) return "not_connected";
  const k = await masterKeys(env);
  const key = k.ok ? k.keys.keys.get(r.slack_key_version) : undefined;
  let url: string | null = null;
  if (key)
    try {
      const raw = fromB64(r.slack_webhook_enc);
      url = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: enc.encode(`slack:${ws}`) }, key, raw.slice(12)));
    } catch {
      url = null;
    }
  const record = (ok: boolean, error: string | null) =>
    core.prepare(`UPDATE workspace_policies SET ${ok ? "slack_last_ok_at = ?, slack_last_error = NULL" : "slack_last_error = ?"} WHERE workspace_id = ?`).bind(ok ? nowIso() : error, ws).run();
  if (!url || !SLACK_URL.test(url)) {
    await record(false, "The saved address can't be read. Connect Slack again.");
    return "failed";
  }
  try {
    const res = await fetcher(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), redirect: "error", signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      await record(true, null);
      return "sent";
    }
    await record(false, res.status === 404 || res.status === 410 ? "Slack says this webhook no longer exists. Connect Slack again." : `Slack answered HTTP ${res.status}.`);
  } catch {
    await record(false, "Slack didn't answer.");
  }
  return "failed";
}

/** Sends a test message (owners only). */
export async function testSlack(core: Db, env: PrivacyKeyEnv, actor: Actor, ws: string, fetcher?: Poster): Promise<{ ok: true } | Fail> {
  const a = await authorize(core, actor, ws, "policies.manage");
  if (!a.ok) return a;
  const r = await postToSlack(core, env, ws, "UAEGTM is connected. Workspace notifications will appear in this channel.", fetcher);
  if (r === "sent") return { ok: true };
  return fail(409, r === "not_connected" ? "Connect Slack first." : ((await getPolicy(core, ws)).slack.lastError ?? "Slack didn't accept the message."));
}
