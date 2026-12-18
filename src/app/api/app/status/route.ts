// Workspace status of up to 100 records (C-71): lists the member can see that hold each record, and
// which contact fields this workspace has unlocked. States only, never values. Same checks as the
// search APIs: same origin + signed in + launch controls, then workspace membership on the server.
// Fails closed when the privacy check can't run (records whose availability is unknown get no status).
import { existsIn } from "@/lib/lists/exists";
import { json, readJson } from "@/lib/http";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { recordStatus } from "@/lib/searches/status";
import type { Db } from "@/lib/db/types";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const body = (await readJson(request, 16_384)) as { workspaceId?: unknown; refs?: unknown } | undefined;
  if (!body || typeof body.workspaceId !== "string") return json({ error: "Choose a workspace first." }, 400);
  const env = await searchEnv();
  let guard;
  try {
    guard = await privacyGuard(env);
  } catch {
    return json({ error: "Record status is temporarily unavailable." }, 503);
  }
  const identity = (env as unknown as { IDENTITY_DB?: Db }).IDENTITY_DB;
  const r = await recordStatus({ core: c.core, identity, exists: existsIn({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard }) }, c.actor, body.workspaceId, body.refs);
  return r.ok ? json({ status: r.status }, 200) : json({ error: r.error }, r.status);
}
