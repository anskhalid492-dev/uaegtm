# Legal launch checklist

**Status:** Draft (C-138). The eight legal pages are built on staging. Until every item marked **Blocker** is closed:

- the pages carry `noindex` and are left out of `sitemap.xml` (`LEGAL_REVIEWED = false` in `src/lib/legal/details.ts`);
- they must not be presented as final, binding terms.

| # | Item | Owner | Status | Where it shows |
|---|---|---|---|---|
| 1 | Full legal name of the company that operates UAEGTM | Founder | **Blocker**, open | Terms (parties), Privacy Policy (controller), Contact |
| 2 | Registration jurisdiction and licence (L1, O-09) | Founder | **Blocker**, open | Privacy Policy, GDPR (regulator), Terms |
| 3 | Registered business address | Founder | **Blocker**, open | Privacy Policy, CAN-SPAM, Contact |
| 4 | Governing law and dispute venue | Founder + counsel | **Blocker**, open | Terms §25 (it currently says only to contact us) |
| 5 | Legal basis for collecting and distributing B2B contact data (L3, O-10) | Counsel | **Blocker**, open | Privacy Policy §6, GDPR legal bases, CCPA "sale" analysis |
| 6 | Whether CCPA/CPRA applies (thresholds), and whether making contact data available counts as a "sale" or "sharing" | Counsel | Open | CCPA page. No opt-out control is built |
| 7 | GDPR Article 27 EU representative, and whether a DPO is needed | Counsel | Open | GDPR page (says none is appointed) |
| 8 | Customer refund policy (B6): which refunds are offered | Founder | Open | Refund Policy (describes the process only) |
| 9 | Retention periods (L6 provisional: requester details 24 months, request summary 6 years) | Counsel | Provisional | Privacy Policy §18 |
| 10 | Response deadline for privacy requests (L4 provisional: 30 days + one extension) | Counsel | Provisional | Data Removal, GDPR |
| 11 | Whether to name the AI model provider as a sub-processor (C-73) | Counsel | Open | Privacy Policy §16 |
| 12 | International transfers: the D1 location and the safeguards for transfers | Founder + counsel | Open | Privacy Policy §19, GDPR |
| 13 | Production prices, expiry and trial (C-127 applies on staging only) | Founder | Open | Terms and Refund Policy read live values |
| 14 | Privacy request intake with references and verification (2.6b) | Claude | Not built | Data Removal (the form emails the privacy team; no reference number) |
| 15 | Contact form email in production: confirm `RESEND_API_KEY` and the contact address | Founder | Check at release | Contact, Data Removal |
| 16 | Final text review of all eight pages (L10) | Counsel | Open | All |
