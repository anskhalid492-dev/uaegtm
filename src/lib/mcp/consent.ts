// The OAuth consent page for MCP clients (C-90). The customer signs in with their normal UAEGTM account,
// sees which app is asking (its verified domain, or a warning that the name is self-asserted), where the
// access goes (redirect host, with a warning for local apps), picks ONE workspace and what to allow.
// On approval a connection row is recorded and the grant carries { userId, workspaceId, connectionId }.
// Everything shown that came from the client is escaped. The page can't be framed (security headers +
// the library's consent headers) and the form only works once, in the browser that opened it.

// Type-only: the library imports `cloudflare:workers`, so it runs only in worker.ts, which hands its
// helper API to the few app routes that need it as env.MCP_OAUTH (see worker.ts, OAUTH_HELPER_PATHS).
import type { AuthRequest, ConsentDescription, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import type { Db } from "@/lib/db/types";
import { eventStatement, listMemberships } from "@/lib/workspaces/service";
import { authorize } from "@/lib/workspaces/service";
import type { Actor } from "@/lib/workspaces/model";
import { clientKind, isScope, MCP_SCOPES, type McpScope } from "./oauth";
import { getMcpSettings } from "./settings";

export type ConsentEnv = { PUBLIC_APP_URL?: string; DB: Db; KV: KVNamespace; OAUTH_KV: KVNamespace; MCP_OAUTH?: OAuthHelpers };

export function oauthApi(env: ConsentEnv): OAuthHelpers {
  if (!env.MCP_OAUTH) throw new Error("MCP OAuth helpers are not available on this route");
  return env.MCP_OAUTH;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DEFAULT_ON: McpScope[] = ["uaegtm.read", "uaegtm.lists"];

function page(title: string, body: string, status = 200, headers?: Headers) {
  const h = headers ?? new Headers();
  h.set("Content-Type", "text/html; charset=utf-8");
  h.set("Cache-Control", "no-store");
  h.set("X-Frame-Options", "DENY");
  h.set("Content-Security-Policy", "frame-ancestors 'none'; form-action 'self' https: http://localhost:* http://127.0.0.1:*; default-src 'self'; style-src 'unsafe-inline'");
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · UAEGTM</title>
<style>
body{margin:0;background:#f6f8f7;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#171717}
main{max-width:560px;margin:40px auto;padding:0 16px}
.card{background:#fff;border:1px solid #e3e7e5;border-radius:12px;padding:28px}
h1{font-size:22px;margin:0 0 6px}p{margin:8px 0}.muted{color:#5b625f;font-size:14px}
.brand{font-weight:700;color:#0b6b3a;letter-spacing:-.01em;margin-bottom:18px;font-size:18px}
.box{border:1px solid #cfe6d8;background:#f1f8f4;border-radius:8px;padding:12px 14px;margin:14px 0}
.warn{border-color:#f2d49b;background:#fff8e8}
label{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid #eef1ef}label:first-of-type{border-top:0}
select{width:100%;height:40px;border:1px solid #c9d0cc;border-radius:6px;padding:0 10px;font:inherit;background:#fff}
.row{display:flex;gap:10px;justify-content:flex-end;margin-top:20px}
button{height:42px;padding:0 18px;border-radius:8px;font:600 15px system-ui,sans-serif;cursor:pointer;border:1px solid #c9d0cc;background:#fff}
button.primary{background:#0b6b3a;border-color:#0b6b3a;color:#fff}
input[type=checkbox]{width:18px;height:18px;margin-top:2px;accent-color:#0b6b3a}
fieldset{border:0;padding:0;margin:16px 0 0}legend{font-weight:600;margin-bottom:4px}
</style></head><body><main><div class="brand">uaegtm</div><div class="card">${body}</div></main></body></html>`,
    { status, headers: h },
  );
}

export const errorPage = (message: string, status = 400) => page("Can't connect", `<h1>Can't connect</h1><p>${esc(message)}</p><p class="muted">Close this window and start again from your AI assistant.</p>`, status);

export type Workspace = { id: string; name: string; role: string };

export async function consentWorkspaces(core: Db, userId: string): Promise<Workspace[]> {
  return (await listMemberships(core, userId)).filter((m) => m.workspace.status === "active").map((m) => ({ id: m.workspace.id, name: m.workspace.name, role: m.role }));
}

/** GET: render the page for a parsed, validated request. */
export async function renderConsent(api: OAuthHelpers, req: AuthRequest, user: { email: string }, workspaces: Workspace[]): Promise<Response> {
  const d: ConsentDescription = await api.describeConsent(req);
  if (!workspaces.length) return errorPage("You don't have an active UAEGTM workspace to connect.", 403);
  const consent = await api.beginConsent(req);
  const who = d.clientDomain ? `Published by <strong>${esc(d.clientDomain)}</strong>.` : "This app registered itself, so its name isn't verified.";
  const scopes = (Object.keys(MCP_SCOPES) as McpScope[])
    .map(
      (s) =>
        `<label><input type="checkbox" name="scope" value="${s}"${DEFAULT_ON.includes(s) ? " checked" : ""}${s === "uaegtm.read" ? " checked disabled" : ""}><span>${esc(MCP_SCOPES[s])}${s === "uaegtm.read" ? ' <span class="muted">(required)</span>' : ""}</span></label>`,
    )
    .join("");
  const body = `<h1>Connect ${esc(d.clientName)} to UAEGTM?</h1>
<p class="muted">${who} Access will be sent to <strong>${esc(d.redirectHost)}</strong>.</p>
${d.redirectIsLoopback ? '<div class="box warn"><strong>This sends access to an app on your computer.</strong> Continue only if you just started connecting from it.</div>' : ""}
<p>Signed in as <strong>${esc(user.email)}</strong>.</p>
<form method="post">
<input type="hidden" name="handle" value="${esc(consent.handle)}">
<input type="hidden" name="scope" value="uaegtm.read">
<fieldset><legend>Workspace</legend><select name="workspace" aria-label="Workspace">${workspaces.map((w) => `<option value="${esc(w.id)}">${esc(w.name)} (${esc(w.role)})</option>`).join("")}</select>
<p class="muted">The app can only use this workspace, with your role's permissions.</p></fieldset>
<fieldset><legend>Allow the app to</legend>${scopes}</fieldset>
<div class="box">Credits are only spent when you approve a specific reveal or export in the chat. You can disconnect any time in UAEGTM Settings → Integrations.</div>
<div class="row"><button type="submit" name="decision" value="deny">Cancel</button><button class="primary" type="submit" name="decision" value="approve">Allow and connect</button></div>
</form>`;
  return page(`Connect ${d.clientName}`, body, 200, consent.headers);
}

/** POST: approve (record the connection) or deny. Returns the redirect to the client. */
export async function decideConsent(api: OAuthHelpers, request: Request, core: Db, actor: Actor): Promise<Response> {
  const form = await request.formData();
  const handle = String(form.get("handle") ?? "");
  if (form.get("decision") !== "approve") {
    const denied = await api.denyConsent(request, handle);
    return new Response(null, { status: 302, headers: denied.headers });
  }
  const settings = await getMcpSettings(core);
  if (!settings.enabled) return errorPage("UAEGTM's MCP access is switched off right now.", 403);
  const workspaceId = String(form.get("workspace") ?? "");
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return errorPage("Choose one of your active workspaces.", 403);
  const scope = [...new Set(["uaegtm.read", ...form.getAll("scope").map(String).filter(isScope)])];
  const approved = await api.approveConsent(request, handle, { scope });
  const d = await api.describeConsent(approved.request);
  const connectionId = `mcpc_${crypto.randomUUID()}`;
  const { redirectTo } = await api.completeAuthorization({
    request: approved.request,
    userId: actor.userId,
    metadata: { connectionId, workspaceId },
    scope,
    props: { userId: actor.userId, workspaceId, connectionId },
    // The library would replace EVERY earlier grant of this app for this person, even one for another
    // workspace. Replace only the same app + person + workspace (below), so reconnecting doesn't pile up
    // connections and connecting a second workspace doesn't cut off the first.
    revokeExistingGrants: false,
  });
  // The grant id, for revocation: find the grant this authorization just stored.
  let grantId: string | null = null;
  let cursor: string | undefined;
  do {
    const g = await api.listUserGrants(actor.userId, { cursor, limit: 100 });
    grantId = g.items.find((x) => (x.metadata as { connectionId?: string } | null)?.connectionId === connectionId)?.id ?? null;
    cursor = g.cursor;
  } while (!grantId && cursor);
  if (!grantId) return errorPage("Something went wrong while connecting. Try again.", 500);
  const at = new Date().toISOString();
  const kind = clientKind(d.clientDomain, d.redirectHost);
  const { results: replaced } = await core
    .prepare("SELECT id, grant_id FROM mcp_connections WHERE user_id = ? AND client_id = ? AND workspace_id = ? AND status = 'active'")
    .bind(actor.userId, d.clientId.slice(0, 500), workspaceId)
    .all<{ id: string; grant_id: string }>();
  await core.batch([
    ...replaced.map((r) => core.prepare("UPDATE mcp_connections SET status = 'revoked', revoked_at = ?, revoked_by = 'system:reconnected' WHERE id = ? AND status = 'active'").bind(at, r.id)),
    core
      .prepare("INSERT INTO mcp_connections (id, grant_id, user_id, workspace_id, client_id, client_name, client_kind, client_domain, scopes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(connectionId, grantId, actor.userId, workspaceId, d.clientId.slice(0, 500), (d.clientName || "MCP client").slice(0, 120), kind, d.clientDomain ?? null, JSON.stringify(scope), at),
    eventStatement(core, workspaceId, actor.userId, "integration.mcp_connected", connectionId, { client: kind, scopes: scope }, at),
  ]);
  // The rows are already revoked (tool calls check them); now end the old tokens too.
  await Promise.allSettled(replaced.map((r) => api.revokeGrant(r.grant_id, actor.userId)));
  approved.headers.set("Location", redirectTo);
  return new Response(null, { status: 302, headers: approved.headers });
}

/** Errors from the library: redirect to the client only when it says that's safe, otherwise render. */
export function consentError(e: unknown): Response {
  const err = e as { name?: string; redirectTo?: string; description?: string } | null;
  if (err?.name === "AuthorizationError" && err.redirectTo) return Response.redirect(err.redirectTo, 302);
  if (err?.name === "AuthorizationError") return errorPage(err.description || "This request isn't valid.");
  if (err?.name === "CimdFetchError") return errorPage("This app could not be verified.");
  throw e;
}
