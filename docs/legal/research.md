# Legal pages: research notes

**Status:** Draft (C-138, proposed). Researched from the repository on 2026-12-25. The checklist of open items is in [launch-checklist.md](launch-checklist.md).

These notes record what UAEGTM actually does today, so the eight public pages (`/privacy-policy`, `/data-removal`, `/terms`, `/refunds`, `/legal/gdpr`, `/legal/ccpa`, `/legal/can-spam`, `/contact`) describe real behaviour only.

## Company and contact

| Item | Finding | Source |
|---|---|---|
| Brand and domains | UAEGTM. Website `uaegtm.com`, customer app `app.uaegtm.com`, admin panel `admin.uaegtm.com` | CLAUDE.md, C-96 |
| Legal entity, licence, registered address | **Not recorded anywhere.** L1 (company jurisdiction: mainland emirate, DIFC, ADGM, other free zone or outside the UAE) is still open | register O-09 |
| Contact address | `hello@uaegtm.com`, which serves support and privacy alike. It is an app setting (`contact_email`), editable in Admin → General settings, and the mailbox is hosted on Hostinger Mail | C-44, `src/lib/settings/contact.ts` |
| Phone, WhatsApp, office, social profiles | None recorded | — |
| Previous legal pages | None. `/faq` and `/faqs` redirect to the Help Center | `next.config` |

## Data the service handles

| Category | What it is | Where it lives | Notes |
|---|---|---|---|
| Account | Name, email address, sign-in sessions (magic link or Google) | Core D1 (Better Auth) | Sessions last 30 days (`SESSION_TTL_SECONDS`). Cookies are session cookies only |
| Workspace | Workspace name, members, roles, invitations, spending limits, events | Core D1 | Owners can delete a workspace (`deleteWorkspace`): its status becomes `deleted` and pending invitations are revoked. Rows are not purged automatically |
| Product activity | Saved lists, saved searches, leads and notes, Habibi research, reveals (unlocks), exports (record ids for 7 days), credit ledger, usage | Core D1 | Exports are never stored as files; only audit metadata is kept (C-56) |
| B2B data | Companies and professionals, with contact points and observation dates | B2B and identity D1 databases, with provenance in private R2 | **Synthetic data only until L3.** Real contact data isn't processed |
| Local businesses | Name, category, emirate, area, channels, rating and review counts as stated by the source | Local D1 | The same L3 rule applies |
| Payments | Orders, payments, refunds, disputes, provider ids and amounts. No card data | Core D1 | Stripe runs in test mode only. Webhook payloads aren't stored (B7) |
| Support | Tickets, messages and attachments | Core D1 and private R2 | C-94 |
| Privacy | Suppression registry, holding identifiers only as HMAC hashes, with an R2 journal | Core D1 and R2 | 2.6a is in production. **2.6b (public request intake with references and verification) isn't built** |
| Website | No analytics script and no advertising cookies. The site uses localStorage for interface preferences in the app and admin only | Code search | Turnstile runs on the sign-in, admin and (now) contact forms |
| Backups | SQL exports of core, B2B and local to R2 at 02:00 UAE time. Production keeps daily backups for 14 days; staging keeps monthly backups for 62 days | C-95, C-52 | Removals survive restores through the journal replay (ADR-0008) |

## Providers (processors and sub-processors)

| Provider | What it does |
|---|---|
| Cloudflare | Hosting (Workers), databases (D1), files (R2, EU jurisdiction), KV, queues, Turnstile |
| Resend | Sign-in links and notifications sent from `send.uaegtm.com` (region `eu-west-1`) |
| Hostinger Mail | The mailbox at `hello@uaegtm.com` |
| Stripe | Card payments (test mode). Dodo Payments is planned |
| Google | Google sign-in, and Google Sheets exports if the customer connects them (scopes `drive.file openid email`) |
| OpenAI or Google Gemini | Habibi, which receives the customer's message, recent turns, current filters and the allowed values. It never receives records or contact values |
| Slack | Workspace alerts, if a customer connects Slack |
| MCP clients (Claude, ChatGPT) | Chosen and connected by the customer. Revealed values are returned to them only when an admin switch is on, and it stays off until L3 |

C-73 says customers are never told which AI provider Habibi uses. The privacy policy therefore describes "an AI model provider" without naming it. Whether the policy must name it as a sub-processor is part of L3.

## Billing and refunds

These come from C-59 and `src/lib/billing/core.ts`.

- **Purchases:** one-time credit packs, with no subscriptions. Each purchase is its own lot with its own expiry. On staging the expiry is 12 calendar months; production is unchanged until approved (C-127).
- **Refunds:**
  - A refund confirmed by the payment provider opens an admin review.
  - Credits are taken back only when an admin approves it.
  - Partial refunds take back credits in proportion, rounded down across the total.
- **Disputes:**
  - A dispute blocks spending in the workspace at once. Credits don't move.
  - A lost dispute opens a review for a take-back.
  - A won dispute needs a review before the block is cleared.
  - A take-back doesn't clear the block.
- **Refund eligibility:** there is no approved customer refund policy (B6). The page describes the process and promises no outcome.

## Pricing shown on the pages

The Terms and the Refund Policy read packs, reveal costs, expiry and the trial from the database, through the same loader as `/pricing`. Figures are never typed into the pages.

## Contact and removal forms

- **Contact form:** `POST /api/contact`. It validates the fields, is same-origin only, checks Turnstile and applies a KV hourly cap. It then emails the contact address through Resend, with Reply-To set to the sender. Nothing is stored in the database.
- **Outside production:** emails are skipped, so the form says it couldn't send and shows the address instead. It never shows a false success.
- **Removal page:** it uses the same endpoint, with a request-type field. A successful request has no reference number, because 2.6b doesn't exist yet.
