import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import path from "node:path";
import { onboard, requestLink } from "./helpers";

// Separate addresses (C-96, ADR-0011), as production will run them, on *.localhost:
// website http://localhost:8799, customer app http://app.localhost:8799, admin http://admin.localhost:8799.
// Run with: npm run e2e:domains (its own server, started with E2E_DOMAINS=1).
test.describe.configure({ mode: "serial" });

const SITE = "http://localhost:8799";
const APP = "http://app.localhost:8799";
const ADMIN = "http://admin.localhost:8799";
type Raw = { status: number; headers: Record<string, string | string[] | undefined>; body: string };
/** Plain HTTP with the address in the Host header (Node can't resolve *.localhost; Chrome can). Never follows redirects. */
function raw(href: string, method = "GET", headers: Record<string, string> = {}): Promise<Raw> {
  const u = new URL(href);
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: "127.0.0.1", port: u.port, path: u.pathname + u.search, method, headers: { Host: u.host, ...headers } }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });
}
const adminToken = () => (JSON.parse(readFileSync(path.join(__dirname, ".auth.json"), "utf8")) as { token: string }).token;

test("each address serves its own part and sends the rest to the right address", async () => {
  const get = (url: string) => raw(url);
  const site = await get(`${SITE}/`);
  expect(site.status).toBe(200);
  expect(site.headers["x-robots-tag"]).toBeUndefined();

  const moves: [string, string, number][] = [
    [`${SITE}/admin/backups?x=1`, `${ADMIN}/admin/backups?x=1`, 308],
    [`${SITE}/sign-in?next=%2Fapp%2Flists`, `${APP}/sign-in?next=%2Fapp%2Flists`, 308],
    [`${SITE}/app`, `${APP}/app`, 308],
    [`${APP}/admin`, `${ADMIN}/admin`, 308],
    [`${ADMIN}/app/lists`, `${APP}/app/lists`, 308],
    [`${APP}/pricing`, `${SITE}/pricing`, 308],
    [`${APP}/`, `${APP}/app`, 307],
    [`${ADMIN}/`, `${ADMIN}/admin`, 307],
  ];
  for (const [from, to, status] of moves) {
    const r = await get(from);
    expect([from, r.status, r.headers.location]).toEqual([from, status, to]);
  }

  for (const base of [SITE, APP, ADMIN]) expect((await get(`${base}/api/health`)).status).toBe(200);
  for (const base of [APP, ADMIN]) expect((await get(`${base}/api/health`)).headers["x-robots-tag"]).toBe("noindex, nofollow");

  // Never replayed to another address: refused instead.
  const post = await raw(`${SITE}/api/admin/health`, "POST", { Origin: SITE });
  expect(post.status).toBe(421);
  expect(post.body).toContain(ADMIN);
});

test("customers sign in on the app address only; the session stays there", async ({ page }) => {
  await page.goto(`${SITE}/sign-in`);
  await expect(page).toHaveURL(`${APP}/sign-in`);
  await expect(page.getByRole("link", { name: "UAEGTM home" })).toHaveAttribute("href", `${SITE}/`);

  const link = await requestLink(page, "domains.customer@example.com", `${APP}/sign-in`);
  expect(new URL(link).origin).toBe(APP);
  await page.goto(link);
  await onboard(page, "Domain Customer", "Domain Trading");
  await expect(page).toHaveURL(`${APP}/app`);

  const session = (await page.context().cookies()).find((c) => c.name.endsWith("uaegtm.session_token"))!;
  expect(session.domain).toBe("app.localhost"); // host-only: never sent to the website or admin
  expect(await page.context().cookies(SITE)).toEqual([]);
  expect((await page.context().cookies(ADMIN)).some((c) => c.name.endsWith("uaegtm.session_token"))).toBe(false);

  // A customer session never opens the admin panel.
  await page.goto(`${APP}/admin`);
  await expect(page).toHaveURL(`${ADMIN}/admin/login`);
});

test("the admin panel works on the admin address only", async ({ page }) => {
  await page.context().addCookies([{ name: "__Host-uaegtm_admin", value: adminToken(), domain: "admin.localhost", path: "/", secure: true, httpOnly: true, sameSite: "Strict" }]);
  await page.goto(`${ADMIN}/admin`);
  await expect(page).toHaveURL(`${ADMIN}/admin`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto(`${SITE}/admin/backups`);
  await expect(page).toHaveURL(`${ADMIN}/admin/backups`);
  await expect(page.getByRole("heading", { level: 1, name: "Backup management" })).toBeVisible();
  expect((await page.context().cookies(APP)).some((c) => c.name === "__Host-uaegtm_admin")).toBe(false);

  // State-changing admin requests must come from the admin address itself.
  const cookie = `__Host-uaegtm_admin=${adminToken()}`;
  expect((await raw(`${ADMIN}/api/admin/health`, "POST", { Origin: APP, Cookie: cookie })).status).toBe(403);
});
