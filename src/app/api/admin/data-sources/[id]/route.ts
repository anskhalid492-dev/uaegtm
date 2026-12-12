import { requireAdminApi } from "@/lib/admin/guard";
import { validateSourceInput } from "@/lib/data-sources/model";
import { updateSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Update a data source. Body: the full form plus `version` (the version the form was loaded from).
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/data-sources/[id]">) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;

  const body = await readJson(request);
  const version = body && typeof body === "object" ? (body as { version?: unknown }).version : undefined;
  if (typeof version !== "number" || !Number.isInteger(version)) return json({ errors: { form: "Reload the page and try again." } }, 400);

  const v = validateSourceInput(body);
  if (!v.ok) return json({ errors: v.errors }, 400);

  const res = await updateSource(await getCoreDb(), id, v.value, version, { email: auth.email, ip: clientIp(request) });
  return res.ok ? json({ source: res.source }) : json({ errors: res.errors }, res.status);
}
