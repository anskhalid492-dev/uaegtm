// The browser side of connecting and picking (C-91): state + PKCE kept server-side in KV for 10
// minutes, bound to the signed-in member and workspace, single use. Nothing secret reaches the
// browser: it only ever carries the random state and Google's one-time code.
import { creditFail, type CreditFail } from "@/lib/credits/model";
import type { Actor } from "@/lib/workspaces/model";
import { connectUrl, exchangeConnect, exchangePicker, pickerUrl, pkceChallenge, randomToken } from "./oauth";
import { activeConnection, saveConnection } from "./connections";
import { mayConnect, type SheetsServiceDeps } from "./service";

type Kv = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>; delete(k: string): Promise<void> };
type State = { purpose: "connect" | "pick"; ws: string; user: string; verifier: string; back: string };

const WS = /^ws_[A-Za-z0-9_-]{1,80}$/;
/** Only our own app pages are allowed as the place to come back to. */
export const safeBack = (v: unknown) => (typeof v === "string" && /^\/app\/[A-Za-z0-9/_?=&.-]{0,200}$/.test(v) && !v.includes("//") ? v : "/app/settings/integrations");

export async function begin(d: SheetsServiceDeps, kv: Kv, actor: Actor & { email?: string | null }, purpose: "connect" | "pick", wsRaw: unknown, back: unknown): Promise<{ ok: true; url: string } | CreditFail> {
  if (typeof wsRaw !== "string" || !WS.test(wsRaw)) return creditFail("invalid", "Choose a workspace first.");
  const no = await mayConnect(d, actor, wsRaw);
  if (no) return no;
  let hint: string | null = null;
  if (purpose === "pick") {
    const conn = await activeConnection(d.core, wsRaw, actor.userId);
    if (!conn) return creditFail("invalid", "Connect Google Sheets first.", 409);
    hint = conn.google_email;
  }
  const state = randomToken();
  const verifier = randomToken(48);
  await kv.put(`sheets-oauth:${state}`, JSON.stringify({ purpose, ws: wsRaw, user: actor.userId, verifier, back: safeBack(back) } satisfies State), { expirationTtl: 600 });
  const challenge = await pkceChallenge(verifier);
  return { ok: true, url: purpose === "connect" ? connectUrl(d.client, state, challenge, null) : pickerUrl(d.client, state, challenge, hint) };
}

/** Handles Google's redirect back. Returns where to send the member, with a short outcome flag. */
export async function complete(d: SheetsServiceDeps, kv: Kv, actor: Actor, url: URL): Promise<string> {
  const stateId = url.searchParams.get("state") ?? "";
  const raw = /^[A-Za-z0-9_-]{20,100}$/.test(stateId) ? await kv.get(`sheets-oauth:${stateId}`) : null;
  if (!raw) return "/app/settings/integrations?sheets=expired";
  await kv.delete(`sheets-oauth:${stateId}`);
  const st = JSON.parse(raw) as State;
  const to = (flag: string, extra = "") => `${st.back}${st.back.includes("?") ? "&" : "?"}sheets=${flag}${extra}`;
  // The state belongs to whoever started it: a link opened by someone else does nothing.
  if (st.user !== actor.userId) return "/app/settings/integrations?sheets=expired";
  if (url.searchParams.get("error")) return to("cancelled");
  const code = url.searchParams.get("code") ?? "";
  if (!code || code.length > 2048) return to("failed");
  const no = await mayConnect(d, actor, st.ws);
  if (no) return to("unavailable");
  if (st.purpose === "connect") {
    const x = await exchangeConnect(d.client, code, st.verifier);
    if (!x.ok) return to(x.code === "denied" ? "scope" : "failed");
    const saved = await saveConnection(d.core, d.env, d.client, st.ws, actor.userId, x);
    return to(saved.ok ? "connected" : "failed");
  }
  const picked = (url.searchParams.get("picked_file_ids") ?? "").split(",").filter(Boolean);
  const x = await exchangePicker(d.client, code, st.verifier);
  if (!x.ok || picked.length !== 1 || !/^[A-Za-z0-9_-]{10,100}$/.test(picked[0])) return to("pick_failed");
  const pickId = `pk_${crypto.randomUUID().replace(/-/g, "")}`;
  await kv.put(`sheets-pick:${pickId}`, JSON.stringify({ ws: st.ws, user: actor.userId, spreadsheetId: picked[0] }), { expirationTtl: 900 });
  return to("picked", `&pick=${pickId}`);
}
