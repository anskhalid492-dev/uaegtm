# System email inventory

**Status:** Proposed (C-140), on staging. This covers every email UAEGTM sends or could send.

- **Code:** the registry is in `src/lib/email/templates.ts`, the design in `render.ts`, sending in `send.ts`, and content storage in `store.ts`.
- **Admin:** Admin → Communications → System emails (`/admin/system-emails`).

## How sending works

1. **The event happens on the server.** Examples: Better Auth asks for a sign-in link, an invitation is created, or the 15-minute notifications job sees a workspace event, a paid order, a refund or a dispute.
2. **`sendSystem()` loads the published content.** If no admin has edited the email, it uses the coded defaults. An optional email that has been switched off is logged as `disabled` and not sent.
3. **Every required variable must have a value.** If one is missing, nothing is sent and the log records `failed` with the missing names.
4. **Recipient rules:** production emails everyone. Staging and previews email only `ADMIN_EMAILS` and `EMAIL_TEST_RECIPIENTS`. Local end-to-end runs put sign-in and invitation links in a KV outbox.
5. **Each event sends only once.** It claims a dedupe key in `email_log`, so a replay never sends twice. A failed send gives its key back, so the event can try again.
6. **Resend is called with retries:** up to three tries on a rate limit, a server error or a network error.
7. **The log records:** the template, a masked address (`s***@example.com`), the status, the number of tries and the provider message id. Links, tokens and message bodies are never stored.
8. **A failed email never reverses anything.** Payments, credits, workspace changes and exports are already committed before any email is sent.

## Inventory

`R` marks a required email: it can't be switched off. `O` marks an optional one: it is controlled by the workspace's notification preferences, and an admin can switch it off.

