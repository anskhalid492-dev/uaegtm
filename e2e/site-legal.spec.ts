import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LEGAL_PAGES } from "../src/lib/legal/pages";
import { copyFor } from "../src/lib/marketing/inventory";
import { WCAG } from "./helpers";

// Legal and trust pages (C-138): every route loads with its own metadata, one H1, noindex until legal review,
// working contents anchors, related links that resolve, accessible on desktop and phone.
for (const p of LEGAL_PAGES) {
  test(`${p.path}: metadata, one H1, noindex, anchors, links, accessible`, async ({ page }) => {
    const copy = copyFor(p.key);
    const res = await page.goto(p.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copy.meta);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    expect(await page.locator("main").textContent()).not.toMatch(/\(not set\)|\{\{|not legal advice|\[(company|address|tbd)/i);
    if (p.body) {
      const toc = page.getByRole("navigation", { name: "On this page" });
      const anchors = await toc.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
      expect(anchors.length).toBeGreaterThan(8);
      for (const a of anchors) await expect(page.locator(a)).toHaveCount(1);
    }
    const hrefs = [...new Set(await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("#")[0].split("?")[0]).filter(Boolean)))];
    for (const h of hrefs) expect((await page.request.get(h)).status(), h).toBe(200);
    const axe = await new AxeBuilder({ page }).withTags(WCAG).exclude(".cf-turnstile").analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/legal-${p.key}.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("footer groups link to all eight pages", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", "/contact");
  for (const p of LEGAL_PAGES.filter((x) => x.group !== "company")) await expect(footer.getByRole("navigation", { name: p.group === "legal" ? "Legal" : "Privacy & Data Rights" }).getByRole("link", { name: p.label, exact: true })).toHaveAttribute("href", p.path);
  // Not in the sitemap until legal review closes the checklist.
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("/privacy-policy");
});

test("contact form: field errors, then an honest failure when email can't be sent here", async ({ page }) => {
  await page.goto("/contact?topic=billing");
  const form = page.getByRole("form", { name: "Contact UAEGTM" });
  await expect(form.getByLabel("What is it about?")).toHaveValue("billing");
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByText("Enter your name.")).toBeVisible();
  await expect(form.getByText("Enter a valid email address.")).toBeVisible();
  await form.getByLabel("Full name").fill("Sara Mansour");
  await form.getByLabel("Work email").fill("sara@example.com");
  await form.getByLabel("Subject").fill("Receipt for my order");
  await form.getByLabel("Message").fill("Could you send the receipt again, please?");
  await form.getByRole("button", { name: "Send message" }).click();
  // Outside production nothing is emailed, so the page must not claim it was sent.
  await expect(form.getByRole("alert")).toContainText("couldn't send your message");
  await expect(page.getByText("Message sent")).toHaveCount(0);
});

test("data removal form validates on the server and never fakes success", async ({ page }) => {
  await page.goto("/data-removal");
  const form = page.getByRole("form", { name: "Data removal request" });
  await form.getByLabel("What would you like us to do?").selectOption("remove_person");
  await form.getByLabel("Full name").fill("Omar Haddad");
  await form.getByLabel("Your email address").fill("omar@example.com");
  await form.getByLabel("Details of your request").fill("Please remove my profile from UAEGTM.");
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByText(/Confirm that the information is yours/)).toBeVisible();
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Request sent to our privacy team")).toHaveCount(0);
  // Cross-origin posts are refused.
  expect((await page.request.post("/api/contact", { data: { form: "contact" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
});
