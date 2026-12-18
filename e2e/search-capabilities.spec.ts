// B2 (C-71) through the real local Worker: saved searches, record status, sorting and job titles.
// Runs after b2b.spec.ts, which publishes the synthetic B2B records (fictional values only).
// API-level on purpose: the UI for these features waits for the redesign approval.
import { expect, test, type Page } from "@playwright/test";
import { newCustomer } from "./helpers";

/** A same-origin request from the page, as the app itself makes it. */
const call = (page: Page, url: string, body: unknown) =>
  page.evaluate(
    async ([u, b]) => {
      const r = await fetch(u as string, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      return { status: r.status, body: (await r.json().catch(() => null)) as Record<string, unknown> | null };
    },
    [url, body] as const,
  );
const workspaceOf = async (page: Page) => {
  const r = await call(page, "/api/app/actions", { action: "saved_search.list", workspaceId: "nope" });
  expect(r.status).toBeGreaterThanOrEqual(400); // never a list for a workspace you don't belong to
  // The app's own pages know the active workspace; read it from a search request.
  const req = page.waitForRequest((q) => q.url().endsWith("/api/app/b2b-search"));
  await page.goto("/app/people");
  return (JSON.parse((await req).postData() ?? "{}") as { workspaceId: string }).workspaceId;
};

test("B2 APIs: saved searches, status, sorting, titles; workspace isolation", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "b2.api@example.com", "Bea Backend", "B2 API Co");
  const ws = await workspaceOf(page);

  // Saved searches: private by default; normalised; isolated.
  const created = await call(page, "/api/app/actions", { action: "saved_search.create", workspaceId: ws, name: "Dubai heads", product: "people", params: "seniority=head&emirate=AE-DU&junk=1", sort: "company" });
  expect(created.status).toBe(200);
  expect(created.body).toMatchObject({ ok: true, search: { name: "Dubai heads", visibility: "private", params: "seniority=head&emirate=AE-DU", sort: "company" } });
  const id = (created.body!.search as { id: string }).id;
  expect((await call(page, "/api/app/actions", { action: "saved_search.rename", workspaceId: ws, searchId: id, name: "Dubai heads (v2)" })).status).toBe(200);
  const listed = await call(page, "/api/app/actions", { action: "saved_search.list", workspaceId: ws });
  expect((listed.body!.searches as { name: string }[]).map((s) => s.name)).toEqual(["Dubai heads (v2)"]);

  // Sorting and titles through the real Worker and D1.
  const search = (query: Record<string, unknown>) => call(page, "/api/app/b2b-search", { workspaceId: ws, product: "people", op: "results", query: { limit: 25, ...query } });
  const asc = await search({});
  const desc = await search({ sort: "name_desc" });
  expect(asc.status).toBe(200);
  const names = (r: typeof asc) => ((r.body!.data as { items: { name: string }[] }).items).map((x) => x.name);
  expect(names(desc)[0].localeCompare(names(asc)[0])).toBeGreaterThan(0);
  const byCompany = await search({ sort: "company" });
  expect(byCompany.status).toBe(200);
  const companies = (byCompany.body!.data as { items: { companyName: string | null }[] }).items.map((x) => x.companyName?.toLowerCase()).filter(Boolean) as string[];
  expect(companies).toEqual([...companies].sort());
  expect((await search({ sort: "salary" })).body).toMatchObject({ error: "invalid_query" });
  const titles = await search({ titles: ["director", "head"] });
  expect(titles.status).toBe(200);
  const people = (titles.body!.data as { items: { id: string; title: string | null }[] }).items;
  expect(people.length).toBeGreaterThan(0);
  expect(people.every((p) => /director|head/i.test(p.title ?? ""))).toBe(true);

  // Record status: states only, never values.
  const refs = people.slice(0, 5).map((p) => `b2b:${p.id}`);
  expect((await call(page, "/api/app/actions", { action: "item.save", workspaceId: ws, ref: refs[0] })).status).toBe(200);
  const status = await call(page, "/api/app/status", { workspaceId: ws, refs });
  expect(status.status).toBe(200);
  const st = status.body!.status as Record<string, { available: boolean; lists: { name: string; saved: boolean }[]; contact: { email: string } | null }>;
  expect(st[refs[0]]).toMatchObject({ available: true, lists: [{ name: "Saved people", saved: true }] });
  expect(st[refs[1]].lists).toEqual([]);
  expect(JSON.stringify(status.body)).not.toMatch(/@|\+971/);

  // Another customer: no access to this workspace's searches or status.
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await newCustomer(other, "b2.other@example.com", "Omar Other", "B2 Other Co");
  // Refused without saying whether the workspace exists (403 or 404), and with no data.
  for (const r of [
    await call(other, "/api/app/actions", { action: "saved_search.list", workspaceId: ws }),
    await call(other, "/api/app/status", { workspaceId: ws, refs }),
    await call(other, "/api/app/actions", { action: "saved_search.delete", workspaceId: ws, searchId: id }),
  ]) {
    expect([403, 404]).toContain(r.status);
    expect(r.body).not.toHaveProperty("searches");
    expect(r.body).not.toHaveProperty("status");
  }
  await ctx.close();

  // Delete: gone.
  expect((await call(page, "/api/app/actions", { action: "saved_search.delete", workspaceId: ws, searchId: id })).status).toBe(200);
  const after = await call(page, "/api/app/actions", { action: "saved_search.list", workspaceId: ws });
  expect(after.body!.searches).toEqual([]);
});
