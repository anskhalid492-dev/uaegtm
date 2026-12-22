// Customer People / Companies search. Same checks as Local Business search: same origin + signed in +
// launch controls (requireCustomerApi), then workspace membership on the server (authorize) before
// the workspace's rate limit is touched. Only published records are in the index.
import { json, readJson } from "@/lib/http";
import { resolvePlaceIds } from "@/lib/reference/geography";
import { handleB2BSearch } from "@/lib/search/b2b-handler";
import { privacyGuard, protectionFor, searchEnv } from "@/lib/search/env";
import { authorize } from "@/lib/workspaces/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const body = (await readJson(request, 8_192)) as { workspaceId?: unknown } | undefined;
  if (!body || typeof body.workspaceId !== "string") return json({ error: "invalid_query", message: "Choose a workspace first." }, 400);
  // The workspace id from the browser is only a hint: membership is checked on the server.
  const auth = await authorize(c.core, c.actor, body.workspaceId, "workspace.view");
  if (!auth.ok) return json({ error: "forbidden", message: "You don't have access to this workspace." }, 403);
  const env = await searchEnv();
  let guard;
  try {
    guard = await privacyGuard(env);
  } catch {
    return json({ error: "unavailable", message: "Search is temporarily unavailable. Your filters are kept: try again in a moment." }, 503);
  }
  return handleB2BSearch(body, { db: env.B2B_DB, guard, protection: protectionFor(env, env.B2B_DB, "search_b2b_state"), userId: c.actor.userId, workspaceId: body.workspaceId, places: (names) => resolvePlaceIds(c.core, names) });
}
