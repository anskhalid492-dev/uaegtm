// OAuth consent for MCP clients (C-90). Signed-in UAEGTM customers only (normal sign-in and launch
// controls); someone not signed in is sent to sign in and brought back here. On staging this page
// stays behind Cloudflare Access; only the machine-to-machine OAuth/MCP paths are let through.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getCustomerSession } from "@/lib/auth/session";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import { consentError, consentWorkspaces, decideConsent, errorPage, oauthApi, renderConsent, type ConsentEnv } from "@/lib/mcp/consent";
import { getMcpSettings } from "@/lib/mcp/settings";
import { actorOf } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

async function env() {
  return (await getCloudflareContext({ async: true })).env as unknown as ConsentEnv;
}

export async function GET(request: Request) {
  const e = await env();
  const s = await getCustomerSession();
  if (s.controls.maintenance) return errorPage("UAEGTM is down for maintenance. Try again later.", 503);
  if (!(await getMcpSettings(e.DB)).enabled) return errorPage("UAEGTM's MCP access is switched off right now.", 403);
  const api = oauthApi(e);
  try {
    const req = await api.parseAuthRequest(request); // validates client, redirect URI, PKCE and resource first
    if (!s.session) {
      // Come back to this exact request after sign-in (the query is too long for a sign-in link).
      const id = crypto.randomUUID().replace(/-/g, "");
      await e.KV.put(`mcp:resume:${id}`, new URL(request.url).search, { expirationTtl: 900 });
      return Response.redirect(new URL(`/sign-in?next=${encodeURIComponent(`/oauth/continue/${id}`)}`, request.url).toString(), 302);
    }
    return await renderConsent(api, req, { email: s.session.user.email }, await consentWorkspaces(e.DB, s.session.user.id));
  } catch (err) {
    return consentError(err);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return errorPage("This form must be sent from UAEGTM.", 403);
  const e = await env();
  const s = await getCustomerSession();
  if (s.controls.maintenance) return errorPage("UAEGTM is down for maintenance. Try again later.", 503);
  if (!s.session) return errorPage("Your sign-in ended. Start connecting again from your AI assistant.", 401);
  try {
    return await decideConsent(oauthApi(e), request, e.DB, actorOf(s.session));
  } catch (err) {
    return consentError(err);
  }
}
