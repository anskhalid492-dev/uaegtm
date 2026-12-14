# Official contact inbox: hello@uaegtm.com (L2, ADR-0008)

Status: **Confirmed** address (founder, 2026-12-14); setup **in progress**. Not complete until inbound, outbound and reply tests pass (below).

`hello@uaegtm.com` is the official customer support **and** privacy contact. The app never hardcodes it: it's a setting in **Admin → System → General settings** (default `hello@uaegtm.com`), read by privacy pages, request forms, policies, support pages and as Reply-To on system emails (`src/lib/settings/contact.ts`).

## Design
- **Inbound:** Cloudflare **Email Routing** (free, Cloudflare-first) receives mail for `hello@uaegtm.com` and forwards it to the founder's inbox. Forwarding only; no mailbox is hosted.
- **Outbound:** app emails keep coming from `noreply@send.uaegtm.com` via Resend (unchanged), now with `Reply-To: hello@uaegtm.com`.
- **Replying to customers as hello@uaegtm.com** from a personal inbox is a separate later step: the root has `DMARC p=reject`, so mail claiming to be from `@uaegtm.com` must be sent through an authorised server (e.g. verify `uaegtm.com` in Resend and use its SMTP as "Send mail as"). Until then, reply from your own address or through the admin (2.6b).

## DNS as found (checked 2026-12-14 via dns.google)
| Name | Type | Value | Action |
|---|---|---|---|
| `uaegtm.com` | MX | `0 .` (null MX: "accepts no mail") | **Delete** (Email Routing refuses to start while it exists) |
| `uaegtm.com` | TXT | `v=spf1 -all` | **Edit** to `v=spf1 include:_spf.mx.cloudflare.net -all` |
| `_dmarc.uaegtm.com` | TXT | `v=DMARC1; p=reject` | Keep |
| `resend._domainkey.send.uaegtm.com` | TXT | Resend DKIM key | **Keep, don't touch** |
| `send.send.uaegtm.com` | CNAME → `send.forge.rmta.net` | Resend bounce/SPF | **Keep, don't touch** |
| (added by Email Routing) `uaegtm.com` | MX ×3 | `route1/2/3.mx.cloudflare.net` | Created automatically |
| (added by Email Routing) `cf2024-1._domainkey.uaegtm.com` | TXT | Cloudflare DKIM | Created automatically |

Nothing under `send.uaegtm.com` changes, so outbound transactional email is unaffected.

## Steps (founder, one at a time)
1. Email Routing → **Destination addresses**: add the inbox that should receive hello@ mail; click the verification link.
2. DNS → edit the root SPF TXT to `v=spf1 include:_spf.mx.cloudflare.net -all`.
3. DNS → delete the root MX `0 .` record.
4. Email Routing → **enable / onboard** `uaegtm.com`; let it add its MX and DKIM records.
5. Email Routing → **Routing rules**: create `hello@uaegtm.com` → the destination address. Catch-all stays **Drop**.
6. **Inbound test:** from an outside account, send to `hello@uaegtm.com`; it must arrive.
7. **Outbound test:** production Admin → General settings → *Send me a test email*; it must arrive (check headers: from `send.uaegtm.com`, DKIM pass).
8. **Reply test:** reply to that test email; the reply must go to `hello@uaegtm.com` and arrive in the inbox.
9. Re-check a sign-in/invitation email still arrives (Resend unaffected).

Rollback: disable Email Routing, delete its records, restore `MX 0 .` and `v=spf1 -all`.
