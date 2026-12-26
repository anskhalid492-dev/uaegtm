// Google sends the admin back here after consent (C-142). The code is exchanged on the server; the refresh token
// is stored encrypted; the admin lands on the Search page with the outcome.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { finishConnect, type GscEnv } from "@/lib/seo/gsc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const u = new URL(request.url);
  const back = (q: string) => Response.redirect(new URL(`/admin/seo/search?${q}`, request.url), 303);
  const code = u.searchParams.get("code"), state = u.searchParams.get("state");
  if (!code || !state) return back("gsc=cancelled");
  const { env } = await getCloudflareContext({ async: true });
  const r = await finishConnect(await getCoreDb(), env as unknown as GscEnv, (x, i) => fetch(x, i), u.origin, a.email, state, code);
  return back(r.ok ? "gsc=connected" : `gsc=error&message=${encodeURIComponent(r.error)}`);
}
