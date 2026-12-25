// Help Center starter content (founder brief, 2026-12-25): content/help/*.md → typed articles, and the SQL
// that seeds them. Used by scripts/help/seed-sql.ts (npx jiti) (writes the seed migrations) and content.test.ts (checks
// titles, word counts, links, values and that each migration still matches its files).
// After a seed migration ships, its articles are edited in Admin → Help Center, not here.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fill, normalise, parse, slugify, textOf, wordCount } from "./markdown";

export type SeedCategory = { slug: string; title: string; icon: string; description: string };
export type SeedArticle = {
  n: number; title: string; slug: string; category: string; description: string; tags: string[]; related: string[];
  seo: string; meta: string; featured: boolean; start: boolean; body: string;
};

export const CONTENT = join(process.cwd(), "content/help");
const SEED_AT = "2026-12-25T00:00:00.000Z";

export function loadCategories(dir = CONTENT): SeedCategory[] {
  return JSON.parse(readFileSync(join(dir, "categories.json"), "utf8")) as SeedCategory[];
}

export function loadArticles(dir = CONTENT): SeedArticle[] {
  const out: SeedArticle[] = [];
  for (const f of readdirSync(dir).filter((x) => /^\d\d-.*\.md$/.test(x)).sort()) {
    const parts = readFileSync(join(dir, f), "utf8").split(/^\+\+\+\s*$/m);
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const meta: Record<string, string> = {};
      for (const line of parts[i].split("\n")) {
        const m = line.match(/^(\w+):\s*(.*)$/);
        if (m) meta[m[1]] = m[2].trim();
      }
      const list = (v?: string) => (v ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);
      out.push({
        n: Number(meta.n), title: meta.title, slug: meta.slug || slugify(meta.title), category: meta.category, description: meta.description,
        tags: list(meta.tags), related: list(meta.related), seo: meta.seo, meta: meta.meta, featured: meta.featured === "true", start: meta.start === "true",
        body: parts[i + 1].trim() + "\n",
      });
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

/** The text readers see, with every live value replaced by its fallback words or a sample. */
export const SAMPLE_VALUES: Record<string, string> = {
  "price:pack_starter": "AED 99", "price:pack_growth": "AED 249", "price:pack_business": "AED 499",
  "credits:pack_starter": "2,000", "credits:pack_growth": "5,000", "credits:pack_business": "20,000",
  "per1000:pack_starter": "AED 49.50", "per1000:pack_growth": "AED 49.80", "per1000:pack_business": "AED 24.95",
  "name:pack_starter": "Starter", "name:pack_growth": "Growth", "name:pack_business": "Business",
  "reveal:email": "1 credit", "reveal:phone": "2 credits", "trial:credits": "25", "trial:days": "7",
  validity: "expire 12 months after purchase", contact: "hello@uaegtm.com",
  packs: "| Package | Credits | Price | Per 1,000 credits |\n|---|---|---|---|\n| Starter | 2,000 | AED 99 | AED 49.50 |",
};
export const plainText = (a: SeedArticle) => textOf(parse(fill(a.body, SAMPLE_VALUES)));
export const words = (a: SeedArticle) => wordCount(plainText(a));

const q = (s: string | null) => (s === null ? "NULL" : `'${s.replace(/'/g, "''")}'`);
export const categoryId = (slug: string) => `hc_${slug}`;
export const articleId = (slug: string) => `ha_${slug}`.slice(0, 64);

/** SQL for the categories (first seed only) and the given articles, published, with a first revision each. */
export function seedSql(cats: SeedCategory[], arts: SeedArticle[], header: string, insertCategories: boolean): string {
  const lines = [header, ""];
  if (insertCategories) {
    lines.push("INSERT INTO help_categories (id, slug, title, description, icon, position, visible, created_at, updated_at) VALUES");
    lines.push(cats.map((c, i) => `  (${q(categoryId(c.slug))}, ${q(c.slug)}, ${q(c.title)}, ${q(c.description)}, ${q(c.icon)}, ${i + 1}, 1, '${SEED_AT}', '${SEED_AT}')`).join(",\n") + ";", "");
  }
  const title = (slug: string) => cats.find((c) => c.slug === slug)?.title ?? slug;
  for (const a of arts) {
    const text = plainText(a);
    const search = normalise([a.title, a.description, a.tags.join(" "), title(a.category), text].join(" "));
    lines.push(
      "INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES",
      `  (${q(articleId(a.slug))}, ${q(a.slug)}, ${q(categoryId(a.category))}, ${q(a.title)}, ${q(a.description)}, ${q(a.body)}, 'UAEGTM team', 'published', ${a.featured ? 1 : 0}, ${a.start ? 1 : 0}, ${a.n}, ${q(JSON.stringify(a.tags))}, ${q(JSON.stringify(a.related))}, ${q(a.seo)}, ${q(a.meta)}, ${q(search)}, ${wordCount(text)}, '${SEED_AT}', '${SEED_AT}', '${SEED_AT}');`,
      "INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES",
      `  (${q(`hr_${a.slug}`.slice(0, 64))}, ${q(articleId(a.slug))}, ${q(a.title)}, ${q(a.description)}, ${q(a.body)}, ${q(JSON.stringify({ slug: a.slug, categoryId: categoryId(a.category), tags: a.tags, related: a.related, seoTitle: a.seo, metaDescription: a.meta }))}, 'system', 'Starter content', '${SEED_AT}');`,
      "",
    );
  }
  return lines.join("\n");
}

/** Seed migrations: one per batch of the brief (articles 1–20, 21–40, 41–60, 61–80). */
export const BATCHES = [
  { file: "0040_help_seed_1.sql", from: 1, to: 20, categories: true },
  { file: "0041_help_seed_2.sql", from: 21, to: 40, categories: false },
  { file: "0042_help_seed_3.sql", from: 41, to: 60, categories: false },
  { file: "0043_help_seed_4.sql", from: 61, to: 80, categories: false },
] as const;

export function batchSql(b: (typeof BATCHES)[number]): string {
  const arts = loadArticles().filter((a) => a.n >= b.from && a.n <= b.to);
  const header = `-- Help Center starter articles ${b.from}-${b.to} (founder brief, 2026-12-25). GENERATED from content/help by\n-- scripts/help/seed-sql.ts; content.test.ts checks it still matches. Later edits happen in Admin → Help Center.\n-- Rollback: DELETE FROM help_revisions/help_articles WHERE id LIKE 'hr_%'/'ha_%' for these slugs${b.categories ? ", then help_categories WHERE id LIKE 'hc_%'" : ""}.`;
  return seedSql(loadCategories(), arts, header, b.categories);
}
