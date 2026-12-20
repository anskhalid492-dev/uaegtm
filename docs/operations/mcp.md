# MCP server: Claude and ChatGPT connections (C-90)

**Status:** Built on staging (`c86c655`). Staging Access bypass applied and MCP switched **on in staging** on 2026-12-20 ("Return revealed contact values" stays off). Not in production. **Claude: connected and tested 2026-12-20** (claude.ai custom connector; consent page, workspace choice and scopes read + lists; get_credit_balance, search_people, search_companies, list_saved_lists and get_person_profile all OK on synthetic data, no contact values returned, all 5 calls logged in Admin → MCP). After reconnecting with reveal + export scopes: paid email reveal through Claude (quote 1 credit, charged once after the founder's approval, retry of the same confirmation = duplicate, 0 credits, value withheld) and a 3-person email export (quote 2 credits because one email was already unlocked, charged 2, export listed in UAEGTM Exports, no CSV through MCP). **ChatGPT: connected and tested 2026-12-20** on a **Free** ChatGPT account (Plugins → Add → Add custom MCP server, OAuth). ChatGPT registered with a Client ID Metadata Document (`https://chatgpt.com/oauth/client.json`), so the consent page showed "Published by chatgpt.com"; scopes read + lists; search_people and get_credit_balance OK and logged. Claude's reconnect replaced its earlier connection as designed.

Observed: ChatGPT and Claude request only `uaegtm.read` by default (protected-resource metadata lists only the required scope); the consent page is where the customer adds more.

## What it is

Customers connect an AI assistant to **one workspace** of their UAEGTM account. The assistant can search people, companies and local businesses, read profiles and saved lists, create lists, check credits, and, only after the customer approves the cost in the chat, reveal a person's email or phone or prepare an export. The assistant sees what the person's role can see in that workspace and nothing else.

| | |
|---|---|
| Staging server URL | `https://uaegtm-staging.uaegtm.workers.dev/mcp` |
| Transport | Streamable HTTP, stateless (MCP 2026-07-28, plus stateless support for 2025 clients), JSON responses |
| Auth | OAuth 2.1 authorization code + PKCE (S256), issuer = the app origin, RFC 9207 `iss` on the redirect |
| Client registration | Client ID Metadata Documents (preferred) and Dynamic Client Registration (`/oauth/register`, rate limited per IP) |
| Tokens | Access 1 hour; refresh 30 days, rotated on every use; stored only as hashes in KV (`OAUTH_KV`) |
| Libraries | `@cloudflare/workers-oauth-provider` 1.5.0, `@modelcontextprotocol/server` 2.6.0 (exact versions) |

### How a request flows
1. `worker.ts` sends `/mcp`, `/oauth/token`, `/oauth/register` and `/.well-known/oauth-*` to the OAuth library. Everything else goes to the app as before.
2. The library checks the bearer token and passes the verified identity `{userId, workspaceId, connectionId}` to the app's internal MCP route through a single-use, in-memory handle. That header is removed from every incoming request, so it can't be forged.
3. Every tool call first passes `gate()` (`src/lib/mcp/context.ts`):
   - MCP switched on;
   - the connection row is still active (revocation applies immediately, without waiting for KV);
   - the tool is allowed and the token has the scope;
   - launch controls allow it;
   - the person is still a member of an active workspace;
   - the per-connection rate limit isn't exceeded.
4. Tools call the existing services: searches, profiles, lists, credit reports, `runAction` for reveal/export preview and confirm, and restriction and permission checks. No business logic is duplicated.

### Scopes (chosen by the customer on the consent page)
| Scope | Allows | Default |
|---|---|---|
| `uaegtm.read` | Search, profiles, lists (read), credit balance and usage | Always on |
| `uaegtm.lists` | Create lists, add records | On |
| `uaegtm.reveal` | Reveal email / phone after confirmation | Off |
| `uaegtm.export` | Prepare exports after confirmation | Off |

### Credits and contact values
- A reveal or export always needs **two calls**. The first charges nothing and returns the cost and a confirmation token. The second, with `confirm=true` and that token, charges through the normal ledger, with an idempotency key derived from the connection and the token. Retrying the same confirmation never charges twice.
- **Admin → MCP → "Return revealed contact values to assistants" is OFF** (L3 open). While it's off, a confirmed reveal unlocks the field for the workspace, viewable inside UAEGTM, but the value is never sent to the assistant.
- Exports never send CSV content: the tool returns the export id and the UAEGTM Exports page, where the customer downloads the file.
- Logs, audit entries and `mcp_tool_calls` hold ids, tool names, counts and outcomes only. They never hold arguments, contact values or tokens.

## Before external testing: staging setup

### 1. Cloudflare Access (founder, dashboard; staging only)
Create **one new** self-hosted Access application, like the billing-webhook bypass app from Phase 4.1b. Don't edit the existing staging or production Access apps.

1. Zero Trust → Access controls → Applications → **Add an application** → **Self-hosted**.
2. Name: `UAEGTM staging MCP (bypass)`.
3. Add these destinations: hostname `uaegtm-staging.uaegtm.workers.dev`, one destination per path, **exact paths, no wildcards**:
   - `/mcp`
   - `/oauth/token`
   - `/oauth/register`
   - `/.well-known/oauth-authorization-server`
   - `/.well-known/oauth-protected-resource`
4. Policy: action **Bypass**, include **Everyone**. Save.

Where Cloudflare documents it: the more specific path wins over the broader staging app, and a path also covers what's below it, so `/.well-known/oauth-protected-resource` covers `/.well-known/oauth-protected-resource/mcp` ([Application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/), checked 2026-12-20).

**Stays behind Access:**
- the consent page `/oauth/authorize` (and `/oauth/continue/*`);
- the customer app;
- Admin;
- every other staging route.

**Why there are no wildcards:** an independent test of Access path matching found it case-insensitive, and found that a trailing `*` matches more than expected ([classmethod, 2026-12-12](https://dev.classmethod.jp/en/articles/cloudflare-access-public-path-overrides/)). Exact paths keep the opening as small as possible. Our Worker routes only these exact, lower-case paths to the OAuth layer, and every other page still checks access itself.

**Rollback:** delete that one application.

**Applied 2026-12-20** (Claude in the founder's Chrome, on request): app and policy `UAEGTM staging MCP (bypass)` (policy id `d66c86c3-e76e-47b4-87b8-e70238df103a`), the five exact destinations above. Checked from a browser with no Access session:
- The two metadata documents return JSON.
- `/mcp` and `/oauth/token` reach the Worker (401 without credentials).
- `/oauth/register` reaches the Worker (it validates input).
- Still redirected to the Access login: `/oauth/authorize`, `/oauth/continue/*`, `/app`, `/admin`, `/sign-in`, `/api/health`, `/api/mcp-internal`, `/mcpx`, and dot-dot paths such as `/mcp/../admin`.
- `/MCP` (upper case) passes Access, as the matching test predicted, but the Worker answers 404.

**Check after saving:**
- In a private window, `https://uaegtm-staging.uaegtm.workers.dev/.well-known/oauth-authorization-server` shows JSON.
- `https://uaegtm-staging.uaegtm.workers.dev/oauth/authorize` still shows the Access login.

### 2. Worker secrets and configuration
- **No new secrets.** OAuth data uses the existing KV namespace through the new `OAUTH_KV` binding (in `wrangler.jsonc` for every environment). Token material is encrypted or hashed by the library.
- The `global_fetch_strictly_public` flag, needed for metadata-document clients, is already set.
- `PUBLIC_APP_URL` (already set per environment) decides the issuer and the resource URL.
- Migration `core/0033_mcp.sql` is applied by the build.

### 3. Switch it on (Admin → MCP → Configuration)
Tick **MCP on**, leave **Return revealed contact values** off, give a reason, and save. Every change is in the audit log.

## Consent flow (what the customer sees)
1. In the assistant, add the connector with the server URL. The assistant opens `/oauth/authorize`.
2. On staging, the Cloudflare Access login comes first, then the normal UAEGTM sign-in (staging allows only `ADMIN_EMAILS`). After sign-in the customer returns to the request automatically.
3. The page shows:
   - the app's name, and either "Published by <verified domain>" or "This app registered itself, so its name isn't verified";
   - where access will be sent (the redirect host), with a warning for apps on the customer's own computer;
   - a workspace picker listing only the customer's active workspaces;
   - the scope checkboxes.
4. **Allow and connect** records the connection and returns to the assistant. **Cancel** returns an `access_denied`.
5. Reconnecting the same app to the same workspace replaces the old connection. Connecting another workspace adds a second connection.

## Connecting Claude (after step 1–3 above)
Per Claude's help centre ([custom connectors](https://support.claude.com/en/articles/11175166), checked 2026-12-20):
- Individual plans: **Customize → Connectors → Add → Add custom connector**, enter a name and the server URL.
- Team/Enterprise: an Owner adds it in **Organization settings → Connectors → Add → Custom → Web**; members then connect from Customize → Connectors.
- Then **Connect**, and complete the consent page.

Claude connects from Anthropic's cloud, which is why `/mcp` and the token endpoint must be reachable without Access. Leave the OAuth client ID and secret empty: UAEGTM supports registration and metadata documents.

## Connecting ChatGPT (after step 1–3 above)
OpenAI's availability and menu names have changed several times. Check [Developer mode and MCP apps](https://help.openai.com/en/articles/12584461) on the day of testing. As of 2026-12-20 it describes:
- custom MCP apps for Business, Enterprise and Edu on ChatGPT web, with admins enabling the "Create custom MCP connectors" permission;
- Settings → Apps → Advanced settings → Developer mode for eligible individual accounts.

Then create the app or connector:
1. Enter the server URL.
2. Choose OAuth.
3. Complete the consent page.

ChatGPT requires the `iss` parameter on the redirect (RFC 9207), which UAEGTM sends.

**Not promised for any plan until a real connection succeeds.**

## Admin and customer screens
- **Admin → MCP** has four tabs:
  - Overview: status, URL, active connections, calls, errors, recent activity.
  - Connections: customer, workspace, client, verified domain, access, dates, calls, revoke with a reason.
  - Usage: by type, tool and workspace over 7 days.
  - Configuration: on/off, return-values switch, allowed tools, limits, environment note.
- **Settings → Integrations → AI assistants (MCP):**
  - the server URL and Claude/ChatGPT steps;
  - members see their own connections; owners see everyone's;
  - Disconnect.
  - When MCP is off it says "not available"; there are no fake connect buttons.

## Tests
- Unit tests: `src/lib/mcp/*.test.ts` (settings, routing, scopes, client kinds, hand-off, consent errors, consent decisions, revocation, usage, gate).
- Browser end to end: `e2e/mcp.spec.ts`. It uses the official MCP client SDK against the local Worker:
  - discovery, DCR and its validation, PKCE consent, the token exchange and `iss`;
  - 16 tools, paging, unknown filter values, malformed arguments, isolation from another workspace;
  - a paid reveal (preview free, one charge, a retry doesn't charge, the value is withheld) and an export by reference;
  - tool switch, rate limit, scopes, restriction;
  - customer and admin revocation, refresh-token rotation and refusal after revocation;
  - MCP off.
- Synthetic data only.

## Known limits
- The per-connection rate limit is a KV counter, so it's approximate under heavy parallel load. Searches also pass the existing strict per-workspace limiter.
- The SDK checks arguments against each tool's schema before UAEGTM's code runs. Such malformed calls get the SDK's error text and aren't counted in `mcp_tool_calls`.
- Local-business contact reveals aren't offered through MCP. Person email and phone are, as approved.
