import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, WCAG } from "./helpers";

// SEO command centre (C-142): metadata overrides applied to the live page (and only ever stricter robots),
// site-wide redirects with loop refusal, robots.txt rules, the sitemap following overrides, a real audit on the
// background queue, and every admin section accessible.
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const api = (page: Page, body: Record<string, unknown>) => page.request.post("/api/admin/seo", { data: body, headers: { origin: new URL(page.url()).origin } });

test.describe.configure({ mode: "serial" });

test("overrides, redirects, robots and sitemap act on the live website", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  expect((await api(page, { op: "meta.save", path: "/pricing", fields: { title: "x" } })).status()).toBe(403);
  await adminSignIn(page);
  await page.goto("/admin/seo/pages/edit?path=%2Fuse-cases");
  await page.getByLabel("SEO title").fill("Zebra use cases for UAE teams | UAEGTM");
  await page.getByLabel(/Keep out of search results/).check();
  await page.getByRole("button", { name: "Save SEO settings" }).click();
  await expect(page.getByText(/SEO settings saved/).first()).toBeVisible();
  await axe(page);
  // The Worker keeps rules for up to 15 seconds per instance.
  await expect.poll(async () => (await page.request.get("/use-cases")).text(), { timeout: 30_000 }).toContain("<title>Zebra use cases for UAE teams | UAEGTM</title>");
  const html = await (await page.request.get("/use-cases")).text();
  expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("https://uaegtm.com/use-cases<");
  // Robots can't be loosened: the legal pages stay noindex whatever the override says.
  await api(page, { op: "meta.save", path: "/terms", fields: { noindex: false, title: "Terms | UAEGTM" } });
  await expect.poll(async () => (await page.request.get("/terms")).text(), { timeout: 30_000 }).toContain("<title>Terms | UAEGTM</title>");
  expect(await (await page.request.get("/terms")).text()).toMatch(/<meta name="robots" content="[^"]*noindex/);

  // Redirects: only to this site, no loops.
  expect((await api(page, { op: "redirect.save", redirect: { source: "/zebra-old", destination: "https://evil.example/", code: 301 } })).status()).toBe(400);
  expect((await api(page, { op: "redirect.save", redirect: { source: "/zebra-old", destination: "/pricing", code: 301 } })).status()).toBe(200);
  expect((await api(page, { op: "redirect.save", redirect: { source: "/pricing", destination: "/zebra-old", code: 301 } })).status()).toBe(400);
  await expect.poll(async () => (await page.request.get("/zebra-old", { maxRedirects: 0 })).status(), { timeout: 30_000 }).toBe(301);
  expect((await page.request.get("/zebra-old?a=1", { maxRedirects: 0 })).headers().location).toBe("/pricing?a=1");
  // App and admin addresses can't be redirected.
  expect((await api(page, { op: "redirect.save", redirect: { source: "/admin", destination: "/", code: 301 } })).status()).toBe(400);

  // robots.txt: extra rules added, the whole site never blocked without confirmation.
  expect((await api(page, { op: "settings.save", rules: "/zebra-private", blockAll: false })).status()).toBe(200);
  expect(await (await page.request.get("/robots.txt")).text()).toContain("Disallow: /zebra-private");
  expect((await api(page, { op: "settings.save", rules: "", blockAll: true })).status()).toBe(400);
  expect(await (await page.request.get("/robots.txt")).text()).not.toMatch(/Disallow: \/\s*$/m);

  // Clean up so other tests see the site as it was.
  await api(page, { op: "meta.save", path: "/use-cases", fields: {}, notes: "" });
  await api(page, { op: "meta.save", path: "/terms", fields: {}, notes: "" });
  await api(page, { op: "settings.save", rules: "", blockAll: false });
  const list = await page.request.get("/api/admin/seo/report?type=redirects");
  expect(list.headers()["content-type"]).toContain("text/csv");
  expect(await list.text()).toContain("/zebra-old");
});

test("an audit renders the real pages on the queue and reports issues", async ({ page }) => {
  test.setTimeout(300_000);
  await adminSignIn(page);
  await page.goto("/admin/seo");
  await axe(page);
  await page.getByRole("button", { name: "Run audit now" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Audit running/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Latest audit finished/)).toBeVisible({ timeout: 280_000 });
  await page.goto("/admin/seo/pages");
  await expect(page.getByRole("cell", { name: /\/uae-b2b-database/ }).first()).toBeVisible();
  await expect(page.getByText("Index", { exact: true }).first()).toBeVisible();
  await page.goto("/admin/seo/issues?status=all");
  await axe(page);
  for (const sub of ["pages", "keywords", "links", "content", "schema", "sitemap", "redirects", "reports", "search"]) {
    await page.goto(`/admin/seo/${sub}`);
    await expect(page.getByRole("navigation", { name: "SEO sections" })).toBeVisible();
    await axe(page);
  }
  await page.goto("/admin/seo/schema");
  await expect(page.getByText("BreadcrumbList").first()).toBeVisible();
  await page.goto("/admin/seo/search");
  await expect(page.getByText(/Google Analytics 4/)).toBeVisible();
  const issuesCsv = await (await page.request.get("/api/admin/seo/report?type=pages")).text();
  expect(issuesCsv).toContain("Measured by audit");
});
