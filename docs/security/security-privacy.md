# Security & privacy

Status: requirements **Confirmed**.

## Reviews
- [2026-12-13 — Phase 1B](review-2026-12-13.md): findings fixed, open items with owners (Turnstile rotation before launch).

## Access
- Roles: platform admin (UAEGTM staff) separate from workspace roles (owner/admin/member).
- Every data access is authorized server-side and scoped to the workspace.
- Admin panel behind strong auth (Cloudflare Access is an option for staff-only routes).

## Abuse & extraction protection
- Rate limits per user/workspace/IP (KV/Durable Objects).
- Export limits per plan; exports run as background jobs with an audit trail.
- Masked contact fields until unlocked; every unlock/export logged (user, workspace, record IDs, time).
- Canary records to detect bulk extraction and resale.
- Turnstile on all public forms (sign-up, privacy requests, contact).

## Privacy
- Laws in scope: UAE PDPL (Federal Decree-Law 45/2021), DIFC DP Law (5/2020), ADGM DP Regulations (2021); GDPR if EU residents' data is processed. PDPL executive regulations were reported as not yet issued as of mid-2026 (checked 2026-12-12). Build as if fully enforced.
- Privacy/removal request flow: public form → identity check → suppression entry → removal from published data → confirmation email.
- Suppression is checked on import, search, unlock and export.
- No special-category data (religion, health, nationality used for targeting…).
- Provenance per record (source, collected_at, usage permission).

## Secrets
Worker secrets only. Never in the repo, chat, logs or API responses. Rotate a secret if it is exposed.

## Logging
IDs only, never full personal records or secrets.
