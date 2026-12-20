import { describe, expect, it } from "vitest";
import { handOff, takeHandOff } from "./bridge";
import { consentError } from "./consent";
import { appOrigin, clientKind, isOAuthMachinePath, isScope, oauthOptions } from "./oauth";
import { DEFAULT_MCP_SETTINGS, MCP_TOOLS, validateMcpSettings } from "./settings";
import { isPrivatePath } from "@/lib/security-headers";

describe("MCP settings", () => {
  it("are off by default, values off, every tool allowed", () => {
    expect(DEFAULT_MCP_SETTINGS.enabled).toBe(false);
    expect(DEFAULT_MCP_SETTINGS.returnRevealedValues).toBe(false);
    expect(DEFAULT_MCP_SETTINGS.allowedTools).toEqual([...MCP_TOOLS]);
    expect(MCP_TOOLS).toHaveLength(16);
  });
  it("validate every field and refuse anything else", () => {
    const ok = { ...DEFAULT_MCP_SETTINGS, enabled: true, allowedTools: ["search_people", "search_people"] };
    expect(validateMcpSettings(ok)).toMatchObject({ enabled: true, allowedTools: ["search_people"] });
    for (const bad of [null, "x", { ...DEFAULT_MCP_SETTINGS, enabled: "yes" }, { ...DEFAULT_MCP_SETTINGS, allowedTools: ["drop_tables"] }, { ...DEFAULT_MCP_SETTINGS, callsPerMinute: 0 }, { ...DEFAULT_MCP_SETTINGS, callsPerMinute: 1.5 }, { ...DEFAULT_MCP_SETTINGS, registrationsPerHour: 1000 }, { ...DEFAULT_MCP_SETTINGS, returnRevealedValues: 1 }])
      expect(typeof validateMcpSettings(bad), JSON.stringify(bad)).toBe("string");
  });
});

describe("MCP OAuth helpers", () => {
  it("route only the machine paths to the OAuth layer; the consent page stays in the app", () => {
    for (const p of ["/mcp", "/mcp/x", "/oauth/token", "/oauth/register", "/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource/mcp"]) expect(isOAuthMachinePath(p), p).toBe(true);
    for (const p of ["/oauth/authorize", "/oauth/continue/abc", "/mcpx", "/app", "/admin", "/api/mcp-internal", "/.well-known/security.txt"]) expect(isOAuthMachinePath(p), p).toBe(false);
  });
  it("marks every MCP and OAuth path private (no-store, noindex)", () => {
    for (const p of ["/mcp", "/oauth/authorize", "/oauth/continue/x", "/api/mcp-internal"]) expect(isPrivatePath(p), p).toBe(true);
  });
  it("accepts only our scopes (not prototype names)", () => {
    expect(isScope("uaegtm.read")).toBe(true);
    for (const s of ["toString", "constructor", "__proto__", "uaegtm.admin", ""]) expect(isScope(s), s).toBe(false);
  });
  it("names client families only from the redirect host or a verified domain", () => {
    expect(clientKind(undefined, "claude.ai")).toBe("claude");
    expect(clientKind("claude.com", "localhost")).toBe("claude");
    expect(clientKind(undefined, "chatgpt.com")).toBe("chatgpt");
    expect(clientKind(undefined, "platform.openai.com")).toBe("chatgpt");
    for (const h of ["claude.ai.evil.example", "notclaude.ai", "evilchatgpt.com", "assistant.example"]) expect(clientKind(undefined, h), h).toBe("other");
  });
  it("advertise the resource, issuer and both registration methods for this environment", () => {
    const none = { fetch: () => new Response(null) };
    const o = oauthOptions({ PUBLIC_APP_URL: "https://uaegtm-staging.uaegtm.workers.dev" }, { apiHandler: none, defaultHandler: none });
    expect(o.resourceMetadata).toMatchObject({ resource: "https://uaegtm-staging.uaegtm.workers.dev/mcp", authorization_servers: ["https://uaegtm-staging.uaegtm.workers.dev"] });
    expect(o.clientIdMetadataDocumentEnabled).toBe(true);
    expect(o.clientRegistrationEndpoint).toBe("/oauth/register");
    expect(o.requiredScopes).toEqual(["uaegtm.read"]);
    expect(o.accessTokenTTL).toBe(3600);
    expect(appOrigin({})).toBe("https://uaegtm.com");
  });
});

describe("hand-off from the OAuth layer", () => {
  const p = { userId: "u1", workspaceId: "ws1", connectionId: "mcpc_x", scopes: ["uaegtm.read"], clientId: "c" };
  it("is single use and unguessable", () => {
    const h = handOff(p);
    expect(h).toMatch(/^[0-9a-f-]{36}$/);
    expect(takeHandOff("00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(takeHandOff(h)).toEqual(p);
    expect(takeHandOff(h)).toBeNull();
    expect(takeHandOff(null)).toBeNull();
  });
});

describe("consent errors", () => {
  it("redirect only when the library says it's safe; otherwise render here", async () => {
    const safe = consentError(Object.assign(new Error("x"), { name: "AuthorizationError", redirectTo: "https://client.example/cb?error=access_denied" }));
    expect(safe.status).toBe(302);
    const local = consentError(Object.assign(new Error("x"), { name: "AuthorizationError", description: "Invalid <redirect>" }));
    expect(local.status).toBe(400);
    expect(await local.text()).toContain("Invalid &#60;redirect&#62;"); // escaped
    expect(consentError(Object.assign(new Error("x"), { name: "CimdFetchError" })).status).toBe(400);
    expect(() => consentError(new Error("boom"))).toThrow("boom");
  });
});
