// Customer search (Local Business): results, counts and profiles are separate calls, so results
// never wait for counts. Checks: same origin + signed in + launch controls (requireCustomerApi),
// then workspace membership (authorize) before the workspace's rate limit is touched. Every search
// is bounded and protected (src/lib/search/handler.ts); errors are friendly, never internal.
import { json, readJson } from "@/lib/http";
import { handleSearch } from "@/lib/search/handler";
import { categoryWordsFor, privacyGuard, protectionFor, searchEnv } from "@/lib/search/env";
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
  const r = await handleSearch(body, { db: env.LOCAL_DB, guard, categoryWords: categoryWordsFor(env.DB), protection: protectionFor(env, env.LOCAL_DB), userId: c.actor.userId, workspaceId: body.workspaceId });
  return r.response;
}
