// Customer authentication endpoints (Better Auth, C-38). Admin auth lives under /api/admin.
// Launch controls (C-39) are checked here first, then again inside Better Auth (options.ts gate).
import { getAuth, getAuthEnv } from "@/lib/auth/server";
import type { Db } from "@/lib/db/types";
import { emailAllowed, gateAuthPath, getLaunchControls, normalizeEmail } from "@/lib/launch/controls";
import { hasAnyAccess } from "@/lib/workspaces/access";

export const dynamic = "force-dynamic";

const MESSAGES = {
  maintenance: "UAEGTM is down for maintenance. Please try again shortly.",
  closed: "Customer sign-in isn't open yet.",
  method_off: "This sign-in method isn't available right now.",
} as const;

async function handle(request: Request) {
  const url = new URL(request.url);
  const auth = await getAuth(url.origin);
  if (!auth) return Response.json({ message: "Customer sign-in isn't set up in this environment." }, { status: 503 });

  const { env } = await getAuthEnv();
  const core = env.DB as unknown as Db;
  const controls = await getLaunchControls(core, env);
  const path = url.pathname.replace(/^\/api\/auth/, "") || "/";
  const gate = gateAuthPath(controls, path);
  if (!gate.ok) {
    // Links from email and Google's redirect arrive as page loads: send them back to the sign-in page.
    if (request.method === "GET" && (path === "/magic-link/verify" || path.startsWith("/callback/"))) {
      return Response.redirect(`${url.origin}/sign-in?error=${gate.reason}`, 303);
    }
    return Response.json({ message: MESSAGES[gate.reason], code: gate.reason }, { status: gate.status });
  }

  // Don't email addresses that can't get in, but answer exactly as if we had (no account discovery).
  if (request.method === "POST" && path === "/sign-in/magic-link") {
    const body = (await request.clone().json().catch(() => null)) as { email?: unknown } | null;
    const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
    if (email) {
      const exists = Boolean(await core.prepare(`SELECT 1 AS x FROM "user" WHERE email = ?`).bind(email).first());
      if (!emailAllowed(controls, { exists, hasAccess: await hasAnyAccess(core, email) })) return Response.json({ status: true });
    }
  }
  return auth.handler(request);
}

export { handle as GET, handle as POST };
