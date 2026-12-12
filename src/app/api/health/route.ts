import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";

type Check = { ok: boolean; detail?: string };

// Reports which Cloudflare bindings are connected. Never returns secret values.
export async function GET() {
  const { env } = await getCloudflareContext({ async: true });
  const checks: Record<string, Check> = {};

  try {
    const row = await env.DB.prepare(
      "SELECT count(*) AS tables FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite_%'",
    ).first<{ tables: number }>();
    checks.d1 = { ok: true, detail: `${row?.tables ?? 0} tables` };
  } catch (e) {
    checks.d1 = { ok: false, detail: e instanceof Error ? e.message : "error" };
  }

  try {
    await env.KV.put("health:last_check", new Date().toISOString(), {
      expirationTtl: 3600,
    });
    const v = await env.KV.get("health:last_check");
    checks.kv = { ok: v !== null, detail: v ? "read/write ok" : "read failed" };
  } catch (e) {
    checks.kv = { ok: false, detail: e instanceof Error ? e.message : "error" };
  }

  try {
    await env.FILES.put("health/last_check.txt", new Date().toISOString());
    const obj = await env.FILES.get("health/last_check.txt");
    checks.r2 = { ok: obj !== null, detail: obj ? "read/write ok" : "read failed" };
  } catch (e) {
    checks.r2 = { ok: false, detail: e instanceof Error ? e.message : "error" };
  }

  try {
    await env.JOBS.send({ type: "health.ping", sentAt: new Date().toISOString() });
    const lastJob = await env.KV.get("health:last_job");
    checks.queues = {
      ok: true,
      detail: lastJob ? `sent; last processed ${lastJob}` : "sent; none processed yet",
    };
  } catch (e) {
    checks.queues = { ok: false, detail: e instanceof Error ? e.message : "error" };
  }

  // Only reports whether the secret exists — never its value.
  const turnstileSecret = (env as { TURNSTILE_SECRET_KEY?: string }).TURNSTILE_SECRET_KEY;
  checks.turnstile = {
    ok: Boolean(env.TURNSTILE_SITE_KEY && turnstileSecret),
    detail: turnstileSecret ? "site key + secret set" : "secret TURNSTILE_SECRET_KEY not set",
  };

  const resendKey = (env as { RESEND_API_KEY?: string }).RESEND_API_KEY;
  checks.resend = {
    ok: Boolean(resendKey),
    detail: resendKey ? "api key set" : "secret RESEND_API_KEY not set",
  };

  const ok = Object.values(checks).every((c) => c.ok);
  return Response.json({ ok, checks });
}
