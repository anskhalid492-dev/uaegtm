# Google Sheets exports (C-91)

**Status:** Proposed (staging build, 2026-12-20). Off by default. Not in production.

Customers send an export to their **own** Google Drive instead of downloading a CSV. It is the same export (same quote, credits, limits, unlocks and 7-day free re-download); only the destination differs.

## How it works

| Part | Where |
|---|---|
| Connection per member + workspace | `google_connections` (core/0034). Refresh token AES-GCM encrypted (`AI_CONFIG_KEY_n`), never returned, shown or logged. Access tokens are never stored. |
| Scopes | `drive.file` (only spreadsheets UAEGTM creates or the member picks), `openid`, `email`. |
| Connect / pick / callback | `/api/integrations/google-sheets/{connect,pick,callback}`. State + PKCE in KV for 10 minutes, single use, bound to the member who started it. |
| Export | The normal export (`confirmExport`, format `google_sheets`). Before anything is charged, `preflight()` checks the switch, the member's own connection, and the chosen spreadsheet and sheet. The delivery row is committed in the same batch as the export row. |
| Delivery | Queue message `sheets.deliver`, leased, fixed ranges, `valueInputOption=RAW` (no formulas run). Suppression, restriction and switches are re-checked before every chunk of 250. Retries with backoff (up to 6 attempts); the 15-minute cron re-queues anything due. |
| Failure | Never charged again and never refunded automatically. The member can retry, or download the same export as CSV free for 7 days. An admin can refund in exceptional cases (reason, audited). |
| Admin | Admin → Google Sheets: switch (reason, audited), setup status, deliveries, refunds, connections. |

Never overwritten silently: "Replace a sheet" requires an explicit confirmation; "New sheet" refuses an existing name; "Add below" writes after the last row.

## Google Cloud setup (staging) — founder steps

Use a separate Google Cloud project/OAuth client for staging and for production. Don't reuse another project's.

1. Google Cloud Console → create a project (e.g. "UAEGTM staging").
2. APIs & Services → Library → enable **Google Sheets API** and **Google Drive API**.
3. APIs & Services → OAuth consent screen: External, app name UAEGTM, support email = the contact address, authorised domain `uaegtm.com`. Scopes: `.../auth/drive.file`, `openid`, `.../auth/userinfo.email`. While in **Testing**, add the test Google accounts as test users (Testing-mode authorizations expire after 7 days).
4. APIs & Services → Credentials → Create OAuth client ID → Web application. Authorised redirect URI: `https://uaegtm-staging.uaegtm.workers.dev/api/integrations/google-sheets/callback` (also shown on Admin → Google Sheets).
5. Cloudflare → Worker `uaegtm-staging` → Settings → Variables and Secrets: add secrets `GOOGLE_SHEETS_CLIENT_ID` and `GOOGLE_SHEETS_CLIENT_SECRET`. Never paste them in chat.
6. Admin → Google Sheets → switch on with a reason.

Then test: connect, export to a new spreadsheet, then pick an existing spreadsheet. The existing-spreadsheet option uses Google's redirect-based picker (`trigger_onepick`), which Google documents for desktop/mobile apps; whether it works for this web client is **unverified** until tested on staging. If it fails, stop and decide on the alternative with the founder (C-91).

## Local tests

Local e2e uses an in-memory fake Google (`src/lib/integrations/google/fake.ts`), only when `e2eLocal()` is true. No real Google account, token or network call.
