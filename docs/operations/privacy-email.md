# Privacy inbox: privacy@uaegtm.com (L2, ADR-0008)

Status: **Proposed setup**. Not done yet; inbound and outbound must both be tested before privacy requests count as complete.

## How it works
- **Inbound:** Cloudflare **Email Routing** (free, Cloudflare-first) receives mail for `privacy@uaegtm.com` and forwards it to a mailbox the founder reads. Nothing is stored at Cloudflare.
- **Outbound:** privacy emails from the app are sent by Resend from `privacy@send.uaegtm.com` (the already verified sending subdomain), with `Reply-To: privacy@uaegtm.com`, so replies arrive in the privacy inbox. We keep **not sending from the root domain**: no Resend verification of `uaegtm.com`, no change to the sending setup.
- Later, if useful, an Email Worker can log incoming privacy mail as requests. Not needed now.

## What changes in DNS (uaegtm.com zone)
| Record | Today | After |
|---|---|---|
| MX `uaegtm.com` | Null MX (`0 .`: "this domain receives no mail") | Removed; Email Routing adds `route1/2/3.mx.cloudflare.net` itself |
| TXT `uaegtm.com` (SPF) | `v=spf1 -all` (no one may send as the root domain) | `v=spf1 include:_spf.mx.cloudflare.net -all`. Still no third-party senders; Cloudflare may forward |
| TXT `cf2024-1._domainkey.uaegtm.com` (DKIM) | — | Added by Email Routing |
| `send.uaegtm.com` records (Resend) | Unchanged | Unchanged |

Source: [Cloudflare Email Routing domain configuration](https://developers.cloudflare.com/email-service/configuration/domains/) (checked 2026-12-14). Cloudflare refuses to onboard a domain that has other MX records, so the null MX is removed right before enabling, and routing rules must exist immediately: mail to an address without a rule is rejected.

## Steps (founder, one at a time; Claude confirms each)
1. Cloudflare dashboard → **Compute → Email Service → Email Routing** → **Destination addresses** → add the mailbox that should receive privacy mail, then click the verification link Cloudflare emails to it.
2. **DNS → Records** for `uaegtm.com`: delete the MX record pointing to `.` (the null MX).
3. Email Routing → **Onboard domain** → `uaegtm.com` → Done. Cloudflare adds the MX and DKIM records.
4. Edit the root SPF TXT record to `v=spf1 include:_spf.mx.cloudflare.net -all` (one SPF record only).
5. Email Routing → **Routing rules** → custom address `privacy` → action *Send to an email* → the verified mailbox. Leave catch-all **off**: other addresses stay rejected.
6. Test inbound: send a mail from an outside account to `privacy@uaegtm.com`; it must arrive.
7. Test outbound: Claude triggers a privacy test email on staging (staging only sends to the allowed test addresses); reply to it and check the reply lands in the inbox.
