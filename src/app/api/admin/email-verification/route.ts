// Admin → Email verification API (C-80). Every request: requireAdminApi (admin session; same origin
// for changes). GET returns settings WITHOUT the key or its ciphertext (only whether one is set) and
// usage. PUT applies one change; POST tests the connection with an address the admin types (the
// provider's documented test address, ideally). Changes and tests are audited without the key.
import { aiEnv } from "@/lib/ai/env";
import { masterKeys } from "@/lib/ai/settings";
import { requireAdminApi } from "@/lib/admin/guard";
import { e2eLocal } from "@/lib/auth/config";
import { nowIso } from "@/lib/db/types";
import { clientIp, json, readJson } from "@/lib/http";
import { callProvider } from "@/lib/verification/adapter";
import { mockVerifyFetch } from "@/lib/verification/mock";
import { evStats } from "@/lib/verification/service";
import { changeEv, decryptEvKey, evReady, evView, getEvSettings, providerConfig, recordEvTest, type EvChange } from "@/lib/verification/settings";
import { EV_LABELS } from "@/lib/verification/types";

export const dynamic = "force-dynamic";

async function view() {
  const env = await aiEnv();
  const k = await masterKeys(env);
  return { settings: evView(await getEvSettings(env.DB), k.ok ? { ok: true } : { ok: false, reason: k.reason }), stats: await evStats(env.DB) };
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  return json(await view());
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, 8_192);
  if (typeof body !== "object" || body === null) return json({ error: "Invalid request." }, 400);
  const env = await aiEnv();
  const r = await changeEv(env.DB, env, { email: auth.email, ip: clientIp(request) }, body as EvChange);
  return r.ok ? json({ ok: true, ...(await view()) }) : json({ error: r.error }, 400);
}

const MESSAGES = {
  timeout: "The provider didn't answer in time.",
  rate_limited: "The provider is rate limiting requests (HTTP 429).",
  auth_error: "The provider refused the API key (HTTP 401/403).",
  provider_error: "The provider returned an error.",
  bad_response: "The response didn't have the status where the mapping says it is.",
  not_configured: "Not configured.",
};

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const body = (await readJson(request, 1_024)) as { email?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(email)) return json({ error: "Enter an email address to test with, ideally the provider's documented test address." }, 400);
  const env = await aiEnv();
  const s = await getEvSettings(env.DB);
  if (!evReady(s)) return json({ error: "Save the provider settings, a value mapping and an API key first." }, 400);
  const apiKey = await decryptEvKey(env, s);
  if (!apiKey) return json({ error: "The stored key can't be read: check the AI_CONFIG_KEY secret, or enter the key again." }, 400);
  const fetcher = e2eLocal(env, env.PUBLIC_APP_URL ?? "") ? mockVerifyFetch : undefined;
  const started = Date.now();
  const a = await callProvider(providerConfig(s), apiKey, email, fetcher);
  // A test is logged for monitoring without the address; it never fills the reveal cache.
  await env.DB.prepare("INSERT INTO email_verification_events (id, at, workspace_id, fingerprint, outcome, cache_hit, latency_ms, http_status, provider, cost_units) VALUES (?, ?, NULL, NULL, ?, 0, ?, ?, ?, ?)")
    .bind(`ev_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`, nowIso(), a.ok ? a.status : a.error, Date.now() - started, a.httpStatus, s.providerName, a.ok ? a.cost : null)
    .run();
  const message = a.ok ? `Connected. The provider answered "${EV_LABELS[a.status]}"${a.category ? ` (${a.category})` : ""} in ${Date.now() - started} ms.` : MESSAGES[a.error];
  await recordEvTest(env.DB, { email: auth.email, ip: clientIp(request) }, { at: nowIso(), ok: a.ok, message });
  return json({ ok: a.ok, message, ...(await view()) });
}
