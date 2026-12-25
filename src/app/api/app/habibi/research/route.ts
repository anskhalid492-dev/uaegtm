// Habibi Research Assistant (2026-12-24): what you sell → suggested UAE business audiences. The same checks
// as Habibi: same origin + signed in + launch controls, then workspace membership on the server. Same
// provider, key and daily limits (research.ts reuses aiReady/countMessage). Returns suggestions and validated
// search conditions only, never records, counts or contact values. Nothing is stored here (saving is an
// explicit action); messages are never logged.
import { aiEnv, aiFetcher, loadVocabulary } from "@/lib/ai/env";
import { parseResearchRequest, runResearch } from "@/lib/habibi/research";
import { json, readJson } from "@/lib/http";
import { authorize } from "@/lib/workspaces/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const req = parseResearchRequest(await readJson(request, 12_288));
  if (!req) return json({ error: "invalid", message: "Describe what you sell in up to 600 characters." }, 400);
  const auth = await authorize(c.core, c.actor, req.workspaceId, "workspace.view");
  if (!auth.ok) return json({ error: "forbidden", message: "You don't have access to this workspace." }, 403);
  const env = await aiEnv();
  const out = await runResearch(req, { core: c.core, env, kv: env.KV, userId: c.actor.userId, vocabulary: () => loadVocabulary(env), fetcher: aiFetcher(env) });
  if (!out.ok) {
    if (out.status >= 500) console.warn("habibi research unavailable", { code: out.error, workspace: req.workspaceId });
    return json({ error: out.error, message: out.message }, out.status);
  }
  return json(out.answer);
}
