import { describe, expect, it } from "vitest";
import { authConfig, e2eLocal } from "./config";
import { render } from "@/lib/email/render";
import { templateFor } from "@/lib/email/templates";
import { deliveryFor } from "./mail";

const base = { BETTER_AUTH_SECRET: "s".repeat(40), TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" };

describe("customer auth config", () => {
  it("fails closed when settings are missing", () => {
    const r = authConfig({ APP_ENV: "production" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.missing.join(" ")).toMatch(/BETTER_AUTH_SECRET.*TURNSTILE.*PUBLIC_APP_URL/);
    expect(authConfig({ ...base, APP_ENV: "production", BETTER_AUTH_SECRET: "short", PUBLIC_APP_URL: "https://uaegtm.com" }).ok).toBe(false);
  });

  it("production needs an https app URL and ignores the request origin", () => {
    expect(authConfig({ ...base, APP_ENV: "production" }, "https://uaegtm.com").ok).toBe(false);
    expect(authConfig({ ...base, APP_ENV: "production", PUBLIC_APP_URL: "http://uaegtm.com" }).ok).toBe(false);
    const ok = authConfig({ ...base, APP_ENV: "production", PUBLIC_APP_URL: "https://uaegtm.com/" });
    expect(ok).toMatchObject({ ok: true, baseURL: "https://uaegtm.com", google: null, e2e: false });
  });

  it("previews without PUBLIC_APP_URL use their own origin", () => {
    expect(authConfig({ ...base, APP_ENV: "development" }, "https://abc-uaegtm-staging.uaegtm.workers.dev")).toMatchObject({ ok: true, baseURL: "https://abc-uaegtm-staging.uaegtm.workers.dev" });
  });

  it("Google is only on when both credentials are set", () => {
    const g = authConfig({ ...base, APP_ENV: "staging", PUBLIC_APP_URL: "https://s.example", GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: " sec " });
    expect(g).toMatchObject({ ok: true, google: { clientId: "id", clientSecret: "sec" } });
    expect(authConfig({ ...base, APP_ENV: "staging", PUBLIC_APP_URL: "https://s.example", GOOGLE_CLIENT_ID: "id" })).toMatchObject({ google: null });
  });

  it("the local test mode can never switch on in a deployment", () => {
    expect(e2eLocal({ APP_ENV: "development", E2E_MODE: "local" }, "http://localhost:8799")).toBe(true);
    expect(e2eLocal({ APP_ENV: "production", E2E_MODE: "local" }, "http://localhost:8799")).toBe(false);
    expect(e2eLocal({ APP_ENV: "staging", E2E_MODE: "local" }, "https://uaegtm-staging.uaegtm.workers.dev")).toBe(false);
    expect(e2eLocal({ APP_ENV: "development", E2E_MODE: "local" }, "http://localhost.evil.example:80")).toBe(false);
    expect(e2eLocal({ APP_ENV: "development" }, "http://localhost:8799")).toBe(false);
    expect(e2eLocal({ APP_ENV: "development", E2E_MODE: "local" }, "http://app.localhost:8799")).toBe(true); // separate-address tests (C-96)
    expect(e2eLocal({ APP_ENV: "development", E2E_MODE: "local" }, "http://admin.localhost:8799")).toBe(false);
    expect(e2eLocal({ APP_ENV: "development", E2E_MODE: "local" }, "http://app.localhost.evil.example:80")).toBe(false);
  });
});

describe("magic-link email delivery", () => {
  it("production emails everyone; elsewhere only admins, or the local test outbox", () => {
    expect(deliveryFor({ APP_ENV: "production" }, "anyone@example.com")).toBe("send");
    expect(deliveryFor({ APP_ENV: "production" }, "anyone@example.com", true)).toBe("send");
    const staging = { APP_ENV: "staging", ADMIN_EMAILS: "support@munchreach.com, other@x.ae" };
    expect(deliveryFor(staging, "Support@Munchreach.com ")).toBe("send");
    expect(deliveryFor(staging, "customer@example.com")).toBe("skip");
    expect(deliveryFor({ APP_ENV: "development" }, "a@example.com", true)).toBe("outbox");
    const withTesters = { ...staging, EMAIL_TEST_RECIPIENTS: " tester@gmail.com ,qa@agency.ae" };
    expect(deliveryFor(withTesters, "Tester@Gmail.com")).toBe("send");
    expect(deliveryFor(withTesters, "qa@agency.ae")).toBe("send");
    expect(deliveryFor(withTesters, "stranger@example.com")).toBe("skip");
  });

  it("the sign-in email names the expiry, escapes the link and has a text version", () => {
    const t = templateFor("auth.magic_link")!;
    const m = render(t, t.defaults, { login_url: 'https://uaegtm.com/api/auth/magic-link/verify?token=a"b&c=1', expires_minutes: 15 }, { siteUrl: "https://uaegtm.com", appUrl: "https://app.uaegtm.com", contactEmail: "hello@uaegtm.com" });
    expect(m.subject).toBe("Your UAEGTM sign-in link");
    expect(m.html).toContain("expires in <strong");
    expect(m.html).toContain("15 minutes");
    expect(m.html).toContain("token=a&quot;b&amp;c=1");
    expect(m.html).not.toContain('a"b');
    expect(m.html).toContain('alt="UAEGTM"');
    expect(m.text).toContain("https://uaegtm.com/api/auth/magic-link/verify?token=a\"b&c=1");
  });
});
