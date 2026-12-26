// Admin → Marketing → Press & Media Kit: every change except uploads (C-144). Access is checked here
// (requireAdminApi: admin session + same-origin); the service validates, version-checks and audits.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json, readJson } from "@/lib/http";
import type { JobMessage } from "@/lib/jobs/types";
import { KINDS, type Kind } from "@/lib/press/files";
import * as press from "@/lib/press/service";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : -1);
const TABLES = { fact: "press_facts", product: "press_products", case: "press_cases" } as const;

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 100_000)) as Record<string, unknown> | undefined;
  if (!b || typeof b.op !== "string") return json({ error: "Couldn't read the request." }, 400);
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { FILES: R2Bucket; JOBS?: Queue<JobMessage> };
  const out = (r: { ok: true } | { ok: false; status: number; error: string }) => (r.ok ? json(r) : json(r, r.status));
  const id = str(b.id);
  const status = str(b.to) as press.Status;
  const table = TABLES[str(b.table) as keyof typeof TABLES];

  switch (b.op) {
    case "item.update":
      return out(await press.updateItem(core, a.email, id, num(b.version), b.meta));
    case "item.flags":
      return out(await press.setFlags(core, a.email, id, num(b.version), { downloadable: typeof b.downloadable === "boolean" ? b.downloadable : undefined, inPackage: typeof b.inPackage === "boolean" ? b.inPackage : undefined }));
    case "item.move":
      if (!press.STATUSES.includes(status)) return json({ error: "Unknown status." }, 400);
      return out(await press.moveItem(core, a.email, id, num(b.version), status));
    case "item.reorder":
      if (!KINDS.includes(str(b.kind) as Kind)) return json({ error: "Unknown kind." }, 400);
      return out(await press.reorder(core, a.email, str(b.kind) as Kind, Array.isArray(b.ids) ? b.ids.map(str) : []));
    case "item.delete":
      return out(await press.deleteItem(core, (k) => e.FILES.delete(k), a.email, id, str(b.confirm)));
    case "video.link":
      return out(await press.addExternalVideo(core, a.email, str(b.url), b.meta));
    case "text.save":
      return out(await press.saveText(core, a.email, str(b.key) as press.TextKey, num(b.version), b.body));
    case "text.move": {
      const to = str(b.to);
      if (!["pending", "approved", "draft", "publish", "discard"].includes(to)) return json({ error: "Unknown step." }, 400);
      return out(await press.moveText(core, a.email, str(b.key) as press.TextKey, num(b.version), to as "pending"));
    }
    case "row.save":
      if (!table) return json({ error: "Unknown section." }, 400);
      return out(await press.saveRow(core, a.email, table, id || null, num(b.version), b.row));
    case "row.move":
      if (!table || !press.STATUSES.includes(status)) return json({ error: "Unknown change." }, 400);
      return out(await press.moveRow(core, a.email, table, id, num(b.version), status));
    case "row.delete":
      if (!table) return json({ error: "Unknown section." }, 400);
      return out(await press.deleteRow(core, a.email, table, id));
    case "row.reorder":
      if (!table) return json({ error: "Unknown section." }, 400);
      return out(await press.reorderRows(core, a.email, table, Array.isArray(b.ids) ? b.ids.map(str) : []));
    case "package.start":
      if (!e.JOBS) return json({ error: "The job queue isn't available here." }, 503);
      return out(await press.startPackage(core, async (pid) => void (await e.JOBS!.send({ type: "press.package", packageId: pid })), a.email));
    case "package.publish":
      return out(await press.publishPackage(core, a.email, id));
    case "package.status": {
      const p = (await press.packages(core)).find((x) => x.id === id);
      return p ? json({ ok: true, status: p.status, error: p.error }) : json({ error: "That package doesn't exist." }, 404);
    }
    default:
      return json({ error: "Unknown request." }, 400);
  }
}
