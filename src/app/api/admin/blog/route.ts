// Admin → Content → Blog: every content change (C-141). Access is checked here (requireAdminApi: admin session +
// same-origin); the service validates input, checks the article's version so a stale editor can't overwrite newer
// work, keeps revisions and writes the audit entry in the same batch.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import * as blog from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown> & { op?: unknown; id?: unknown };
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : -1);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const MOVES = ["review", "draft", "unpublished", "archived", "restore"] as const;

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 400_000)) as Body | undefined;
  if (!b || typeof b.op !== "string") return json({ error: "Couldn't read the request." }, 400);
  const core = await getCoreDb();
  const id = str(b.id);
  const out = (r: { ok: true } | { ok: false; status: number; error: string }) => (r.ok ? json(r) : json(r, r.status));
  const remove = async (key: string) => {
    const { env } = await getCloudflareContext({ async: true });
    await (env as unknown as { FILES: R2Bucket }).FILES.delete(key);
  };

  switch (b.op) {
    case "create":
      return out(await blog.createArticle(core, a.email, b.content));
    case "save":
      return out(await blog.saveContent(core, a.email, id, num(b.version), b.content, typeof b.note === "string" ? b.note : null));
    case "autosave":
      return out(await blog.saveContent(core, a.email, id, num(b.version), b.content));
    case "publish":
      return out(await blog.publish(core, a.email, id, num(b.version)));
    case "schedule":
      return out(await blog.schedule(core, a.email, id, num(b.version), str(b.at)));
    case "move": {
      const kind = str(b.kind);
      if (!(MOVES as readonly string[]).includes(kind)) return json({ error: "Unknown change." }, 400);
      return out(await blog.move(core, a.email, id, num(b.version), kind as (typeof MOVES)[number]));
    }
    case "discard":
      return out(await blog.discardDraft(core, a.email, id, num(b.version)));
    case "restore":
      return out(await blog.restoreRevision(core, a.email, id, num(b.version), str(b.revisionId)));
    case "duplicate":
      return out(await blog.duplicate(core, a.email, id));
    case "delete":
      return out(await blog.deleteArticle(core, a.email, id, str(b.confirm)));
    case "category.save":
      return out(await blog.saveCategory(core, a.email, id || null, obj(b.category)));
    case "category.reorder":
      return out(await blog.reorderCategories(core, a.email, Array.isArray(b.ids) ? b.ids.map(str) : []));
    case "category.delete":
      return out(await blog.deleteCategory(core, a.email, id));
    case "tag.save":
      return out(await blog.saveTag(core, a.email, id || null, obj(b.tag)));
    case "tag.delete":
      return out(await blog.deleteTag(core, a.email, id));
    case "author.save":
      return out(await blog.saveAuthor(core, a.email, id || null, obj(b.author)));
    case "author.delete":
      return out(await blog.deleteAuthor(core, a.email, id));
    case "media.update":
      return out(await blog.updateMedia(core, a.email, id, obj(b.media)));
    case "media.delete":
      return out(await blog.deleteMedia(core, remove, a.email, id));
    case "media.list":
      return json({ ok: true, ...(await blog.listMedia(core, { q: str(b.q).slice(0, 80) || undefined, page: Math.max(1, num(b.page)) })) });
    case "tag.quick": {
      // Adds a tag from the editor: reuses an existing tag with that name, otherwise creates it.
      const name = str(b.name).replace(/\s+/g, " ").trim().slice(0, 40);
      const found = (await blog.tags(core)).find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (found) return json({ ok: true, id: found.id, name: found.name });
      const r = await blog.saveTag(core, a.email, null, { name });
      return r.ok ? json({ ok: true, id: r.id, name }) : json(r, r.status);
    }
    case "media.usage":
      return json({ ok: true, ...(await blog.mediaUsage(core, id)) });
    case "redirect.delete":
      return out(await blog.removeRedirect(core, a.email, str(b.slug)));
    case "settings":
      await blog.saveSettings(core, a.email, { open: b.open === true, indexing: b.indexing === true });
      return json({ ok: true });
    default:
      return json({ error: "Unknown action." }, 400);
  }
}
