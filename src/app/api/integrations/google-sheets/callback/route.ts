// Google's redirect back after connecting or picking a spreadsheet (C-91). The state is single use and
// bound to the member who started it; tokens are exchanged and stored on the server only.
import { complete } from "@/lib/integrations/google/flow";
import { sheetsEnv, sheetsServiceDeps } from "@/lib/integrations/google/env";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return Response.redirect(new URL("/sign-in", request.url), 303);
  let to = "/app/settings/integrations?sheets=failed";
  try {
    to = await complete(await sheetsServiceDeps(c.core), (await sheetsEnv()).KV, c.actor, new URL(request.url));
  } catch (e) {
    // Never the code, tokens or Google's response.
    console.error("google sheets callback failed", { error: String((e as Error)?.message ?? e).slice(0, 80) });
  }
  return new Response(null, { status: 303, headers: { location: new URL(to, request.url).toString(), "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
