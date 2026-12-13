import { betterAuth } from "better-auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { cleanupAuth } from "./cleanup";
import { authOptions, COOKIE_PREFIX, TURNSTILE_ACTION, type MagicLinkMail } from "./options";

const BASE = "https://uaegtm.com";
let sent: MagicLinkMail[] = [];
let dbRef: ReturnType<typeof createTestDb>;
let turnstile: { success: boolean; action?: string; hostname?: string } = { success: true, action: TURNSTILE_ACTION, hostname: "uaegtm.com" };

function makeAuth(production = true) {
  const db = createTestDb("core");
  dbRef = db;
  const auth = betterAuth(
    authOptions({
      database: db.raw,
      baseURL: BASE,
      secret: "s".repeat(48),
      production,
      google: { clientId: "id", clientSecret: "secret" },
      turnstileSecret: "turnstile-secret",
      sendMagicLink: async (m) => {
        sent.push(m);
      },
    }),
  );
  return { auth, raw: db.raw };
}

const post = (path: string, body: unknown, opts: { captcha?: string | null; ip?: string } = {}) =>
  new Request(`${BASE}/api/auth${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: BASE,
      "cf-connecting-ip": opts.ip ?? "203.0.113.7",
      ...(opts.captcha === null ? {} : { "x-captcha-response": opts.captcha ?? "token" }),
    },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  sent = [];
  turnstile = { success: true, action: TURNSTILE_ACTION, hostname: "uaegtm.com" };
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("challenges.cloudflare.com")) return Response.json({ "error-codes": [], ...turnstile });
    return realFetch(input, init);
  });
});
afterEach(() => vi.unstubAllGlobals());

const requestLink = (auth: ReturnType<typeof makeAuth>["auth"], email: string, opts?: Parameters<typeof post>[2]) =>
  auth.handler(post("/sign-in/magic-link", { email, callbackURL: "/app", errorCallbackURL: "/sign-in?error=link" }, opts));

describe("customer magic-link sign-in (C-38)", () => {
  it("needs a valid Turnstile token for the expected action", async () => {
    const { auth } = makeAuth();
    expect((await requestLink(auth, "a@example.com", { captcha: null })).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: true, action: "admin-login", hostname: "uaegtm.com" };
    expect((await requestLink(auth, "a@example.com")).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: true, action: TURNSTILE_ACTION, hostname: "evil.example" };
    expect((await requestLink(auth, "a@example.com")).status).toBeGreaterThanOrEqual(400);
    expect(sent).toHaveLength(0);
  });

  it("staging accepts Cloudflare test-key answers (no action, hostname example.com); production doesn't", async () => {
    turnstile = { success: true, hostname: "example.com" }; // exactly what the test secret returns
    expect((await requestLink(makeAuth(false).auth, "staging@example.com")).status).toBe(200);
    expect((await requestLink(makeAuth(true).auth, "prod@example.com")).status).toBeGreaterThanOrEqual(400);
    turnstile = { success: false, hostname: "example.com" };
    expect((await requestLink(makeAuth(false).auth, "staging2@example.com")).status).toBeGreaterThanOrEqual(400);
  });

  it("emails a single-use link on our domain and signs in with a secure session cookie", async () => {
    const { auth, raw } = makeAuth();
    const res = await requestLink(auth, "Founder@Example.com");
    expect(res.status).toBe(200);
    expect(sent).toHaveLength(1);
    const link = new URL(sent[0].url);
    expect(link.origin).toBe(BASE);
    const token = link.searchParams.get("token")!;
    // Stored hashed: the raw token is not in the database.
    const stored = raw.prepare(`select identifier, value from verification`).all() as { identifier: string; value: string }[];
    expect(JSON.stringify(stored)).not.toContain(token);

    const open = await auth.handler(new Request(link, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    expect(open.status).toBe(302);
    expect(open.headers.get("location")).toMatch(/\/app$/);
    const cookie = open.headers.getSetCookie().find((c) => c.includes(`${COOKIE_PREFIX}.session_token`))!;
    expect(cookie).toMatch(/^__Secure-uaegtm\.session_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const users = raw.prepare(`select email, emailVerified from "user"`).all();
    expect(users).toEqual([{ email: "founder@example.com", emailVerified: 1 }]);
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 1 });

    // The same link never works twice.
    const again = await auth.handler(new Request(link, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    expect(again.headers.get("location") ?? "").toContain("error");
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 1 });
  });

  it("answers the same way for every address (no account discovery)", async () => {
    const { auth } = makeAuth();
    const a = await requestLink(auth, "known@example.com", { ip: "203.0.113.1" });
    const b = await requestLink(auth, "someone-else@example.com", { ip: "203.0.113.2" });
    expect([a.status, await a.text()]).toEqual([b.status, await b.text()]);
  });

  it("limits link requests per client IP", async () => {
    const { auth } = makeAuth();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await requestLink(auth, `p${i}@example.com`, { ip: "198.51.100.9" })).status);
    expect(codes.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(codes[5]).toBe(429);
    expect((await requestLink(auth, "other@example.com", { ip: "198.51.100.10" })).status).toBe(200); // other IPs unaffected
  });

  it("an expired link doesn't sign in", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "late@example.com");
    raw.prepare(`update verification set expiresAt = ?`).run(new Date(Date.now() - 1000).toISOString());
    const open = await auth.handler(new Request(sent[0].url));
    expect(open.headers.get("location") ?? "").toContain("error");
    expect(raw.prepare(`select count(*) n from session`).get()).toEqual({ n: 0 });
  });

  it("Google sign-in also needs Turnstile and redirects to Google with PKCE and state", async () => {
    const { auth } = makeAuth();
    expect((await auth.handler(post("/sign-in/social", { provider: "google", callbackURL: "/app" }, { captcha: null }))).status).toBeGreaterThanOrEqual(400);
    const res = await auth.handler(post("/sign-in/social", { provider: "google", callbackURL: "/app" }));
    expect(res.status).toBe(200);
    const { url } = (await res.json()) as { url: string };
    const g = new URL(url);
    expect(g.host).toBe("accounts.google.com");
    expect(g.searchParams.get("redirect_uri")).toBe(`${BASE}/api/auth/callback/google`);
    expect(g.searchParams.get("state")).toBeTruthy();
    expect(g.searchParams.get("code_challenge_method")).toBe("S256");
    expect([...new Set(g.searchParams.get("scope")?.split(" "))].sort()).toEqual(["email", "openid", "profile"]);
  });

  it("never redirects to another site after sign-in (no open redirect)", async () => {
    const { auth } = makeAuth();
    for (const cb of ["https://evil.example/", "//evil.example/x", "https://uaegtm.com.evil.example/"]) {
      const res = await auth.handler(post("/sign-in/magic-link", { email: "x@example.com", callbackURL: cb }));
      expect(res.status, cb).toBeGreaterThanOrEqual(400);
    }
    expect(sent).toHaveLength(0);
  });

  it("refuses requests from other sites", async () => {
    const { auth } = makeAuth();
    const req = post("/sign-in/magic-link", { email: "x@example.com", callbackURL: "https://evil.example/" });
    expect((await auth.handler(req)).status).toBeGreaterThanOrEqual(400);
    const foreign = new Request(`${BASE}/api/auth/sign-in/magic-link`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example", "x-captcha-response": "t", cookie: "a=b" },
      body: JSON.stringify({ email: "x@example.com" }),
    });
    expect((await auth.handler(foreign)).status).toBeGreaterThanOrEqual(400);
    expect(sent).toHaveLength(0);
  });
});

describe("nightly auth cleanup", () => {
  it("removes only what has expired, in the format the library stores", async () => {
    const { auth, raw } = makeAuth();
    await requestLink(auth, "keep@example.com");
    await auth.handler(new Request(sent[0].url, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
    await requestLink(auth, "pending@example.com", { ip: "203.0.113.8" });
    const count = (t: string) => (raw.prepare(`select count(*) n from "${t}"`).get() as { n: number }).n;
    expect([count("session"), count("verification")]).toEqual([1, 1]);

    expect(await cleanupAuth(dbRef)).toMatchObject({ sessions: 0, verifications: 0 });
    expect([count("session"), count("verification")]).toEqual([1, 1]);

    const later = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
    const res = await cleanupAuth(dbRef, later);
    expect(res).toMatchObject({ sessions: 1, verifications: 1 });
    expect(res.rateLimits).toBeGreaterThan(0);
    expect([count("session"), count("verification"), count("rateLimit")]).toEqual([0, 0, 0]);
  });
});
