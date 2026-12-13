// Server-only: the signed-in customer for this request, after launch controls (C-39).
// Never grants admin access.
import { headers } from "next/headers";
import type { Db } from "@/lib/db/types";
import { emailAllowed, getLaunchControls, type LaunchControls } from "@/lib/launch/controls";
import { hasAnyAccess } from "@/lib/workspaces/access";
import { getAuth, getAuthEnv } from "./server";

export async function getLaunchState(): Promise<LaunchControls> {
  const { env } = await getAuthEnv();
  return getLaunchControls(env.DB as unknown as Db, env);
}

export async function getCustomerSession() {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const controls = await getLaunchState();
  const auth = await getAuth(host ? `${proto}://${host}` : undefined);
  if (!auth) return { configured: false as const, controls, session: null };
  const raw = await auth.api.getSession({ headers: h }).catch(() => null);
  if (!raw) return { configured: true as const, controls, session: null, auth };
  // An existing session stops working as soon as sign-in closes or beta access is removed.
  const { env } = await getAuthEnv();
  const ok = emailAllowed(controls, { exists: true, hasAccess: await hasAnyAccess(env.DB as unknown as Db, raw.user.email) });
  return { configured: true as const, controls, session: ok ? raw : null, auth };
}
