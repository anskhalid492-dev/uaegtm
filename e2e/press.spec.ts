// Press & Media Kit (C-144): the public /press page and Admin → Marketing → Press & Media Kit.
import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { adminSignIn, ORIGIN, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const shot = async (page: Page, name: string, fullPage = false) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/press-${name}.png`, fullPage });
};
const png = readFileSync(path.join(__dirname, "..", "public/press/screenshots/team-permissions.png"));

test("public press page: sections, copy, downloads, SEO, accessibility, every size", async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ORIGIN });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/press");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everything you need to know about UAEGTM.");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page).toHaveTitle("UAEGTM Press Kit: Logos, Screenshots and Facts | UAEGTM");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/press$/);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((x) => x.includes('"@type":"Organization"') && x.includes('"contactType":"press"'))).toBe(true);
  // Only sections with published content are linked; nothing empty (no videos or results are published).
  const bar = page.getByRole("navigation", { name: "Press kit sections" });
  const labels = await bar.getByRole("link").allTextContents();
  expect(labels).toEqual(["About UAEGTM", "Brand assets", "Brand guidelines", "Product screenshots", "Company facts", "Product information", "Usage", "Media contact"]);
  for (const id of ["about", "brand-assets", "brand-guidelines", "screenshots", "facts", "product", "usage", "contact"]) await expect(page.locator(`section#${id}`)).toHaveCount(1);
  await expect(page.locator("section#videos, section#results")).toHaveCount(0);
  // No package is published yet, so there's no download button.
  await expect(page.getByRole("link", { name: "Download press kit" })).toHaveCount(0);
  await bar.getByRole("link", { name: "Company facts" }).click();
  await expect(page).toHaveURL(/#facts$/);
  // Copy a description.
  await page.getByRole("button", { name: "Copy one-line description" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^UAEGTM is a sales and market intelligence platform/);
  // Live facts: availability from launch controls, the contact address from settings.
  await expect(page.locator("#facts dt", { hasText: "Availability" })).toBeVisible();
  await expect(page.locator("#facts").getByRole("link", { name: "hello@uaegtm.com" }).first()).toBeVisible();
  // Individual downloads are the official files, as attachments.
  const svg = await page.request.get(await page.getByRole("link", { name: "Download Primary logo as SVG" }).getAttribute("href") ?? "");
  expect(svg.status()).toBe(200);
  expect(svg.headers()["content-disposition"]).toContain('filename="lockup.svg"');
  expect(svg.headers()["content-security-policy"]).toContain("sandbox");
  expect((await svg.body()).toString()).toContain("<svg");
  const shotLink = page.getByRole("link", { name: /^Download People search screenshot, PNG, 2880 × 1800 pixels$/ });
  const pngRes = await page.request.get((await shotLink.getAttribute("href"))!);
  expect(pngRes.headers()["content-type"]).toBe("image/png");
  // Screenshots load and have alt text.
  for (const img of await page.locator("#screenshots img").all()) {
    expect((await img.getAttribute("alt"))!.length).toBeGreaterThan(10);
  }
  await expect(page.locator("footer").getByRole("link", { name: "Press & media kit" })).toHaveAttribute("href", "/press");
  await axeClean(page);
  await shot(page, "public-desktop", true);
  for (const size of [{ width: 390, height: 844 }, { width: 820, height: 1180 }]) {
    await page.setViewportSize(size);
    await page.goto("/press");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await axeClean(page);
  }
  await shot(page, "public-mobile");
  // Unknown files are 404, and the sitemap lists the page.
  expect((await page.request.get("/press/files/does-not-exist")).status()).toBe(404);
  expect((await page.request.get("/press/download")).status()).toBe(404);
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("/press</loc>");
});

test("admin press kit: upload, workflow, nothing unapproved is public, facts, video rules, ZIP package", async ({ page }) => {
  test.setTimeout(240_000);
  await adminSignIn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/press");
  await expect(page.getByRole("heading", { level: 1, name: "Press & Media Kit" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Press & Media Kit", exact: true }).first()).toBeVisible();
  await expect(page.locator("dt", { hasText: /^Published$/ }).locator("xpath=following-sibling::dd[1]")).toHaveText("30");
  await axeClean(page);
  await shot(page, "admin-overview");

  // Customers and signed-out visitors can't reach the admin API.
  const anon = await page.context().browser()!.newContext();
  expect((await (await anon.newPage()).request.post(`${ORIGIN}/api/admin/press`, { data: { op: "package.start" }, headers: { origin: ORIGIN } })).status()).toBeGreaterThanOrEqual(400);
  await anon.close();

  // Upload a screenshot: a draft that isn't public.
  await page.goto("/admin/press/screenshots");
  const add = page.locator("form", { has: page.getByRole("heading", { name: "Add a screenshot" }) });
  await add.getByLabel("File").setInputFiles({ name: "lists.png", mimeType: "image/png", buffer: png });
  await add.getByLabel("Name").fill("E2E team screen");
  await add.getByRole("button", { name: "Upload as draft" }).click();
  await expect(page.getByText("Added as a draft.")).toBeVisible();
  const row = page.locator("li", { has: page.getByRole("heading", { name: "E2E team screen" }) });
  await expect(row.getByText("Draft", { exact: true })).toBeVisible();
  const id = (await row.getByRole("link", { name: /Preview E2E team screen/ }).getAttribute("href"))!.match(/files\/([^?]+)/)![1];
  expect((await page.request.get(`/press/files/${id}`)).status()).toBe(404);
  // Publishing needs alt text and a category.
  await row.getByRole("button", { name: "Submit for approval" }).click();
  await expect(page.getByText("Add alt text before publishing.")).toBeVisible();
  await row.getByRole("button", { name: "Edit E2E team screen" }).click();
  const dlg = page.getByRole("dialog", { name: "Edit E2E team screen" });
  await dlg.getByLabel("Category").selectOption("Workspace & Teams");
  await dlg.getByLabel("Alt text").fill("Workspace members and roles, synthetic data");
  await dlg.getByRole("button", { name: "Save changes" }).click();
  await expect(row.getByText("Alt text: Workspace members and roles, synthetic data")).toBeVisible();
  for (const step of ["Submit for approval", "Approve", "Publish"]) {
    await row.getByRole("button", { name: step, exact: true }).click();
    await expect(row.getByRole("button", { name: step, exact: true })).toHaveCount(0);
  }
  await expect(row.getByText("Published", { exact: true })).toBeVisible();
  expect((await page.request.get(`/press/files/${id}`)).status()).toBe(200);
  await page.goto("/press#screenshots");
  await expect(page.getByRole("heading", { name: "E2E team screen" })).toBeVisible();
  // Editing a published screenshot takes it off the public page.
  await page.goto("/admin/press/screenshots");
  await row.getByRole("button", { name: "Edit E2E team screen" }).click();
  await expect(dlg.getByText("Saving takes this file off the public page")).toBeVisible();
  await dlg.getByLabel("Caption").fill("Edited caption");
  await dlg.getByRole("button", { name: "Save changes" }).click();
  await expect(row.getByText("Draft", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Submit for approval" })).toBeVisible();
  expect((await page.request.get(`/press/files/${id}`)).status()).toBe(404);
  await axeClean(page);
  await shot(page, "admin-screenshots");

  // An SVG with script is refused; videos need a description before approval.
  const bad = await page.request.post("/api/admin/press/upload", { headers: { origin: ORIGIN }, multipart: { kind: "logo", meta: "{\"title\":\"Bad\"}", file: { name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') } } });
  expect(bad.status()).toBe(400);
  await page.goto("/admin/press/videos");
  const vform = page.locator("form", { has: page.getByRole("heading", { name: "Add a video" }) });
  await vform.getByLabel("Source").selectOption("link");
  await vform.getByLabel("Video address").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await vform.getByLabel("Name").fill("E2E video");
  await vform.getByRole("button", { name: "Add video link" }).click();
  const vrow = page.locator("li", { has: page.getByRole("heading", { name: "E2E video" }) });
  await vrow.getByRole("button", { name: "Submit for approval" }).click();
  await expect(page.getByText("Add a description before publishing.")).toBeVisible();

  // Editing a published fact hides it until it's published again; descriptions keep the live version.
  await page.goto("/admin/press/company");
  const fact = page.locator("li", { has: page.getByRole("heading", { name: "Product category" }) });
  await fact.getByRole("button", { name: "Edit Product category" }).click();
  const fd = page.getByRole("dialog", { name: "Edit Product category" });
  await fd.getByLabel("Value").fill("Sales intelligence platform for the UAE");
  await fd.getByRole("button", { name: "Save changes" }).click();
  await expect(fact.getByText("Draft", { exact: true })).toBeVisible();
  const text = page.locator("section", { has: page.getByRole("heading", { name: "Short description" }) });
  await text.getByLabel("Text").fill("An unreviewed short description for the end-to-end test only.");
  await text.getByRole("button", { name: "Save draft" }).click();
  await expect(text.getByText("Draft: Draft")).toBeVisible();
  await page.goto("/press");
  await expect(page.locator("#facts").getByText("Sales intelligence platform for the UAE")).toHaveCount(0);
  await expect(page.getByText("An unreviewed short description")).toHaveCount(0);
  await expect(page.locator("#about").getByText(/^UAEGTM helps sales teams/)).toBeVisible();

  // Build and publish the ZIP; the public page then offers it.
  await page.goto("/admin/press/packages");
  await page.getByRole("button", { name: "Build new package" }).click();
  await expect(page.getByText("Ready to publish")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Version 1 is now the public download.")).toBeVisible();
  await axeClean(page);
  await shot(page, "admin-packages");
  await page.goto("/press");
  const dl = page.getByRole("link", { name: "Download press kit" }).first();
  await expect(dl).toBeVisible();
  const zipRes = await page.request.get("/press/download");
  expect(zipRes.status()).toBe(200);
  expect(zipRes.headers()["content-disposition"]).toContain("UAEGTM-Press-Kit-v1.zip");
  const zip = unzipSync(new Uint8Array(await zipRes.body()));
  const names = Object.keys(zip);
  expect(names).toContain("UAEGTM-Press-Kit/README.txt");
  expect(names).toContain("UAEGTM-Press-Kit/Logos/UAEGTM-primary-logo.svg");
  expect(names.some((n) => n.includes("e2e-team-screen"))).toBe(false); // in draft again
  expect(strFromU8(zip["UAEGTM-Press-Kit/Company-Descriptions/short-description.txt"])).not.toContain("unreviewed");
  expect(strFromU8(zip["UAEGTM-Press-Kit/Company-Facts/company-facts.txt"])).not.toContain("Sales intelligence platform for the UAE");

  // Every change is in the audit log.
  await page.goto("/admin/audit-logs");
  await expect(page.locator("table").getByText("Press kit package published").first()).toBeVisible();
});
