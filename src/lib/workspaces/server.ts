// Server-only: the signed-in customer and their active workspace for a page or API request.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authConfig } from "@/lib/auth/config";
import { deliverSystem, INVITATION_DAYS } from "@/lib/auth/mail";
import { getContactEmail } from "@/lib/settings/contact";
import { getAuthEnv } from "@/lib/auth/server";
import { getCustomerSession } from "@/lib/auth/session";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import type { Db } from "@/lib/db/types";
import { json } from "@/lib/http";
import type { InvitationRow } from "./invitations";
import type { Actor } from "./model";
import { ensureProfile, resolveContext } from "./service";

type Session = NonNullable<Awaited<ReturnType<typeof getCustomerSession>>["session"]>;

export const actorOf = (s: Session): Actor => ({ userId: s.user.id, email: s.user.email, emailVerified: Boolean(s.user.emailVerified) });

export async function coreDb() {
  const { env } = await getAuthEnv();
  return env.DB as unknown as Db;
}

/** For pages under /app: signed in, then the active workspace. Redirects when there's none. */
export async function requireWorkspacePage() {
  const s = await getCustomerSession();
  if (s.controls.maintenance || !s.session) redirect("/sign-in");
  const core = await coreDb();
  const actor = actorOf(s.session);
  const resolved = await resolveContext(core, actor);
  if (resolved.kind === "none") redirect("/onboarding");
  return { ...s, session: s.session, core, actor, resolved };
}

/** For pages outside /app that need a signed-in customer (onboarding, invitations). */
export async function requireSignedInPage(next: string) {
  const s = await getCustomerSession();
  if (s.controls.maintenance || !s.session) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const core = await coreDb();
  await ensureProfile(core, s.session.user.id);
  return { ...s, session: s.session, core, actor: actorOf(s.session) };
}

/** For /api/app/* routes: same-origin, signed in, launch controls already applied by the session reader. */
export async function requireCustomerApi(request: Request) {
  if (request.method !== "GET" && !isSameOrigin(request.headers)) return { ok: false as const, response: json({ error: "Forbidden" }, 403) };
  const s = await getCustomerSession();
  if (s.controls.maintenance) return { ok: false as const, response: json({ error: "UAEGTM is down for maintenance." }, 503) };
  if (!s.session) return { ok: false as const, response: json({ error: "Sign in again to continue." }, 401) };
  return { ok: true as const, ...s, session: s.session, core: await coreDb(), actor: actorOf(s.session) };
}

/** Sends a workspace or beta invitation email under the usual per-environment rules. */
export async function sendInvitationEmail(inv: Pick<InvitationRow, "email" | "role">, token: string, workspaceName: string | null, inviterName: string | null) {
  const { env } = await getAuthEnv();
  const h = await headers();
  const host = h.get("host");
  const cfg = authConfig(env, host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : undefined);
  const base = cfg.ok ? cfg.baseURL : (env as { PUBLIC_APP_URL?: string }).PUBLIC_APP_URL ?? "https://uaegtm.com";
  const url = `${base.replace(/\/$/, "")}/invite/${token}`;
  const replyTo = await getContactEmail(env.DB as unknown as Db);
  const core = env.DB as unknown as Db;
  const o = { url, e2e: cfg.ok && cfg.e2e, kind: "invite" as const, replyTo };
  if (workspaceName)
    await deliverSystem(core, env, env.KV, inv.email, "workspace.invitation", { inviter_name: inviterName?.trim() || "A colleague", workspace_name: workspaceName, member_role: inv.role === "admin" ? "Admin" : "Member", invitation_url: url, expires_days: INVITATION_DAYS }, o);
  else await deliverSystem(core, env, env.KV, inv.email, "auth.beta_invitation", { invitation_url: url, expires_days: INVITATION_DAYS }, o);
}

/**
 * For pages inside /app that show workspace data. Layouts and pages render in parallel in Next.js,
 * so each such page checks for an active workspace itself instead of relying on the layout.
 */
export async function requireActiveWorkspacePage() {
  const p = await requireWorkspacePage();
  if (p.resolved.kind !== "ok") redirect("/app");
  return { ...p, context: p.resolved.context };
}
