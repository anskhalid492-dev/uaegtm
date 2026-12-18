// Admin → AI integrations API (C-70). Every request: requireAdminApi (admin session; same origin for
// changes). GET returns settings WITHOUT keys or ciphertext (only whether a key is set). PUT applies one
// change; POST tests a provider's connection. Every change and test is audit-logged without the key.
import { aiEnv, aiFetcher } from "@/lib/ai/env";
import { testConnection } from "@/lib/ai/providers";
import { AI_PROVIDERS, changeAi, decryptKey, getAiSettings, masterKeys, recordTest, viewOf, type AiProvider, type Change } from "@/lib/ai/settings";
import { requireAdminApi } from "@/lib/admin/guard";
import { nowIso } from "@/lib/db/types";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

async function view() {
  const env = await aiEnv();
  const k = await masterKeys(env);
  return viewOf(await getAiSettings(env.DB), k.ok ? { ok: true } : { ok: false, reason: k.reason });
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  return json(await view());
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, 4_096);
  if (typeof body !== "object" || body === null) return json({ error: "Invalid request." }, 400);
  const env = await aiEnv();
  const r = await changeAi(env.DB, env, { email: auth.email, ip: clientIp(request) }, body as Change);
  return r.ok ? json({ ok: true, settings: await view() }) : json({ error: r.error }, 400);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request, 1_024)) as { provider?: unknown } | undefined;
  const provider = body?.provider;
  if (!AI_PROVIDERS.includes(provider as AiProvider)) return json({ error: "Choose a provider." }, 400);
  const p = provider as AiProvider;
  const env = await aiEnv();
  const s = await getAiSettings(env.DB);
  const apiKey = await decryptKey(env, s, p);
  if (!apiKey) return json({ error: s.providers[p].key ? "The stored key can't be read: check the AI_CONFIG_KEY secret, or enter the key again." : "Add an API key first." }, 400);
  const t = await testConnection(p, { apiKey, model: s.providers[p].model, fetcher: aiFetcher(env) });
  await recordTest(env.DB, { email: auth.email, ip: clientIp(request) }, p, { at: nowIso(), ok: t.ok, message: t.message });
  // Model names help the admin pick one; they're public information, not secrets.
  return json({ ok: t.ok, message: t.message, models: t.models.slice(0, 200), settings: await view() });
}
