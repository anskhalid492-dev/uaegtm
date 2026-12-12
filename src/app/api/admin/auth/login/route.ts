import { getCloudflareContext } from "@opennextjs/cloudflare";
import { authMode, passwordConfigFromEnv, type AdminAuthEnv } from "@/lib/admin/auth/config";
import { attemptLogin, type KVLike } from "@/lib/admin/auth/login";
import { sessionCookie } from "@/lib/admin/auth/session";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import { verifyTurnstile } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

type Env = AdminAuthEnv & { KV: KVLike; TURNSTILE_SECRET_KEY?: string };

const json = (body: unknown, status: number, extra?: HeadersInit) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });

const field = (form: FormData, name: string, max: number) => {
  const v = form.get(name);
  return typeof v === "string" ? v.slice(0, max) : "";
};

// Security event log: result and IP only. Never the email, password or code.
const audit = (result: string, ip: string) =>
  console.log(JSON.stringify({ event: "admin.login", result, ip, at: new Date().toISOString() }));

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return json({ error: "Forbidden" }, 403);

  const { env: rawEnv } = await getCloudflareContext({ async: true });
  const env = rawEnv as unknown as Env;
  const config = authMode(env) === "password" ? passwordConfigFromEnv(env) : null;
  if (!config) return json({ error: "Admin sign-in isn't set up for this environment." }, 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";

  const human = await verifyTurnstile(field(form, "cf-turnstile-response", 4096), env.TURNSTILE_SECRET_KEY, ip);
  if (!human.ok) {
    audit("turnstile_failed", ip);
    return json({ error: "Bot check failed. Reload the page and try again." }, 400);
  }

  const result = await attemptLogin(
    { email: field(form, "email", 320), password: field(form, "password", 1024), code: field(form, "code", 16), ip },
    { config, kv: env.KV, nowMs: Date.now() },
  );

  if (!result.ok) {
    audit(result.reason, ip);
    return result.reason === "locked"
      ? json({ error: "Too many failed attempts. Wait 15 minutes, then try again." }, 429)
      : json({ error: "Email, password or authenticator code is wrong." }, 401);
  }

  audit("success", ip);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(result.token) });
}
