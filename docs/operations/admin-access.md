# Admin access

Status: **Confirmed** (2026-12-12) · Code: `src/lib/admin/auth/*`, `src/lib/admin/access.ts`, `src/lib/admin/guard.ts` · Decision: [ADR-0001](../decisions/ADR-0001-production-admin-sign-in.md)

| Environment | `ADMIN_AUTH_MODE` | How you sign in |
|---|---|---|
| Production | `password` | `admin.uaegtm.com/admin/login` (C-96; `uaegtm.com/admin…` redirects there): email + password + authenticator code |
| Staging + previews | `access` | Cloudflare Access (below) |

## Production: password + authenticator

### First-time setup (or after a lost phone)
1. Open `admin.uaegtm.com/admin/setup` (only works while the three secrets below are missing).
2. Click **Create authenticator key**, scan the QR code with Authy, and check a code.
3. Choose a password (12+ characters). It's hashed in your browser.
4. Add the three values on the `uaegtm` Worker with type **Secret**, not Text: `ADMIN_TOTP_SECRET`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`. **Every deploy deletes Text variables that aren't in `wrangler.jsonc`**; Secrets survive. (Learned 2026-12-12: two setups were lost this way.) Never paste the values anywhere else.
5. Sign in at `admin.uaegtm.com/admin/login`. The setup page now returns 404.

To reset: delete all three secrets, then repeat. Everyone is signed out.

### Protections
- Fails closed: missing or malformed secrets → admin locked (pages say so; APIs return 503).
- Signed 12-hour session cookie (`__Host-`, HttpOnly, Secure, SameSite=Strict); "Sign out" in the top bar.
- 5 failed attempts per IP, or 50 in total, within 15 minutes → sign-in locked for 15 minutes.
- Turnstile on the sign-in form; state-changing admin requests must come from the same origin.
- Authenticator codes can't be reused. Sign-in attempts are logged (result + IP).

## Staging and previews: Cloudflare Access

### Two layers (both required)
1. **Cloudflare Access at the edge** keeps strangers from ever reaching the Worker.
2. **Verification in our code**, on every admin page and every `/api/admin/*` route:
   - verifies the signed `Cf-Access-Jwt-Assertion` JWT (RS256) against `https://<team>/cdn-cgi/access/certs`;
   - checks the issuer (`https://uaegtm.cloudflareaccess.com`), the audience (the Access application's AUD tag) and the expiry;
   - checks the email against `ADMIN_EMAILS`;
   - **fails closed**: missing config → locked (pages show "isn't set up"; API 503); missing/invalid token → 403; wrong email → 403 (the page shows the signed-in email to that person only).

### Access applications
| | Access application | Protects | Login methods | AUD (`ACCESS_AUD`) |
|---|---|---|---|---|
| Production (**deleted** 2026-12-12, C-29) | Was the self-hosted `uaegtm.com` app on `/admin` and `/api/admin`. Never recreate it: it would block `/admin/login` and the sign-in API | — | — | — |
| Staging + dev previews | Worker Access on `uaegtm-staging`, scope **All traffic** | Entire staging URL and all preview URLs | Cloudflare account members | `107a4452…0b983` |

Team domain: `uaegtm.cloudflareaccess.com` (renamed from the generated `red-limit-da94` on 2026-12-12).
Admin emails: `support@munchreach.com` (the Cloudflare account login). Changed 2026-12-12: the founder chose a single admin.

### Adding or removing an admin (staging)
1. Update the Access policy (Zero Trust → Access → Applications → app → Policies).
2. Update `ADMIN_EMAILS` in `wrangler.jsonc` for the same environment, then push. **Both** must allow the person.

### Verifying identity
Signed-in users can open `https://<host>/cdn-cgi/access/get-identity` to see the email Access sends.

## Notes
- Detailed health checks are admin-only: Admin → System health (`POST /api/admin/health`). The public `/api/health` is read-only.
- Staging is private, so remote verification of staging uses an admin's browser (signed in), not anonymous fetches.
