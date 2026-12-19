import { describe, expect, it } from "vitest";
import { buildRequest, callProvider, endpointProblem, normalize, type ProviderConfig } from "./adapter";
import { EMPTY_MAPPING } from "./settings";

const mapping = {
  ...EMPTY_MAPPING,
  statusPath: "result.status",
  values: [
    { provider: "Deliverable", status: "valid" as const },
    { provider: "undeliverable", status: "invalid" as const },
    { provider: "accept_all", status: "catch_all" as const },
  ],
  disposablePath: "result.disposable",
  categoryPath: "result.reason",
  costPath: "credits",
};
const cfg: ProviderConfig = { endpoint: "https://api.verifier.example/v1/check", method: "GET", auth: "header", authName: "Authorization", authTemplate: "Bearer {key}", mapping, timeoutMs: 2000 };
const reply = (body: unknown, status = 200) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

describe("mapping", () => {
  it("maps documented values case-insensitively; anything else is unknown, never valid", () => {
    expect(normalize({ result: { status: "DELIVERABLE", reason: "accepted_email" }, credits: 1 }, mapping)).toEqual({ status: "valid", category: "accepted_email", cost: 1 });
    expect(normalize({ result: { status: "risky" } }, mapping)!.status).toBe("unknown");
    expect(normalize({ result: { status: "accept_all" } }, mapping)!.status).toBe("catch_all");
    // A disposable flag overrides even a "deliverable" status.
    expect(normalize({ result: { status: "deliverable", disposable: true } }, mapping)!.status).toBe("disposable");
    // No status where the docs say it is: unusable, not a result.
    expect(normalize({ status: "deliverable" }, mapping)).toBeNull();
    expect(normalize({ result: { status: { nested: 1 } } }, mapping)).toBeNull();
    // Costs only when the provider reports a number.
    expect(normalize({ result: { status: "deliverable" }, credits: "free" }, mapping)!.cost).toBeNull();
  });
  it("puts the key only where configured, and the email in the right place", () => {
    const g = buildRequest(cfg, "k3y", "a@b.example");
    expect(g.url).toBe("https://api.verifier.example/v1/check?email=a%40b.example");
    expect((g.init.headers as Record<string, string>).Authorization).toBe("Bearer k3y");
    const q = buildRequest({ ...cfg, method: "POST", auth: "query", authName: "api_key" }, "k3y", "a@b.example");
    expect(q.url).toBe("https://api.verifier.example/v1/check?api_key=k3y");
    expect(q.init.body).toBe(JSON.stringify({ email: "a@b.example" }));
    expect(g.init.redirect).toBe("error");
  });
  it("accepts only public https endpoints", () => {
    expect(endpointProblem("https://api.zerobounce.net/v2/validate")).toBeNull();
    for (const bad of ["http://api.x.example/v", "https://127.0.0.1/v", "https://localhost/v", "https://user:pw@api.x.example/", "https://intranet/v", "ftp://x.example"]) expect(endpointProblem(bad)).not.toBeNull();
  });
});

describe("provider errors are never results", () => {
  it.each([
    [401, "auth_error"],
    [403, "auth_error"],
    [429, "rate_limited"],
    [500, "provider_error"],
    [404, "provider_error"],
  ])("HTTP %i → %s", async (status, error) => {
    expect(await callProvider(cfg, "k", "a@b.example", reply({}, status))).toMatchObject({ ok: false, error });
  });
  it("non-JSON, oversized or unexpected bodies are bad responses", async () => {
    expect(await callProvider(cfg, "k", "a@b.example", reply("<html>"))).toMatchObject({ ok: false, error: "bad_response" });
    expect(await callProvider(cfg, "k", "a@b.example", reply("x".repeat(70_000)))).toMatchObject({ ok: false, error: "bad_response" });
    expect(await callProvider(cfg, "k", "a@b.example", reply({ ok: true }))).toMatchObject({ ok: false, error: "bad_response" });
  });
  it("a provider that doesn't answer in time is a timeout", async () => {
    const hang = (_: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    expect(await callProvider({ ...cfg, timeoutMs: 50 }, "k", "a@b.example", hang)).toMatchObject({ ok: false, error: "timeout" });
  });
  it("a valid answer", async () => {
    expect(await callProvider(cfg, "k", "a@b.example", reply({ result: { status: "deliverable" } }))).toMatchObject({ ok: true, status: "valid" });
  });
});
