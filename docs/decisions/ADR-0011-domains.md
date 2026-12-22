# ADR-0011: Separate domains for the website, customer app and admin

- **Status:** Confirmed (founder, C-96, 2026-12-22). Code on staging; production after a release approved with "approve the merge".
- **Date:** 2026-12-22

## Problem

Production serves everything from `uaegtm.com`: the public website, the customer app (`/app`, `/sign-in`) and the admin panel (`/admin`). The founder wants the website and the product to feel like two experiences, with the admin panel on its own address.

## Decision

| Address | Serves |
|---|---|
| `uaegtm.com` (and `www`) | Public website only |
| `app.uaegtm.com` | Customer app: `/app`, `/sign-in`, `/onboarding`, `/invite`, `/oauth/*`, `/api/app/*`, `/api/auth/*`, `/api/integrations/*`, MCP (`/mcp`, `/oauth/token`, `/oauth/register`, `/.well-known/oauth-*`) |
| `admin.uaegtm.com` | Admin panel: `/admin`, `/api/admin/*` |
| Staging `uaegtm-staging.uaegtm.workers.dev` | Everything on one address, as before (`workers.dev` has no sub-addresses) |

- **One Worker**, routed by address in `worker.ts` (`src/lib/hosts.ts`), before Next.js. No second deployment, no new paid service.
- Three variables say where each part lives: `PUBLIC_SITE_URL`, `PUBLIC_APP_URL`, `PUBLIC_ADMIN_URL`. The split is **on only when all three are set and all three addresses differ**; staging and previews keep one address with no routing.
- A page opened on the wrong address is sent to the right one with a permanent redirect (path and query kept), e.g. `uaegtm.com/admin` → `admin.uaegtm.com/admin`, `uaegtm.com/sign-in` → `app.uaegtm.com/sign-in`. `app.uaegtm.com/` goes to `/app`, `admin.uaegtm.com/` to `/admin`. Anything other than GET/HEAD on the wrong address is refused (421), never redirected, so a form can't be replayed against another address.
- Served on every address: Next.js assets (`/_next/*`), public files (brand, flags, icons), `/api/health` and payment-provider webhooks (`/api/billing/webhooks/*`), so a webhook registered with the old address keeps working.
- Unknown addresses (e.g. `www`) are treated like the website.
- App and admin addresses always send `X-Robots-Tag: noindex, nofollow`.

## What follows from it

- **Sessions stay separate.** Customer sessions are cookies of `app.uaegtm.com` only (Better Auth `baseURL` = `PUBLIC_APP_URL`); the admin `__Host-` cookie belongs to `admin.uaegtm.com` only. No cookie is shared with the website or between app and admin.
- **Links** in emails, billing return URLs, MCP OAuth (issuer and consent), Google Sheets callbacks and support notifications already use `PUBLIC_APP_URL` / `PUBLIC_ADMIN_URL`; changing the variables moves them.
- **Turnstile** accepts answers from the website, app and admin addresses only (derived from the three variables, not hardcoded). The production widget must list `app.uaegtm.com` and `admin.uaegtm.com` before the release.
- **Google sign-in** (if its production client is set): the redirect URI `https://app.uaegtm.com/api/auth/callback/google` must be added in Google Cloud before the release.
- Same-origin checks keep comparing the request with its own address, so each address only accepts its own forms.

## Release order (production)

1. Add custom domains `app.uaegtm.com` and `admin.uaegtm.com` to the production Worker `uaegtm` (Workers → `uaegtm` → Domains). Harmless before the code: they serve the same Worker.
2. Add both hostnames to the production Turnstile widget.
3. Google sign-in redirect URI, if Google sign-in is configured.
4. Merge to `main` ("approve the merge"). Verify the three addresses, the redirects, admin sign-in on `admin.uaegtm.com`, and `/api/health` on each.
5. Rollback: dashboard rollback to the previous version restores the single address; the extra custom domains do no harm.

## Alternatives considered

- **Separate Workers per address:** two builds, duplicated bindings and secrets, harder rollbacks. Rejected: no benefit at this size.
- **Cloudflare redirect rules only:** would split the URLs but not sessions, Turnstile, email links or OAuth. Rejected.
- **`app.` subdomain for staging** (e.g. a staging custom domain): possible later with `staging.uaegtm.com` names; not needed now (founder: current staging address is fine).
