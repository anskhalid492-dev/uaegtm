import { INDUSTRY_CONTENT } from "../src/lib/marketing/industries";
import { copyFor } from "../src/lib/marketing/inventory";
import { LOCATION_CONTENT } from "../src/lib/marketing/locations";
import { PROFESSIONAL_CONTENT } from "../src/lib/marketing/professionals";
import { LEGAL_PAGES } from "../src/lib/legal/pages";
import { LIVE_PATHS as SITEMAP_PATHS } from "../src/lib/marketing/site-map";

// Pages a link may point to: everything in the sitemap, plus the legal pages (kept out of it until legal review, C-138).
const LIVE_PATHS = [...SITEMAP_PATHS, ...LEGAL_PAGES.map((p) => p.path)];
import { USE_CASES } from "../src/lib/marketing/use-cases";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WCAG } from "./helpers";

// Industry and professional landing pages (C-105 phases 2-3): every page checked like the product pages.
const pages = [...INDUSTRY_CONTENT, ...PROFESSIONAL_CONTENT, ...LOCATION_CONTENT, ...USE_CASES].map((c) => ({ key: c.key, name: c.name }));
const seen = new Map<string, number>();

async function linksAreReal(page: Page) {
  const hrefs = [...new Set(await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? "")))];
  for (const h of hrefs) {
    if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
    else if (h.startsWith("/#")) expect(["how", "teams", "help", "pricing", "emirates"], h).toContain(h.slice(2));
    // A product page section (the walkthrough links to them, C-118): a live page and a section it has.
    else if (/^\/[a-z0-9-]+#(search|sample)$/.test(h)) expect(LIVE_PATHS, h).toContain(h.split("#")[0]);
    // The sample CSV download (C-121): built in the page, never fetched from anywhere.
    else if (h.startsWith("data:text/csv;charset=utf-8,")) expect(decodeURIComponent(h), "sample CSV").toContain("FICTIONAL DEMONSTRATION DATA");
    else if (LIVE_PATHS.includes(h)) {
      if (!seen.has(h)) seen.set(h, (await page.request.get(h)).status());
      expect(seen.get(h), h).toBe(200);
    } else expect(h, h).toMatch(/^(mailto:[^@]+@[^@]+$|\/sign-(in|up)$|\/app(\/[a-z-]+)?(\?.*)?$)/);
  }
}

for (const p of pages) {
  const copy = copyFor(p.key);
  test(`${copy.path}: metadata, one H1, structured data, demo label, accessible, real links`, async ({ page }) => {
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copy.meta);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://uaegtm.com${copy.path}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(p.name);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.map((j) => JSON.parse(j)["@type"]).sort()).toEqual(["BreadcrumbList", "FAQPage"]);
    await expect(page.getByText("Demonstration data").first()).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    await linksAreReal(page);
    if (process.env.E2E_SCREENSHOTS && ["real-estate", "ceos", "sharjah", "restaurant-prospecting", "decision-maker-research"].includes(p.key)) await page.screenshot({ path: `test-results/audience-${p.key}.png`, fullPage: true });
  });
}

test("unknown industry or role addresses are 404s", async ({ page }) => {
  expect((await page.request.get("/industries/not-a-sector")).status()).toBe(404);
  expect((await page.request.get("/professionals/astronauts")).status()).toBe(404);
  expect((await page.request.get("/uae/muscat")).status()).toBe(404);
  expect((await page.request.get("/use-cases/fishing")).status()).toBe(404);
});

test("landing pages fit a phone; menus reach industries, professionals and emirates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/industries/real-estate", "/industries/financial-services", "/professionals/business-development-directors", "/professionals/ceos", "/uae/ras-al-khaimah", "/uae/dubai", "/use-cases", ...USE_CASES.map((u) => `/use-cases/${u.key}`)]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/audience-dubai-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer.getByText("Industries", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "Construction", exact: true })).toHaveAttribute("href", "/industries/construction");
  await drawer.getByText("Professionals", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "HR Directors", exact: true })).toHaveAttribute("href", "/professionals/hr-directors");
  await drawer.getByText("Locations", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "Umm Al Quwain", exact: true })).toHaveAttribute("href", "/uae/umm-al-quwain");
});

