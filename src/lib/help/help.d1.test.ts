// Help Center on the real D1 engine with every core migration, seed content included: public visibility,
// search, votes (one per visitor per day), revisions, scheduling, category guards and the audit trail.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import * as help from "./service";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-help-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const ADMIN = "ops@uaegtm.example";
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("help center", () => {
  it("shows only live articles, searches them, counts votes once and keeps every revision", async () => {
    mkdirSync(migrations);
    for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql"))) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-help", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "help", database_id: "00000000-0000-4000-8000-000000000039", migrations_dir: migrations }] }));
    execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
    const p = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
    const db = (p.env as { DB: unknown }).DB as Db;
    try {
      const s = help.DEFAULT_SETTINGS;
      // Seed: ten categories, the starter articles published.
      const stats = await help.adminStats(db);
      expect(stats.categories).toBe(10);
      expect(stats.published).toBe(stats.total);
      const cats = await help.publicCategories(db, s);
      expect(cats[0]).toMatchObject({ slug: "getting-started", articles: 8 });

      // Search ranks titles first and never returns drafts.
      const r = await help.search(db, "credits reveal");
      expect(r.hits.length).toBeGreaterThan(0);
      const top = await help.search(db, "Opportunity Finder");
      expect(top.hits.length).toBeGreaterThan(0);

      // A new draft is invisible until published; publishing is audited.
      const cat = cats[0];
      const created = await help.saveArticle(db, ADMIN, null, { title: "Draft about zebra crossings", categoryId: `hc_${cat.slug}`, description: "A test.", body: "## One\n\nZebra text.\n\n## Two\n\nMore." }, {});
      expect(created.ok).toBe(true);
      const id = created.ok ? created.id : "";
      expect((await help.search(db, "zebra")).hits).toHaveLength(0);
      expect(await help.publicArticle(db, "draft-about-zebra-crossings")).toBeNull();
      expect(await help.setStatus(db, ADMIN, id, "published")).toEqual({ ok: true });
      expect((await help.search(db, "zebra")).hits.map((h) => h.slug)).toEqual(["draft-about-zebra-crossings"]);

      // Edits keep revisions (append-only) and can be restored.
      await help.saveArticle(db, ADMIN, id, { title: "Zebra crossings v2", slug: "draft-about-zebra-crossings", categoryId: `hc_${cat.slug}`, description: "A test.", body: "Changed." }, {}, "second");
      const revs = await help.revisions(db, id);
      expect(revs.map((x) => x.note)).toEqual(["second", "Created"]);
      await expect(db.prepare("UPDATE help_revisions SET body = 'x' WHERE id = ?").bind(revs[0].id).run()).rejects.toThrow(/append_only/);
      await help.restoreRevision(db, ADMIN, id, revs[1].id, {});
      expect((await help.adminArticle(db, id))?.title).toBe("Draft about zebra crossings");

      // One vote per visitor per article per day.
      const now = new Date("2026-12-25T10:00:00Z");
      expect(await help.vote(db, "draft-about-zebra-crossings", true, "v1", now)).toEqual({ ok: true, counted: true });
      expect(await help.vote(db, "draft-about-zebra-crossings", false, "v1", now)).toEqual({ ok: true, counted: false });
      expect(await help.vote(db, "draft-about-zebra-crossings", false, "v2", now)).toEqual({ ok: true, counted: true });
      expect(await help.adminArticle(db, id)).toMatchObject({ helpful: 1, unhelpful: 1 });

      // Unpublished → gone from public reads, votes and the sitemap.
      await help.setStatus(db, ADMIN, id, "unpublished");
      expect(await help.publicArticle(db, "draft-about-zebra-crossings")).toBeNull();
      expect((await help.vote(db, "draft-about-zebra-crossings", true, "v3", now)).ok).toBe(false);
      expect((await help.publicPaths(db)).articles.some((a) => a.slug === "draft-about-zebra-crossings")).toBe(false);

      // Scheduling: future only; visible once due; the cron makes it published.
      expect((await help.setStatus(db, ADMIN, id, "scheduled", "2020-01-01T00:00:00Z")).ok).toBe(false);
      const soon = new Date(Date.now() + 60_000).toISOString();
      expect(await help.setStatus(db, ADMIN, id, "scheduled", soon)).toEqual({ ok: true });
      expect(await help.publicArticle(db, "draft-about-zebra-crossings")).toBeNull();
      const later = new Date(Date.now() + 120_000).toISOString();
      expect(await help.publicArticle(db, "draft-about-zebra-crossings", later)).not.toBeNull();
      expect(await help.publishDue(db, later)).toBe(1);
      expect((await help.adminArticle(db, id))?.status).toBe("published");

      // A category with articles can't be deleted; archived categories hide their articles.
      expect(await help.deleteCategory(db, ADMIN, `hc_${cat.slug}`)).toMatchObject({ ok: false, status: 409 });
      await help.archiveCategory(db, ADMIN, `hc_${cat.slug}`, true);
      expect(await help.publicArticle(db, "what-is-uaegtm")).toBeNull();
      await help.archiveCategory(db, ADMIN, `hc_${cat.slug}`, false);

      // Delete needs the slug; everything is audited.
      expect((await help.deleteArticle(db, ADMIN, id, "nope")).ok).toBe(false);
      expect(await help.deleteArticle(db, ADMIN, id, "draft-about-zebra-crossings")).toEqual({ ok: true });
      const audit = await db.prepare("SELECT action FROM admin_audit_log WHERE action LIKE 'help.%' ORDER BY rowid").all<{ action: string }>();
      expect(audit.results.map((a) => a.action)).toEqual(expect.arrayContaining(["help.article_created", "help.article_published", "help.article_updated", "help.article_unpublished", "help.article_scheduled", "help.category_changed", "help.article_deleted", "help.revision_restored"]));
    } finally {
      await p.dispose();
    }
  });
});
