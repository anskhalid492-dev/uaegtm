// Server-only helpers that every admin page and admin API must call.
// Layout checks alone are not enough: pages and API routes can be requested
// directly, so each one verifies access itself.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { accessConfigFromEnv, accessTokenFrom, verifyAdminAccess, type AccessEnv, type AccessResult } from "./access";

export async function getAdminAccess(): Promise<AccessResult> {
  const { env } = await getCloudflareContext({ async: true });
  const h = await headers();
  return verifyAdminAccess(accessTokenFrom(h), accessConfigFromEnv(env as unknown as AccessEnv));
}

/** For route handlers: returns the admin, or a ready-made 403/503 response. */
export async function requireAdminApi(
  request: Request,
): Promise<{ ok: true; email: string } | { ok: false; response: Response }> {
  const { env } = await getCloudflareContext({ async: true });
  const res = await verifyAdminAccess(accessTokenFrom(request.headers), accessConfigFromEnv(env as unknown as AccessEnv));
  if (res.ok) return { ok: true, email: res.admin.email };
  const status = res.reason === "not_configured" ? 503 : 403;
  return {
    ok: false,
    response: Response.json(
      { error: res.reason === "not_configured" ? "Admin access is not configured" : "Forbidden" },
      { status, headers: { "Cache-Control": "no-store" } },
    ),
  };
}