test("sitemap lists every industry, professional and emirate page", async ({ page }) => {
  const xml = await (await page.request.get("/sitemap.xml")).text();
  for (const p of pages) expect(xml).toContain(`https://uaegtm.com${copyFor(p.key).path}`);
});

// Mega menu (C-114, one panel per item C-124): each top item opens its own panel; real links only.
test("mega menu: opens on click, one panel per item, real links, closes on Escape and outside click", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/industries/real-estate");
  const nav = page.getByRole("navigation", { name: "Main" }).first();
  // The section the visitor is in is highlighted.
  await expect(nav.getByRole("button", { name: "Industries" })).toHaveClass(/bg-olive/);
  await nav.getByRole("button", { name: "Platform" }).click();
  const panel = page.locator("#site-mega");
  await expect(panel).toBeVisible();
  await expect(nav.getByRole("button", { name: "Platform" })).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByRole("link", { name: "Explore the Platform" })).toHaveAttribute("href", "/uae-b2b-database");
  await expect(panel.getByRole("link", { name: /UAE Company Database/ })).toHaveAttribute("href", "/uae-company-database");
  await expect(panel.getByRole("link", { name: /^Opportunity Finder/ })).toHaveAttribute("href", "/opportunity-finder");
  await expect(panel.getByRole("link", { name: /^Search people/ })).toHaveAttribute("href", "/app/people");
  await expect(panel.getByRole("link", { name: "Try Habibi" })).toHaveAttribute("href", "/app");
  // Held until L3 and removed from the menu (founder, 2026-12-24).
  await expect(panel.getByText("Business Email Database")).toHaveCount(0);
  // Each panel holds only its own section.
  await expect(panel.getByRole("link", { name: "Fujairah" })).toHaveCount(0);
  for (const [item, name, href] of [
    ["Industries", "Automotive", "/industries/automotive"],
    ["Professionals", "Business Owners", "/professionals/owners"],
    ["Locations", /^Fujairah/, "/uae/fujairah"],
  ] as const) {
    await nav.getByRole("button", { name: item }).click();
    await expect(panel.getByRole("link", { name })).toHaveAttribute("href", href);
    if (item === "Professionals") await expect(panel.getByRole("link", { name: "Procurement Managers" })).toHaveAttribute("href", "/professionals/procurement-managers");
  }
  for (const [item, name, href] of [["Industries", "View all industries", "/industries"], ["Professionals", "View all professionals", "/professionals"], ["Locations", "View all locations", "/uae"]]) {
    await nav.getByRole("button", { name: item }).click();
    await expect(panel.getByRole("link", { name })).toHaveAttribute("href", href);
    await expect(panel.getByRole("link", { name: "Explore the Platform" })).toHaveCount(0);
  }
  await nav.getByRole("button", { name: "Platform" }).click();
  const axe = await new AxeBuilder({ page }).include("header").withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.any.map((a) => a.message).join(" ")}`).join(", ")}`)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/mega-menu.png" });
  // Clicking another item keeps the panel open; Escape and an outside click close it.
  await nav.getByRole("button", { name: "Locations" }).click();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await nav.getByRole("button", { name: "Professionals" }).click();
  await expect(panel).toBeVisible();
  await page.mouse.click(4, 896);
  await expect(panel).toBeHidden();
  // Keyboard: Enter on the focused item opens it, Tab reaches the panel's links.
  await nav.getByRole("button", { name: "Industries" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  await panel.getByRole("link", { name: "View all industries" }).click();
  await expect(page).toHaveURL(/\/industries$/);
});

