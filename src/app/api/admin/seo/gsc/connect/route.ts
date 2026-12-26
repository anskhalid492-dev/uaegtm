// Starts the Search Console connection (C-142): sends the admin to Google's consent page (read-only scope).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { connectUrl, type GscEnv } from "@/lib/seo/gsc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const { env } = await getCloudflareContext({ async: true });
  const url = await connectUrl(env as unknown as GscEnv, new URL(request.url).origin, a.email);
  if (!url) return Response.redirect(new URL("/admin/seo/search?gsc=not_configured", request.url), 303);
  return Response.redirect(url, 303);
}
