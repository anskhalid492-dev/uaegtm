# ADR-0001: Production admin sign-in with password + authenticator

Status: **Confirmed** (founder, 2026-12-12)

## Context
Production admin was protected by Cloudflare Access (self-hosted app on `uaegtm.com/admin`). Access kept refusing `support@munchreach.com` even though the policy allowed exactly that email, and one-time PIN emails never arrived. The policy tester also reported the user as blocked. The cause wasn't found after a long debugging session. Staging, using Worker-level Access, works.

## Decision
Production uses our own sign-in: **email + password + 6-digit authenticator code** (TOTP, RFC 6238; works with Authy and similar apps). Staging and previews keep Cloudflare Access. `ADMIN_AUTH_MODE` selects the mode per environment.

## Design
- Password: PBKDF2-SHA256, 100,000 iterations (the Workers maximum), random salt. Hashed in the browser on `/admin/setup`; the password is never sent or stored.
- Authenticator: 160-bit secret, ±1 step clock tolerance, a code can't be reused.
- Session: HMAC-SHA256-signed cookie `__Host-uaegtm_admin` (HttpOnly, Secure, SameSite=Strict), 12 hours. Changing the password or authenticator key, or rotating `ADMIN_SESSION_SECRET`, signs everyone out.
- Abuse limits (KV): 5 failures per IP or 50 in total per 15 minutes → locked. Turnstile on the form. Same-origin check on every state-changing admin request.
- `/admin/setup` exists only while the secrets are missing; it generates values in the browser and saves nothing.
- Login attempts are logged (result + IP only) to Workers logs. They move to the D1 admin audit log in 1B.2.

## Trade-offs
- We now own the security of the production admin login instead of Cloudflare. Mitigated by the design above and unit tests.
- The total-failure limit lets an attacker pause admin sign-in for 15 minutes. Accepted.
- Single admin only (exactly one `ADMIN_EMAILS` entry). Multiple admins need per-user credentials in D1, planned with Phase 2 accounts.
- Lost phone = locked out until the founder runs setup again (delete the three secrets → `/admin/setup` → add new ones). Keep Authy's backup enabled.
