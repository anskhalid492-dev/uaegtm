# Official contact inbox: hello@uaegtm.com (L2, C-44)

Status: **Confirmed** address and mailbox (founder, 2026-12-14): a **Hostinger Mail** mailbox. Setup **in progress** (2026-12-14): steps 1–6 done and verified (records checked from outside via dns.google; inbound received; outbound from Hostinger to Gmail with SPF, DKIM and DMARC all PASS). Reply test passed (Gmail reply arrives in hello@). Remaining: app-email Reply-To test and a Resend delivery re-check, both on the first production release that includes General settings.

`hello@uaegtm.com` is the official support **and** privacy contact. The app never hardcodes it: it's a setting in **Admin → System → General settings** (default `hello@uaegtm.com`), used by privacy pages, forms, policies, support pages and as Reply-To on system emails (`src/lib/settings/contact.ts`).

## Design
- **Mailbox:** Hostinger Mail hosts `hello@uaegtm.com` (receive **and** send as hello@). Replaces the earlier Cloudflare Email Routing plan: the root domain can only have one set of MX records, and Cloudflare has no mailbox hosting (it only forwards), so this is a justified non-Cloudflare service.
- **App email:** unchanged: Resend from `noreply@send.uaegtm.com`, `Reply-To: hello@uaegtm.com`. Everything under `send.uaegtm.com` stays as is.
- DNS stays on Cloudflare; Hostinger's records are added there manually.

## Records (Hostinger docs, checked 2026-12-14: https://www.hostinger.com/support/8650765-set-up-a-domain-for-hostinger-mail/)
| Name | Type | Value | Action |
|---|---|---|---|
| `uaegtm.com` | MX | `0 .` (null MX) | **Delete** |
| `uaegtm.com` | MX | `mx1.hostinger.com`, priority 5 | **Add** |
| `uaegtm.com` | MX | `mx2.hostinger.com`, priority 10 | **Add** |
| `uaegtm.com` | TXT (SPF) | `v=spf1 -all` → `v=spf1 include:_spf.mail.hostinger.com ~all` | **Edit** (one SPF record only) |
| `hostingermail-a._domainkey` | CNAME | `hostingermail-a.dkim.mail.hostinger.com` | **Add, DNS only (grey cloud)** |
| `hostingermail-b._domainkey` | CNAME | `hostingermail-b.dkim.mail.hostinger.com` | **Add, DNS only** |
| `hostingermail-c._domainkey` | CNAME | `hostingermail-c.dkim.mail.hostinger.com` | **Add, DNS only** |
| `_dmarc` | TXT | `v=DMARC1; p=reject` | Keep |
| `resend._domainkey.send`, `send.send` | TXT / CNAME | Resend | **Keep, don't touch** |

If Hostinger's dashboard (Emails → domain settings) shows different values, Hostinger's dashboard wins.

## Steps (founder, one at a time)
1. Cloudflare DNS: delete the MX `0 .`; add the two Hostinger MX records.
2. Edit the root SPF TXT.
3. Add the three DKIM CNAMEs (DNS only).
4. Hostinger → Emails → domain settings: all records show as connected.
5. **Inbound test:** from Gmail, send to hello@; it arrives in Hostinger.
6. **Outbound test:** from Hostinger webmail, send to Gmail; it arrives (not spam) and headers show SPF, DKIM and DMARC pass.
7. **App email + Reply-To test:** production Admin → General settings → *Send me a test email*; reply to it; the reply lands in hello@.
8. Re-check a sign-in/invitation email still arrives (Resend unaffected).

Rollback: restore `MX 0 .` and `v=spf1 -all`, remove the Hostinger records.
