// Habibi (C-70): natural language → filters for the existing searches. Same checks as the search
// APIs: same origin + signed in + launch controls (requireCustomerApi), then workspace membership on
// the server (authorize). Returns a filter state only, never records: the browser runs it through
// /api/app/b2b-search or /api/app/search with all of their checks. Nothing is stored; messages are
// never logged.
import { getPreferences } from "@/lib/account/preferences";
import { todayIn } from "@/lib/leads/service";
import { aiEnv, aiFetcher, loadVocabulary } from "@/lib/ai/env";
import { interpret, parseRequest } from "@/lib/habibi/service";
import { json, readJson } from "@/lib/http";
import { categoryWordsFor, privacyGuard, searchEnv } from "@/lib/search/env";
import { authorize } from "@/lib/workspaces/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const req = parseRequest(await readJson(request, 8_192));
  if (!req) return json({ error: "invalid", message: "Type a message of up to 500 characters." }, 400);
  // The workspace id from the browser is only a hint: membership is checked on the server.
  const auth = await authorize(c.core, c.actor, req.workspaceId, "workspace.view");
  if (!auth.ok) return json({ error: "forbidden", message: "You don't have access to this workspace." }, 403);
  const env = await aiEnv();
  // The server-side tools run as this customer, in this workspace, with its role (C-79). The privacy
  // guard fails closed: no guard, no tool answers.
  const today = todayIn((await getPreferences(c.core, c.actor.userId)).time.timezone);
  const tools = async () => {
    const s = await searchEnv();
    return { core: c.core, b2b: s.B2B_DB, local: s.LOCAL_DB, guard: await privacyGuard(s), categoryWords: categoryWordsFor(c.core), actor: c.actor, role: auth.context.role, workspaceId: req.workspaceId, vocab: await loadVocabulary(env), today };
  };
  const out = await interpret(req, { core: c.core, env, kv: env.KV, vocabulary: () => loadVocabulary(env), userId: c.actor.userId, fetcher: aiFetcher(env), tools, today });
  if (!out.ok) {
    // Ids and codes only: never the message, the key or the provider's answer.
    if (out.status >= 500) console.warn("habibi unavailable", { code: out.error, workspace: req.workspaceId });
    return json({ error: out.error, message: out.message }, out.status);
  }
  const r = out.result;
  const a = out.answer;
  return json(a ? { action: a.action, apply: a.apply, product: a.product, reply: a.reply, params: a.params, ignored: a.ignored, cards: a.cards } : { action: r.action, apply: r.action === "search", product: r.product, reply: r.reply, params: r.params, ignored: r.ignored, cards: [] });
}
