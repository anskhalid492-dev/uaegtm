# Secrets, variables & bindings: review

Status: reviewed 2026-12-12. Values are never written here, only names and where they live.

## Runtime secrets (Worker → Settings → Variables and Secrets → type **Secret**)
| Name | Production `uaegtm` | Staging `uaegtm-staging` | Notes |
|---|---|---|---|
| `TURNSTILE_SECRET_KEY` | ✅ set (real widget secret) | n/a: public test secret is a plain var | ⚠️ The production value was pasted in chat on 2026-12-11. **Rotate before production launch** (Phase 4 checklist) |
| `PRIVACY_HASH_KEY_1` (then `_2`, … on rotation) | ✅ set 2026-12-14 (own value) | ✅ set 2026-12-14 (own value) | Suppression hashing key (ADR-0008). 32 random bytes, base64, generated in the browser on Admin → System health. Never delete an old version. Missing = imports and privacy checks refuse to run |
| `PRIVACY_DEDUP_KEY_1` (then `_2`…) | not needed until Phase 3 | ✅ set 2026-12-14 | Contact de-duplication key (ADR-0009): HMAC of each email/phone in the identity DB. Separate from the suppression key. 32 random bytes, base64, generated on Admin → System health. Never delete an old version |
| `PRIVACY_ENC_KEY_1` (then `_2`…) | not needed until Phase 3 | ✅ set 2026-12-14 | Contact encryption key (ADR-0009): AES-256-GCM for contact values in the identity DB. Exactly 32 bytes, base64, generated on Admin → System health. Never delete an old version (old values can't be read without it) |
| `AI_CONFIG_KEY_1` (then `_2`…) | not set (Habibi off) | ❌ not set yet | Encrypts the OpenAI / Gemini API keys that admins enter in Admin → AI integrations (C-70). AES-256-GCM, exactly 32 bytes, base64; generate it on that page (created in the browser, never sent to the app). Without it, keys can't be saved and Habibi stays off. Never delete an old version while keys use it; rotating = add `_2`, then re-enter the provider keys |
| `CF_ANALYTICS_TOKEN` | not set (staging only) | ✅ set 2026-12-15, **expires 2027-12-15** (renew before) | Account API token `uaegtm-staging-analytics-read`, **Account Analytics: Read only**, entire account, no IP filter (C-50). Read by `src/lib/usage/` for the usage panel and the benchmark guard; never returned to the browser or logged. Staging secret only |
| `BILLING_CYCLE_DAY` (variable) | — | ✅ `12` on staging and previews (next bill 2027-01-12) | Day of the month the Cloudflare billing period starts (1–28). Without it the usage reader counts the last 31 days (can only overstate) |
| `ADMIN_PASSWORD_HASH` | set by founder via `/admin/setup` | n/a (Access mode) | PBKDF2-SHA256 hash; the password itself is never stored |
| `ADMIN_TOTP_SECRET` | set by founder via `/admin/setup` | n/a | Authenticator key (base32). Also in the founder's Authy |
| `ADMIN_SESSION_SECRET` | set by founder via `/admin/setup` | n/a | Signs session cookies. Rotating it signs everyone out |
| `RESEND_API_KEY` | ✅ set (sending access, `send.uaegtm.com`) | ✅ own key `uaegtm-staging`, set 2026-12-13 (sign-in links to `ADMIN_EMAILS` only) | |
| `BETTER_AUTH_SECRET` | ⬜ at launch | ✅ set 2026-12-13 | Customer sign-in (C-38). 48+ random characters, different per environment. Rotating it signs every customer out |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | ⬜ at launch (own client) | ⬜ in progress | One Google OAuth client per environment, type **Secret** for both (a Text var is wiped on deploy). Redirect URI `<PUBLIC_APP_URL>/api/auth/callback/google`. Without them the Google button is hidden |
| `GOOGLE_SHEETS_CLIENT_ID` / `GOOGLE_SHEETS_CLIENT_SECRET` | ⬜ not before founder approval (own client) | ⬜ waiting for the founder (C-91) | Google Sheets exports. A **separate** OAuth client from customer sign-in, one per environment, both type **Secret**. Redirect URI `<PUBLIC_APP_URL>/api/integrations/google-sheets/callback`. Refresh tokens are encrypted with `AI_CONFIG_KEY_n`, so that secret must be set too. Without them Admin → Google Sheets shows "Not set" and nothing can connect. See [google-sheets](google-sheets.md) |
| `EMAIL_TEST_RECIPIENTS` | — (never used) | optional | Staging only: extra comma-separated addresses that may receive sign-in emails, besides `ADMIN_EMAILS`. A Secret so personal addresses stay out of the repo |
| `CF_API_TOKEN` | ✅ set 2026-12-13 | ✅ set 2026-12-13 | User API token `uaegtm-backup`, **UAEGTM account, D1 Edit only**, no expiry. ⚠️ Value pasted in chat 2026-12-13, not rolled: roll before launch. Used only by the backup Workflow. Rotate yearly. See [backups](backup-and-rollback.md) |

## Plain variables (`wrangler.jsonc` `vars`; public by design)
| Name | Production | Staging | Development (previews) |
|---|---|---|---|
| `APP_ENV` | `production` | `staging` | `development` |
| `TURNSTILE_SITE_KEY` | `0x4AAAAAAGrAzO0MEKggy6Jf` | `1x00000000000000000000AA` (test) | test |
| `TURNSTILE_SECRET_KEY` | (secret, see above) | `1x0000000000000000000000000000000AA` (Cloudflare's public always-pass test secret) | test |
| `ACCESS_TEAM_DOMAIN` | `uaegtm.cloudflareaccess.com` | same | same |
| `ACCESS_AUD` | `b62ca9b4…` (production Access app) | `107a4452…` (Worker Access) | same as staging |
| `ADMIN_EMAILS` | `support@munchreach.com` | same | same |
| `ADMIN_AUTH_MODE` | `password` | `access` | `access` |
| `PUBLIC_APP_URL` | `https://uaegtm.com` | `https://uaegtm-staging.uaegtm.workers.dev` | — (previews use their own address) |
| `D1_DATABASE_IDS` | core/b2b/local IDs | staging IDs | dev IDs |
| `PUBLIC_ADMIN_URL` | `https://uaegtm.com` | `https://uaegtm-staging.uaegtm.workers.dev` | — |
| `CF_ACCOUNT_ID` | `4d98f031…` (UAEGTM) | same | — (backups not used in previews) |
| `RESTORE_DRILL_DB_ID` | `d8bf3022-…` (`uaegtm-restore-drill-db`) | `aa2cf6e2-…` (`uaegtm-staging-restore-drill-db`) | — |

## Build variables (Worker → Settings → Build → Build variables; build-time only)
| Name | Production | Staging (production trigger) | Staging (previews trigger) |
|---|---|---|---|
| `DEPLOY_TARGET` | `production` | `staging` | `staging` |

## Bindings
See the table in [environments.md](../architecture/environments.md). Audited 2026-12-12 with `wrangler deploy --dry-run` for production and staging: each environment binds only its own resources.

`OAUTH_KV` (C-90, 2026-12-20): a second binding to **each environment's own existing KV namespace** (production `uaegtm-kv`, staging and previews their own), used only by the MCP OAuth library (clients, grants, token hashes under its own key prefixes). No new namespace and no new secret: the MCP server needs none.

## Rules
- Secrets only in Worker secrets. Never in the repo, chat, logs or API responses.
- Wrangler deploys keep dashboard secrets, but **overwrite dashboard plain vars** with `wrangler.jsonc`. Put plain vars in the config only.
- New secrets: add them to `.env.example` (name only) and to this table.

## Checks to do on the dashboard (privacy, ADR-0008 §8.1)
- R2 → `uaegtm-files` and `uaegtm-staging-files` → Settings: **Public access** off, **r2.dev subdomain** disabled, no custom domain. The suppression journal (`privacy/`) and backups must never be reachable by URL.
- Account → Members: only the founder, with two-factor authentication.

## Phase 3.2 benchmark databases (staging only, temporary)
| Binding | Database | ID | Notes |
|---|---|---|---|
| `BENCH_LOCAL_DB` | `uaegtm-staging-bench-local-db` (EU) | `3b91d1f6-6688-426b-a385-2d92614e40f1` | Synthetic benchmark data only (C-50). Delete after the benchmark report |
| `BENCH_IDENTITY_DB` | `uaegtm-staging-bench-identity-db` (EU) | `9c0a0c61-5623-4a1f-8236-28f42914674b` | Same |
