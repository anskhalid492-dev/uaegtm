// Server-only helpers that every admin page and admin API must call.
// Layout checks alone are not enough: pages and API routes can be requested
// directly, so each one verifies access itself.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import type { AccessResult } from "./access";
import { authMode, type AdminAuthEnv } from "./auth/config";
import { isSameOrigin, resolveAdmin } from "./auth/verify";

async function adminEnv(): Promise<AdminAuthEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as AdminAuthEnv;
}

export async function getAdminAccess(): Promise<AccessResult> {
  return resolveAdmin(await adminEnv(), new Headers(await headers()));
}

export async function getAdminAuthMode() {
  return authMode(await adminEnv());
}

const deny = (status: number, error: string) =>
  ({ ok: false, response: Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } }) }) as const;

/** For route handlers: returns the admin, or a ready-made 403/503 response. */
export async function requireAdminApi(
  request: Request,
): Promise<{ ok: true; email: string } | { ok: false; response: Response }> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && !isSameOrigin(request.headers)) return deny(403, "Forbidden");

  const res = await resolveAdmin(await adminEnv(), request.headers);
  if (res.ok) return { ok: true, email: res.admin.email };
  if (res.reason === "not_configured" || res.reason === "setup_required") return deny(503, "Admin access is not configured");
  return deny(403, "Forbidden");
}
