// OAuth 2.1 for MCP clients (C-90): @cloudflare/workers-oauth-provider is the authorization server
// (metadata, PKCE, token endpoint with rotation and revocation, dynamic client registration and
// Client ID Metadata Documents). It stores clients, grants and token HASHES in OAUTH_KV. Customers
// sign in with their existing UAEGTM account on our consent page (/oauth/authorize); there is no
// second account system. Options are built per environment from PUBLIC_APP_URL.

import type { OAuthProviderOptions } from "@cloudflare/workers-oauth-provider";
import type { Db } from "@/lib/db/types";
import { getMcpSettings, mcpEnvironmentAllowed } from "./settings";

export const MCP_PATH = "/mcp";
export const AUTHORIZE_PATH = "/oauth/authorize";
export const TOKEN_PATH = "/oauth/token";
export const REGISTER_PATH = "/oauth/register";

/** What the customer can allow on the consent page. `uaegtm.read` is the minimum. */
export const MCP_SCOPES = {
  "uaegtm.read": "Search people, companies and local businesses, open profiles and lists, and see credit balance and usage",
  "uaegtm.lists": "Create saved lists and add records to them",
  "uaegtm.reveal": "Reveal emails and phone numbers for credits, only after you confirm the cost of each one",
  "uaegtm.export": "Prepare exports (charged only after you confirm; you download them in UAEGTM)",
} as const;
export type McpScope = keyof typeof MCP_SCOPES;
export const isScope = (s: string): s is McpScope => Object.hasOwn(MCP_SCOPES, s);

/** Verified identity carried by every token (set once, at consent). */
export type McpProps = { userId: string; workspaceId: string; connectionId: string };

export const ACCESS_TOKEN_TTL = 60 * 60; // 1 hour
export const REFRESH_TOKEN_TTL = 30 * 24 * 60 * 60; // 30 days, rotated on every use

/** Paths handled by the OAuth provider in front of the app (everything else stays with Next.js). */
export function isOAuthMachinePath(pathname: string): boolean {
  return pathname === MCP_PATH || pathname.startsWith(`${MCP_PATH}/`) || pathname === TOKEN_PATH || pathname === REGISTER_PATH || pathname.startsWith("/.well-known/oauth-");
}

export const appOrigin = (env: { PUBLIC_APP_URL?: string }) => new URL(env.PUBLIC_APP_URL ?? "https://uaegtm.com").origin;

type Env = { PUBLIC_APP_URL?: string; DB?: Db; KV?: KVNamespace };

/** Registration limits: per IP per hour (admin setting), and refused while MCP is switched off. */
async function registrationGate(env: Env, request: Request, metadata: Record<string, unknown>) {
  if (!env.DB || !env.KV) return { code: "temporarily_unavailable", description: "Registration is unavailable.", status: 503 };
  if (!mcpEnvironmentAllowed((env as { APP_ENV?: string }).APP_ENV)) return { code: "access_denied", description: "UAEGTM MCP access isn't available here yet.", status: 403 };
  const s = await getMcpSettings(env.DB);
  if (!s.enabled) return { code: "access_denied", description: "UAEGTM MCP access is switched off.", status: 403 };
  const name = metadata.client_name;
  if (name !== undefined && (typeof name !== "string" || name.length > 120)) return { description: "client_name must be at most 120 characters." };
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const hour = new Date().toISOString().slice(0, 13);
  const key = `mcp:reg:${hour}:${ip}`;
  const n = Number((await env.KV.get(key)) ?? "0");
  if (n >= s.registrationsPerHour) return { code: "access_denied", description: "Too many registrations. Try again later.", status: 429 };
  await env.KV.put(key, String(n + 1), { expirationTtl: 3700 });
  return undefined;
}

export function oauthOptions<E extends Env>(env: E, handlers: Pick<OAuthProviderOptions<E>, "apiHandler" | "defaultHandler">): OAuthProviderOptions<E> {
  const origin = appOrigin(env);
  return {
    apiRoute: MCP_PATH,
    ...handlers,
    authorizeEndpoint: AUTHORIZE_PATH,
    tokenEndpoint: TOKEN_PATH,
    clientRegistrationEndpoint: REGISTER_PATH,
    clientIdMetadataDocumentEnabled: true, // needs the global_fetch_strictly_public flag (wrangler.jsonc)
    accessTokenTTL: ACCESS_TOKEN_TTL,
    refreshTokenTTL: REFRESH_TOKEN_TTL,
    scopesSupported: Object.keys(MCP_SCOPES),
    requiredScopes: ["uaegtm.read"],
    resourceMetadata: { resource: `${origin}${MCP_PATH}`, authorization_servers: [origin], bearer_methods_supported: ["header"], resource_name: "UAEGTM" },
    clientRegistrationCallback: ({ clientMetadata, request }) => registrationGate(env, request, clientMetadata),
  } as OAuthProviderOptions<E>;
}

/**
 * Recognisable client families for Admin and Settings. Decided by where tokens are sent (the exact,
 * validated redirect host) or a verified metadata-document domain, never by the self-asserted name.
 */
export function clientKind(domain: string | undefined, redirectHost: string): "claude" | "chatgpt" | "other" {
  const hosts = [domain, redirectHost].filter((h): h is string => Boolean(h)).map((h) => h.toLowerCase());
  const is = (root: string) => hosts.some((h) => h === root || h.endsWith(`.${root}`));
  if (is("claude.ai") || is("claude.com") || is("anthropic.com")) return "claude";
  if (is("chatgpt.com") || is("openai.com")) return "chatgpt";
  return "other";
}