for (const key of ["industries", "professionals", "locations"]) {
  const copy = copyFor(key);
  test(`${copy.path}: index page with metadata, one H1, every page in its group, the homepage closing section`, async ({ page }) => {
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://uaegtm.com${copy.path}`);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    const group = { industries: INDUSTRY_CONTENT, professionals: PROFESSIONAL_CONTENT, locations: LOCATION_CONTENT }[key]!;
    for (const c of group) expect(await page.locator(`main a[href="${copyFor(c.key).path}"]`).count(), c.key).toBeGreaterThanOrEqual(1);
    await expect(page.getByRole("heading", { name: "See your market before you spend a dirham." })).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    await linksAreReal(page);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/index-${key}.png`, fullPage: true });
  });
}

// Industry pages (C-115): segment explorer links to real searches, the step demo adds filters, the homepage
// closing section is the only final call to action.
test("industry page: explorer, broad-to-targeted demo and the homepage closing section", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/industries/healthcare");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Industries" })).toHaveAttribute("href", "/industries");
  const tabs = page.getByRole("tablist", { name: /Parts of UAE healthcare/ });
  await tabs.getByRole("tab", { name: "Pharmacies" }).click();
  await expect(page.getByRole("tabpanel").getByRole("link", { name: /Search local businesses for “pharmacy”/ })).toHaveAttribute("href", "/app/search?q=pharmacy");
  await tabs.getByRole("tab", { name: "Pharmacies" }).press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Labs and diagnostics" })).toHaveAttribute("aria-selected", "true");
  const demo = page.locator("#search");
  await demo.getByRole("button", { name: /Add Job titles: Procurement Manager/ }).click();
  await expect(demo.getByText("Job titles: Procurement Manager", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("heading", { name: "See your market before you spend a dirham." })).toBeVisible();
  expect(await page.locator("main").textContent()).not.toMatch(/AED\s*\d|\d+\s*credits?\b/i);
  if (process.env.E2E_SCREENSHOTS) for (const k of ["real-estate", "healthcare", "technology"]) {
    await page.goto(`/industries/${k}`);
    await page.screenshot({ path: `test-results/industry-${k}.png`, fullPage: true });
  }
});

// Resources panel (C-116): its own wide panel, real destinations only.
test("mega menu: Resources opens its own panel with real links", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/industries");
  await page.getByRole("navigation", { name: "Main" }).first().getByRole("button", { name: "Resources" }).click();
  const panel = page.locator("#site-mega");
  await expect(panel.getByText("Learn the platform before you spend a credit")).toBeVisible();
  for (const [name, href] of [["How it works", "/how-it-works"], ["Use cases", "/use-cases"], ["Pricing", "/pricing"], ["Help Center", "/help"], ["All industries", "/industries"], ["All professionals", "/professionals"], ["All locations", "/uae"], ["Opportunity Finder", "/opportunity-finder"], ["Log in", "/sign-in"], ["Create account", "/sign-up"]]) {
    await expect(panel.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("href", href);
  }
  await expect(panel.getByRole("link", { name: /^Contact sales/ }).first()).toHaveAttribute("href", /^mailto:/);
  await expect(panel.getByText("Business Email Database")).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).include("header").withTags(WCAG).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/mega-resources.png" });
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

// Professional pages (C-119): the explorer opens real People searches; the demo adds filters.
test("professional page: explorer, step demo, ten FAQs and the homepage closing section", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/professionals/ceos");
  const tabs = page.getByRole("tablist", { name: /Industries where teams target CEOs/ });
  await tabs.getByRole("tab", { name: "Financial services" }).click();
  await expect(page.getByRole("tabpanel").getByRole("link", { name: /Search CEOs in financial services/ })).toHaveAttribute("href", "/app/people?title=CEO%2CChief+Executive+Officer&industry=Financial+services");
  const demo = page.locator("#search");
  await demo.getByRole("button", { name: /Add Seniority: C-suite/ }).click();
  await expect(demo.getByText("Seniority: C-suite", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("heading", { name: "FAQs about the UAE CEO Database" })).toBeVisible();
  // The detailed masked sample (C-121): eight fictional rows and a CSV download.
  const sheet = page.getByRole("region", { name: "Sample records (fictional)" });
  await expect(sheet.locator("tbody tr")).toHaveCount(8);
  await expect(sheet.getByText(/•••@[a-z0-9]+\.example/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Download sample CSV" })).toHaveAttribute("download", "uaegtm-sample-ceos.csv");
  expect(await page.locator("#faq-title ~ * button, section:has(#faq-title) details, section:has(#faq-title) [aria-expanded]").count()).toBeGreaterThanOrEqual(10);
  await expect(page.getByRole("heading", { name: "See your market before you spend a dirham." })).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) {
    await page.screenshot({ path: "test-results/pro-ceos.png", fullPage: true });
    await page.getByRole("navigation", { name: "Main" }).first().getByRole("button", { name: "Locations" }).click();
    await page.screenshot({ path: "test-results/mega-locations.png" });
  }
});

// Opportunity Finder marketing page (C-120).
test("opportunity finder page: metadata, one H1, demo re-filters, real links, accessible, fits a phone", async ({ page }) => {
  const copy = copyFor("opportunity");
  const res = await page.goto(copy.path);
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(copy.seoTitle);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(copy.h1);
  await expect(page.getByRole("link", { name: "Explore Opportunity Finder" }).first()).toHaveAttribute("href", "/app/opportunities");
  const demo = page.locator("#demo");
  await demo.getByRole("button", { name: "Website, no business email" }).click();
  await expect(demo.getByText("Doesn't have: Email", { exact: true })).toBeVisible();
  await expect(demo.getByRole("link", { name: /Run this search in the app/ })).toHaveAttribute("href", "/app/opportunities?has=website&has_not=email");
  await demo.getByRole("button", { name: "Sharjah" }).click();
  await expect(demo.getByRole("link", { name: /Run this search in the app/ })).toHaveAttribute("href", "/app/opportunities?emirate=AE-SH&has=website&has_not=email");
  await expect(page.getByText("Demonstration data").first()).toBeVisible();
  expect(await page.locator("main").textContent()).not.toMatch(/AED\s*\d|\d+\s*credits?\b/i);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await linksAreReal(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/opportunity-finder.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(copy.path);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// Use case index (C-126): every use case listed and linked, the Resources menu points here.
test("/use-cases lists every use case with real links", async ({ page }) => {
  const copy = copyFor("use-cases");
  const res = await page.goto(copy.path);
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(copy.seoTitle);
  await expect(page.locator("h1")).toHaveText(copy.h1);
  for (const u of USE_CASES) await expect(page.locator(`#all-cases a[href="/use-cases/${u.key}"]`)).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await linksAreReal(page);
});

// Emirate pages in the product pages' theme (C-137): app screenshot hero, area explorer with real searches,
// step demo, sample table and the homepage closing section.
test("emirate page: app screenshot hero, area explorer, step demo and the homepage closing section", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/uae/dubai");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Locations" })).toHaveAttribute("href", "/uae");
  const tabs = page.getByRole("tablist", { name: /Business areas in Dubai/ });
  await tabs.getByRole("tab", { name: "DIFC" }).click();
  await expect(page.getByRole("tabpanel").getByRole("link", { name: /Search local businesses in Dubai/ })).toHaveAttribute("href", "/app/search?emirate=AE-DU");
  const demo = page.locator("#search");
  await demo.getByRole("button", { name: /Add Has: Phone/ }).click();
  await expect(demo.getByText("Has: Phone", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("table", { name: /Dubai businesses/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "See your market before you spend a dirham." })).toBeVisible();
  expect(await page.locator("main").textContent()).not.toMatch(/AED\s*\d|\d+\s*credits?\b/i);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/location-dubai.png", fullPage: true });
});
