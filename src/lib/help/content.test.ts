// Help Center starter content (content/help): the brief's exact titles, 300-500 words each, unique SEO, links that
// resolve, known live values, and seed migrations that still match the files they were generated from.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BATCHES, batchSql, loadArticles, loadCategories, plainText, words } from "./seed-content";
import { parse, placeholders, slugify } from "./markdown";

const TITLES = [
  "What Is UAEGTM?", "Creating Your UAEGTM Account", "Setting Up Your Workspace", "Understanding the UAEGTM Dashboard", "How to Start Your First Business Search", "Understanding UAEGTM's Main Features", "How to Navigate the Platform", "Your First Prospecting Workflow",
  "Understanding the UAE B2B Database", "What Is Included in a Company Record?", "What Is Included in a Business Contact Record?", "Understanding the Local Business Database", "What Information Is Available for Local Businesses?", "Understanding Business Categories", "Exploring the Seven Emirates", "Understanding Business Contact Channels", "What Does an Average Business Lead Include?", "Understanding Data Availability and Limitations",
  "How UAEGTM Search Works", "Searching Businesses by Category", "Searching Businesses by Location", "Using Business Information Filters", "Understanding Has and Doesn't Have Filters", "What Is Opportunity Finder?", "Finding Businesses With Missing Online Channels", "Understanding Opportunity Matching", "Saving Businesses From Search Results",
  "Introducing Habibi AI", "How to Use Habibi Research Assistant", "How to Research Your Ideal Customer Profile", "Finding Business Categories for Your Product", "Turning Habibi Research Into a Business Search", "Understanding Habibi's Research Recommendations", "Habibi AI: Limitations and Best Practices",
  "Understanding UAEGTM Pricing", "How the Free Trial Works", "What Are UAEGTM Credits?", "How Much Does an Email Reveal Cost?", "How Much Does a Phone Reveal Cost?", "Purchasing Credit Packages", "Understanding Credit Expiry", "How Pay-As-You-Go Billing Works", "Payment, Refunds and Billing Questions",
  "Understanding Workspaces", "Inviting Team Members", "Understanding Workspace Roles", "Managing Team Permissions", "Understanding Team Usage Reports", "Understanding Workspace Spending Limits", "Monitoring Individual Member Credit Usage", "Managing Workspace Settings",
  "Understanding UAEGTM Integrations", "Connecting Google Sheets", "Exporting Business Data to Google Sheets", "Understanding the UAEGTM MCP Integration", "What Is Model Context Protocol (MCP)?", "Connecting UAEGTM With ChatGPT", "Connecting UAEGTM With Claude", "Understanding MCP Tools and Permissions", "Managing and Troubleshooting Integrations",
  "Creating and Managing Business Lists", "Saving Businesses to a List", "Understanding Contact Reveals", "How CSV Exports Work", "Understanding Export Credit Costs", "Managing and Downloading Previous Exports",
  "How UAEGTM Handles Business Data", "Understanding Data Sources and Coverage", "Business Data Accuracy and Updates", "How Workspace Data Isolation Works", "Understanding Account and Data Security", "How to Request Data Removal", "Understanding Privacy and Data Rights", "Managing Connected Application Permissions",
  "Managing Your Account Profile", "Resetting Your Password and Account Access", "Troubleshooting Login Issues", "Troubleshooting Search Problems", "Troubleshooting Credit and Payment Issues", "Contacting UAEGTM Support",
];
const CATEGORY_OF = [8, 10, 9, 7, 9, 8, 9, 6, 8, 6]; // articles per category, in order
export const slugOf = (title: string) => slugify(title.replace(/['’]/g, ""));
const PLANNED = new Set(TITLES.map(slugOf));
// Live values articles may use (src/lib/help/service.ts valuesFrom).
const KNOWN = /^(price|credits|per1000|name):pack_[a-z0-9_]+$|^reveal:(email|phone)$|^trial:(credits|days)$|^(validity|contact|packs)$/;
// Pages outside the Help Center an article may link to.
const SITE_PATHS = new Set(["/pricing", "/integrations", "/integrations/mcp", "/opportunity-finder", "/use-cases", "/help", "/sign-up", "/sign-in"]);

const articles = loadArticles();
const categories = loadCategories();

describe("help center starter content", () => {
  it("has the ten categories in the brief's order", () => {
    expect(categories.map((c) => c.title)).toEqual(["Getting Started", "UAEGTM Databases", "Search & Opportunity Finder", "Habibi Research Assistant", "Pricing, Credits & Payments", "Workspace & Team Management", "Integrations & MCP", "Lists, Reveals & Exports", "Privacy, Data & Security", "Account & Troubleshooting"]);
    expect(CATEGORY_OF.reduce((a, b) => a + b)).toBe(80);
  });

  it("uses the brief's exact titles, numbers, categories and slugs", () => {
    let start = 0;
    const catOf = (n: number) => { let i = 0, sum = 0; while (n > sum + CATEGORY_OF[i]) sum += CATEGORY_OF[i++]; return categories[i].slug; };
    for (const a of articles) {
      expect(a.title, `article ${a.n}`).toBe(TITLES[a.n - 1]);
      expect(a.slug).toBe(slugOf(a.title));
      expect(a.category, a.slug).toBe(catOf(a.n));
      start++;
    }
    expect(new Set(articles.map((a) => a.n)).size).toBe(articles.length);
    expect(start).toBe(80); // every article in the brief
    // Every link target is a written article now, not just a planned one.
    const written = new Set(articles.map((a) => a.slug));
    for (const s of PLANNED) expect(written.has(s), s).toBe(true);
  });

  it("keeps every article between 300 and 500 words of real content", () => {
    for (const a of articles) {
      const w = words(a);
      expect(w, `${a.slug}: ${w} words`).toBeGreaterThanOrEqual(300);
      expect(w, `${a.slug}: ${w} words`).toBeLessThanOrEqual(500);
      expect(parse(a.body).filter((b) => b.t === "h2").length, `${a.slug} needs sections`).toBeGreaterThanOrEqual(2);
    }
  });

  it("has unique, sized SEO titles and meta descriptions", () => {
    for (const k of ["seo", "meta", "description"] as const) expect(new Set(articles.map((a) => a[k])).size, k).toBe(articles.length);
    for (const a of articles) {
      expect(a.seo.length, a.slug).toBeLessThanOrEqual(70);
      expect(a.seo.endsWith("| UAEGTM"), a.slug).toBe(true);
      expect(a.meta.length, a.slug).toBeGreaterThanOrEqual(110);
      expect(a.meta.length, a.slug).toBeLessThanOrEqual(160);
      expect(a.description.length, a.slug).toBeLessThanOrEqual(400);
    }
  });

  it("links only to planned articles and real pages, and uses only known live values", () => {
    for (const a of articles) {
      for (const r of a.related) expect(PLANNED.has(r), `${a.slug} related ${r}`).toBe(true);
      for (const m of a.body.matchAll(/\]\((\/[^)\s]*)\)/g)) {
        const href = m[1].split("#")[0];
        const art = href.match(/^\/help\/articles\/([a-z0-9-]+)$/);
        if (art) expect(PLANNED.has(art[1]), `${a.slug} → ${href}`).toBe(true);
        else if (href.startsWith("/help/categories/")) expect(categories.some((c) => href === `/help/categories/${c.slug}`), href).toBe(true);
        else expect(SITE_PATHS.has(href), `${a.slug} → ${href}`).toBe(true);
      }
      for (const p of placeholders(a.body)) expect(KNOWN.test(p.key), `${a.slug} {{${p.key}}}`).toBe(true);
      expect(plainText(a)).not.toMatch(/\(not set\)|\{\{|\}\}/);
    }
  });

  it("never claims what the product doesn't do", () => {
    const banned = [/ready-made/i, /doesn.t (send|contact|call|message)/i, /guarantee/i, /\bISO 27001\b/i, /\bSOC 2\b/i, /subscription plan/i, /auto-?renew/i];
    for (const a of articles) for (const b of banned) expect(plainText(a), `${a.slug} ${b}`).not.toMatch(b);
  });

  it("seed migrations match the content files they were generated from", () => {
    for (const b of BATCHES) {
      const file = join(__dirname, "../../../migrations/core", b.file);
      expect(existsSync(file), `${b.file}: run npx jiti scripts/help/seed-sql.ts`).toBe(true);
      expect(readFileSync(file, "utf8"), `${b.file} is stale: rerun npx jiti scripts/help/seed-sql.ts`).toBe(batchSql(b));
    }
  });
});