| Email | Category | Trigger (backend event) | Recipient | Type | Status | Template | CTA | Tested |
|---|---|---|---|---|---|---|---|---|
| Sign-in link | Account | Better Auth `sendMagicLink` | Person signing in | R | Implemented | `auth.magic_link` | Sign in to UAEGTM | Yes (unit, e2e outbox) |
| Private beta invitation | Account | Admin invitation without a workspace | Invitee | R | Implemented | `auth.beta_invitation` | Accept invitation | Yes (unit) |
| Workspace invitation | Workspace | `inviteToWorkspace` → `sendInvitationEmail` | Invitee | R | Implemented | `workspace.invitation` | Accept invitation | Yes (unit, e2e outbox) |
| Team change | Workspace | `workspace_events`: invitation accepted, member left or removed, role changed, ownership transferred | Owners and admins, except the actor | O (`notify_team`) | Implemented | `workspace.team_change` | View team | Yes (unit) |
| Workspace restricted | Workspace | `workspace.restricted` event | Owners | R | Implemented | `workspace.restricted` | Contact support | Yes (render) |
| Restriction lifted | Workspace | `workspace.restriction_lifted` event | Owners | R | Implemented | `workspace.restriction_lifted` | Open UAEGTM | Yes (render) |
| Workspace suspended | Workspace | `workspace.suspended` event | Owners | R | Implemented | `workspace.suspended` | Contact us | Yes (unit) |
| Workspace reactivated | Workspace | `workspace.reactivated` event | Owners | R | Implemented | `workspace.reactivated` | Open UAEGTM | Yes (unit) |
| Workspace spending limit | Workspace | Usage at 80% or 100% of the monthly limit | Owners and admins | O (`notify_spending`) | Implemented | `workspace.spending_limit` | Review spending limits | Yes (D1 test) |
| Member spending limit | Workspace | Member usage at 80% or 100% | Owners, admins and the member | O (`notify_spending`) | Implemented | `workspace.member_limit` | Review allowances | Yes (D1 test) |
| Low credit balance | Credits | Available credits below the threshold (once per UAE day) | Owners and admins | O (`notify_low_credits`) | Implemented | `credits.low_balance` | View credits | Yes (unit) |
| Credits purchased | Credits | `billing_orders` paid (after provider verification) | Owners and admins | O (`notify_purchases`) | Implemented | `credits.purchased` | View credits | Yes (render) |
| Credits expiring soon | Credits | A lot with credits left expires within 7 days (once per lot) | Owners and admins | O (`notify_low_credits`) | Implemented | `credits.expiring_soon` | View credits | Yes (unit) |
| Refund issued | Billing | `billing_refunds` succeeded | Owners | R | Implemented | `billing.refund_completed` | View billing | Yes (render) |
| Payment dispute opened | Billing | `billing_disputes` created (spending blocked) | Owners | R | Implemented | `billing.dispute_opened` | Contact support | Yes (render) |
| New support request | Support | `createTicket` | Contact address | R | Implemented | `support.request_received` | Open the request | Yes (unit) |
| Customer replied | Support | Customer reply | Contact address | R | Implemented | `support.customer_replied` | Open the request | Yes (unit) |
| Support replied | Support | Admin reply | Requester | R | Implemented | `support.team_replied` | Read the reply | Yes (unit) |
| Contact form received | Support | `/api/contact` accepted (form = contact) | Sender | R | Implemented | `contact.acknowledgement` | Visit the Help Center | Yes (render) |
| Privacy request received | Support | `/api/contact` accepted (form = removal) | Sender | R | Implemented | `privacy.acknowledgement` | How removal works | Yes (render) |
| Backup alerts | Admin | Backup workflow failure | `ADMIN_EMAILS` | Internal | Implemented (internal, not in the editor) | `src/workflows/backup-workflow.ts` | — | Existing tests |
| Welcome email | Account | — | — | — | **Planned**: no "account created" hook is wired yet. The sign-in link already confirms the address | — | — | — |
| Email verification | Account | — | — | — | **Unsupported**: the sign-in link is the verification | — | — | — |
| Password reset | Account | — | — | — | **Unsupported**: UAEGTM has no passwords | — | — | — |
| New sign-in or new device | Security | — | — | — | **Planned**: needs a device or sign-in history signal first | — | — | — |
| Account deletion or email change | Account | — | — | — | **Unsupported**: neither flow exists. Requests go through Data Removal | — | — | — |
| Invitation reminder | Workspace | — | — | — | **Unsupported**: no reminder schedule exists | — | — | — |
| Credits exhausted, credits expired | Credits | — | — | — | **Planned**: the low balance and expiring emails cover the need today | — | — | — |
| Trial started, ending or expired | Credits | — | — | — | **Planned**: trials are switched off | — | — | — |
| Payment failed or pending | Billing | — | — | — | **Planned**: failed checkouts are shown at checkout. No customer event exists yet | — | — | — |
| Refund declined, dispute resolved | Billing | — | — | — | **Planned**: review outcomes aren't customer events yet | — | — | — |
| Export completed or failed | Exports | — | — | — | **Unsupported**: CSV exports stream to the browser straight away | — | — | — |
| Google Sheets delivery completed or failed | Exports | Queue delivery result | — | — | **Planned**: the queue has the result. The email isn't wired yet | — | — | — |
| Habibi research completed | AI | — | — | — | **Unsupported**: research runs while the customer waits | — | — | — |
| Monthly usage summary | Credits | — | — | — | **Planned**: needs a monthly schedule and a preference | — | — | — |

## Variables

The variables each template can use, with their labels and sample values, are listed with the template in `templates.ts`. The editor shows them as chips.

- **Required variables** must have a value, or the email isn't sent.
- **Optional variables** remove the summary row or paragraph they appear in when they are empty.
- **Link variables** must be `https://` URLs built by the server. Examples: `login_url`, `invitation_url`, `ticket_url`.

## Sender and DNS checklist

| Item | Status |
|---|---|
| From address `UAEGTM <noreply@send.uaegtm.com>` (Resend, region eu-west-1) | In use since 2026-12-13 |
| Reply-To `hello@uaegtm.com` (Hostinger mailbox) | In use. Reply test passed 2026-12-14 |
| SPF, DKIM and DMARC for `send.uaegtm.com` | Set up when the Resend domain was verified. **Re-check in Resend → Domains before production** (it can't be read from this workspace) |
| Root domain `uaegtm.com` DMARC `p=reject` | Keep. Never send app mail as the root domain |
| Separate senders for billing, support and privacy | Not configured. One sender is used, with Reply-To going to the team mailbox |
| Bounce and complaint tracking | Not connected: needs a Resend webhook endpoint and secret (a later step) |
