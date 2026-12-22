import { getCloudflareContext } from "@opennextjs/cloudflare";
import { writeAudit, type AuditAction } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { authMode, passwordConfigFromEnv, type AdminAuthEnv } from "@/lib/admin/auth/config";
import { attemptLogin, type KVLike } from "@/lib/admin/auth/login";
import { sessionCookie } from "@/lib/admin/auth/session";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import { turnstileHostnames } from "@/lib/hosts";
import { verifyTurnstile } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

type Env = AdminAuthEnv & { KV: KVLike; DB: Db; TURNSTILE_SECRET_KEY?: string; PUBLIC_ADMIN_URL?: string };

const json = (body: unknown, status: number, extra?: HeadersInit) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });

const field = (form: FormData, name: string, max: number) => {
  const v = form.get(name);
  return typeof v === "string" ? v.slice(0, max) : "";
};

// Sign-in attempts go to the admin audit log. Failed attempts are recorded as
// "anonymous": never the typed email, password or code (a password typed into the
// email box would otherwise end up in the log). An audit failure never blocks sign-in.
async function audit(db: Db, action: AuditAction, ip: string, actor = "anonymous") {
  try {
    await writeAudit(db, { actor, action, ip });
  } catch (e) {
    console.error("audit write failed", action, e);
  }
}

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

  const human = await verifyTurnstile(field(form, "cf-turnstile-response", 4096), env.TURNSTILE_SECRET_KEY, ip, turnstileHostnames(env.PUBLIC_ADMIN_URL));
  if (!human.ok) {
    await audit(env.DB, "admin.login.bot_check_failed", ip);
    return json({ error: "Bot check failed. Reload the page and try again." }, 400);
  }

  const result = await attemptLogin(
    { email: field(form, "email", 320), password: field(form, "password", 1024), code: field(form, "code", 16), ip },
    { config, kv: env.KV, nowMs: Date.now() },
  );

  if (!result.ok) {
    await audit(env.DB, result.reason === "locked" ? "admin.login.locked" : "admin.login.failed", ip);
    return result.reason === "locked"
      ? json({ error: "Too many failed attempts. Wait 15 minutes, then try again." }, 429)
      : json({ error: "Email, password or authenticator code is wrong." }, 401);
  }

  await audit(env.DB, "admin.login.success", ip, config.email);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(result.token) });
}
