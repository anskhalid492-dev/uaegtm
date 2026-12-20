// Opens Google's file picker so the member can choose one existing spreadsheet (C-91). A same-origin form POST (never a link another site could
// trigger), signed in, then membership, permission, policy, restriction and the global switch.
import { json } from "@/lib/http";
import { begin, safeBack } from "@/lib/integrations/google/flow";
import { sheetsEnv, sheetsServiceDeps } from "@/lib/integrations/google/env";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const form = await request.formData().catch(() => null);
  const r = await begin(await sheetsServiceDeps(c.core), (await sheetsEnv()).KV, c.actor, "pick", form?.get("workspaceId"), form?.get("back"));
  if (!r.ok) return Response.redirect(new URL(`${safeBack(form?.get("back"))}${String(form?.get("back") ?? "").includes("?") ? "&" : "?"}sheets=unavailable`, request.url), 303);
  return new Response(null, { status: 303, headers: { location: r.url, "cache-control": "no-store" } });
}

export const GET = () => json({ error: "Use Choose spreadsheet in the export dialog." }, 405);
