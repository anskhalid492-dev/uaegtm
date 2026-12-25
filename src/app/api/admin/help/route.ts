// Admin → Help Center: every content change. Access is checked here (requireAdminApi: admin session +
// same-origin); the service validates input, keeps revisions and writes the audit entry in the same batch.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { loadPricing } from "@/lib/billing/public-pricing";
import { getCoreDb } from "@/lib/db/core";
import * as help from "@/lib/help/service";
import { json, readJson } from "@/lib/http";
import { getContactEmail } from "@/lib/settings/contact";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown> & { op?: unknown; id?: unknown };
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 200_000)) as Body | undefined;
  if (!b || typeof b.op !== "string") return json({ error: "Couldn't read the request." }, 400);
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const values = async () => help.valuesFrom(await loadPricing(core, (env as unknown as { APP_ENV?: string }).APP_ENV), await getContactEmail(core));
  const id = str(b.id);
  const out = (r: { ok: true } | { ok: false; status: number; error: string }, extra: object = {}) => (r.ok ? json({ ...r, ...extra }) : json({ error: r.error }, r.status));

  switch (b.op) {
    case "save": {
      const article = (b.article ?? {}) as Record<string, unknown>;
      const r = await help.saveArticle(core, a.email, id || null, article, await values(), str(b.note).slice(0, 200) || null);
      return out(r);
    }
    case "status": {
      const status = str(b.status);
      if (!(help.STATUSES as readonly string[]).includes(status) || status === "draft") return json({ error: "Choose publish, schedule, unpublish or archive." }, 400);
      return out(await help.setStatus(core, a.email, id, status as help.Status, str(b.scheduledAt) || null));
    }
    case "draft":
      return out(await help.setStatus(core, a.email, id, "draft"));
    case "delete":
      return out(await help.deleteArticle(core, a.email, id, str(b.confirm)));
    case "duplicate":
      return out(await help.duplicateArticle(core, a.email, id, await values()));
    case "restore":
      return out(await help.restoreRevision(core, a.email, id, str(b.revisionId), await values()));
    case "reorder":
      return out(await help.reorder(core, a.email, b.kind === "categories" ? "categories" : "articles", Array.isArray(b.ids) ? b.ids.map(str) : []));
    case "feature":
      return out(await help.setFeatured(core, a.email, id, b.featured === true));
    case "category.save":
      return out(await help.saveCategory(core, a.email, id || null, (b.category ?? {}) as Record<string, unknown>));
    case "category.archive":
      return out(await help.archiveCategory(core, a.email, id, b.archived === true));
    case "category.delete":
      return out(await help.deleteCategory(core, a.email, id));
    case "category.move":
      return out(await help.moveArticles(core, a.email, id, str(b.to)));
    case "settings": {
      const s = help.cleanSettings((b.settings ?? {}) as Record<string, unknown>);
      if (typeof s === "string") return json({ error: s }, 400);
      await help.saveSettings(core, a.email, s);
      return json({ ok: true });
    }
    case "reindex":
      return json({ ok: true, count: await help.reindex(core, await values()) });
  }
  return json({ error: "Unknown action." }, 400);
}
