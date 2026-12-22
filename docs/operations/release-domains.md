# Release checklist: separate addresses (C-96)

- **Status:** Draft. Code on staging; production waits for "approve the merge".
- Decision: [ADR-0011](../decisions/ADR-0011-domains.md)

Production today serves everything on `uaegtm.com`. After this release: `uaegtm.com` = website, `app.uaegtm.com` = customer app, `admin.uaegtm.com` = admin. Customer sign-in is closed in production, so no customer is signed out by the move. The founder signs in to admin again once, at `admin.uaegtm.com/admin/login` (the admin cookie belongs to one address).

## Before the merge (order matters: the addresses must work before the code redirects to them)

1. ✅ **Done 2026-12-22.** Both answer with production `af707f4` (`/api/health`). **Custom domains.** Cloudflare → Workers & Pages → `uaegtm` → Settings → Domains & Routes → Add → Custom domain: `app.uaegtm.com`, then `admin.uaegtm.com`. Cloudflare creates the DNS records and certificates. Check both open the current site (`/api/health` shows the current commit).
2. ✅ **No change needed (checked 2026-12-22).** The widget `uaegtm` lists `uaegtm.com`, and a listed hostname also covers all its subdomains ([Cloudflare docs](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/), checked 2026-12-22). Our server still accepts only the address that served each form.
3. **Google sign-in:** not needed now, because the production Worker has no Google client variables (checked 2026-12-22). When Google sign-in is added later: Google Cloud → the production OAuth client → add redirect URI `https://app.uaegtm.com/api/auth/callback/google` and origin `https://app.uaegtm.com`. Keep the old ones until the release is verified.
4. **Stripe (test mode):** nothing required. Webhooks are served on every address, so an endpoint registered at `uaegtm.com/api/billing/webhooks/stripe` keeps working.

## Merge

5. "approve the merge" → fast-forward `main`. Workers Builds deploys.

## Verify (read-only)

6. `/api/health` on all three addresses shows the new commit.
7. `uaegtm.com/admin` → `admin.uaegtm.com/admin`; `uaegtm.com/sign-in` → `app.uaegtm.com/sign-in` ("Sign-in isn't open yet"); `app.uaegtm.com/` → `/app`; `admin.uaegtm.com/` → `/admin`.
8. Founder signs in at `admin.uaegtm.com/admin/login`; System health all green; smoke-check the admin pages.
9. `app.uaegtm.com` and `admin.uaegtm.com` responses carry `X-Robots-Tag: noindex, nofollow`.

## Rollback

Dashboard rollback of Worker `uaegtm` to the previous version: everything is on `uaegtm.com` again. The extra custom domains do no harm and can stay.
