import { requireAdminApi } from "@/lib/admin/guard";
import { createPack, setPackPrice, updatePack } from "@/lib/billing/packs";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Credit pack catalog changes (C-86): create, change details, new price version. Admin only, same-origin
// (requireAdminApi), each with a reason and an audit entry. No provider credentials pass through here.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  const core = await getCoreDb();
  const admin = { email: auth.email, ip: clientIp(request) };
  const r =
    b.op === "create" ? await createPack(core, admin, b) : b.op === "update" ? await updatePack(core, admin, b.id, b) : b.op === "price" ? await setPackPrice(core, admin, b.id, b.amountMinor, b.reason) : ({ ok: false, status: 400, error: "Unknown change." } as const);
  return r.ok ? json(r) : json({ error: r.error }, r.status);
}
