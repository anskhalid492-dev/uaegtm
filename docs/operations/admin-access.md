# Admin access (Cloudflare Access)

Status: **Confirmed and live** (2026-12-12) · Code: `src/lib/admin/access.ts`, `src/lib/admin/guard.ts`

## Two layers (both required)
1. **Cloudflare Access at the edge** keeps strangers from ever reaching the Worker.
2. **Verification in our code**, on every admin page and every `/api/admin/*` route:
   - verifies the signed `Cf-Access-Jwt-Assertion` JWT (RS256) against `https://<team>/cdn-cgi/access/certs`;
   - checks the issuer (`https://uaegtm.cloudflareaccess.com`), the audience (the Access application's AUD tag) and the expiry;
   - checks the email against `ADMIN_EMAILS`;
   - **fails closed**: missing config → locked (pages show "isn't set up"; API 503); missing/invalid token → 403; wrong email → 403 (the page shows the signed-in email to that person only).

## Environments
| | Access application | Protects | Login methods | AUD (`ACCESS_AUD`) |
|---|---|---|---|---|
| Production | Self-hosted "UAEGTM Admin (production)" | `uaegtm.com` + `www.uaegtm.com`, paths `admin`, `api/admin` (rest of site public) | Cloudflare + One-time PIN | `b62ca9b4…dc658` |
| Staging + dev previews | Worker Access on `uaegtm-staging`, scope **All traffic** | Entire staging URL and all preview URLs | Cloudflare account members | `107a4452…0b983` |

Team domain: `uaegtm.cloudflareaccess.com` (renamed from the generated `red-limit-da94` on 2026-12-12).
Admin emails: `support@munchreach.com` (the Cloudflare account login). Changed 2026-12-12: the founder chose a single admin.

## Adding or removing an admin
1. Update the Access policy (Zero Trust → Access → Applications → app → Policies).
2. Update `ADMIN_EMAILS` in `wrangler.jsonc` for the same environment, then push. **Both** must allow the person.

## Verifying identity
Signed-in users can open `https://<host>/cdn-cgi/access/get-identity` to see the email Access sends.

## Notes
- Detailed health checks are admin-only: Admin → System health (`POST /api/admin/health`). The public `/api/health` is read-only.
- Staging is private, so remote verification of staging uses an admin's browser (signed in), not anonymous fetches.
