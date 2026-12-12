import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "./email";

const input = { to: "someone@example.com", subject: "Hi", html: "<p>Hi</p>" };

afterEach(() => vi.unstubAllGlobals());

describe("sendEmail", () => {
  it("never calls Resend outside production by default", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const APP_ENV of ["staging", "development", undefined]) {
      const res = await sendEmail({ APP_ENV, RESEND_API_KEY: "k" }, input);
      expect(res).toMatchObject({ ok: true, skipped: true });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends in non-production only when explicitly allowed", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "e1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await sendEmail({ APP_ENV: "staging", RESEND_API_KEY: "k", EMAIL_SEND_IN_NONPROD: "true" }, input);
    expect(res).toEqual({ ok: true, id: "e1" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("sends in production and reports provider errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ message: "bad domain" }), { status: 422 })),
    );
    const res = await sendEmail({ APP_ENV: "production", RESEND_API_KEY: "k" }, input);
    expect(res).toEqual({ ok: false, error: "bad domain" });
  });

  it("fails clearly when the key is missing in production", async () => {
    const res = await sendEmail({ APP_ENV: "production" }, input);
    expect(res).toEqual({ ok: false, error: "RESEND_API_KEY not set" });
  });
});
