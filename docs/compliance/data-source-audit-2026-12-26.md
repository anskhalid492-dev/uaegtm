# Data source and production compliance audit (internal)

Status: **Draft, internal.** Prepared 2026-12-26 from the codebase, migrations, data profiles and decision register. It is not legal advice: every item marked for counsel needs a qualified UAE lawyer (and an EU/UK one if EU or UK residents are in the data). Nothing in production was changed to produce it.

**Keep internal.** Source names (the platforms the data was collected from) belong in this file, the data source registry (Admin → Data operations → Data sources), provenance records and compliance files. They are not used in marketing. Public legal documents must still describe the *categories* of sources accurately (§9).

---

## 1. What the founder has told us (2026-12-26), and what the evidence shows

| Dataset | Founder's statement | What the repository shows | Status of the claim |
|---|---|---|---|
| **B2B (people and companies)** | Collected through LinkedIn; the contacts are permission-based | The two sample files profiled (2026-12-12 and 2026-12-16) have the exact column layout of **Apollo.io's contact export** (`Company Name for Emails`, `Email Status`, `# Employees`, `Person Linkedin Url`, `Keywords`, `Technologies`, `Annual Revenue`), flagged in `docs/data/sample-profile-2026-12-12.md`. Every email status is "Verified", a claim from that tool, not ours. No consent text, opt-in date, consent channel or permission record exists in any file, table or schema. | **Unverified, and partly contradicted.** The files look like an export from a third-party B2B data tool, enriched with LinkedIn profile links, not a list of people who gave UAEGTM permission. |
| **Local businesses** | Collected through Google Maps | Place ID, CID, KGMID, listing URLs, Google photo URLs, ratings, review counts, opening hours and Google category IDs are in the files (`docs/data/fitness-centers-profile-2026-12-14.md`). Column layout matches a third-party Maps extraction tool's export, not the official Places API. | **Consistent with the evidence.** The founder confirmed on 2026-12-20 (C-93) that this content may be shown; no licence or written permission was reviewed. |

The registry records each source's collection method, usage permission and publish switch (core/0002: publishing is impossible in the database unless usage is `approved`). It holds **no consent evidence per person** and no lawful-basis field per record: the original schema's `people.lawful_basis` column (core/0001) belongs to an unused early table; the live identity database (`migrations/identity`) has none.

## 2. B2B data compliance

**Findings**
1. **"Permission-based" isn't established.** For the claim to hold, UAEGTM needs, per person: who gave permission, to whom, when, through what wording, and for what. That must include *being listed in a database that is sold to third parties for sales outreach*. None exists in the data or the pipeline. Accepting a LinkedIn connection request, or having a public profile, is not that permission.
2. **Collection method risk.** LinkedIn's User Agreement prohibits scraping, copying profiles with bots or extensions, and selling or sharing LinkedIn data. If the data came through Sales Navigator or a third-party tool, that tool's terms (Apollo's terms included) generally forbid resale and redistribution of exported contacts. Either way, **redistribution rights are unproven** and are the main commercial and legal risk. This is separate from data protection law.
3. **Lawful basis (L3, O-10, still open).** Under the UAE PDPL the default is consent, with limited exceptions. Under GDPR (EU residents in the data) the likely route would be legitimate interests with an Article 14 notice to each person within a month. Either way UAEGTM must be able to show its basis per record. Today it can't.
4. **What the platform already does well.** Contact values are masked on the server until a workspace pays to unlock them. Every reveal and export is audited by record id. Suppression (opt-out) is global, hashed, journalled to R2, survives restores and is checked on every read, reveal, export and import. Real data can't be normalised (`REAL_DATA_PROCESSING_APPROVED = false`). Reveals and exports are locked in production (`PRODUCTION_ACTIVATION_APPROVED = false`). Per-field provenance (source, file, date) is recorded.
5. **Data quality claims.** "Verified" email status is stored as the source's claim (C-54) and never shown as UAEGTM's verification. Keep it that way.

**Classification:** B2B real data: **Not approved for production.** It moves to "Restricted pending evidence" once §10 items 1–4 are in hand, and to "Ready after specific corrections" only after counsel's opinion.

## 3. Local business data compliance

**Findings**
1. **Mostly business data, some personal data.** The fields are names, categories, addresses, coordinates, websites, business social pages and listing data. But mobile phones (29 of 34 in the sample), owner names, free-mail addresses, WhatsApp links and a Google account identifier (Owner ID) can belong to an individual. Treat those as personal data.
2. **Google content and terms.** Ratings, review counts, opening hours, photos and category data are Google's content. Google Maps Platform terms allow storing **place IDs** indefinitely but restrict caching and redistributing other Places content. Google's general terms prohibit scraping. A founder confirmation (C-93) is not a licence. Showing ratings and review counts, and selling exports that contain Google content, carry the highest risk.
3. **Lower-risk subset.** A business's own name, category, address, website and generic business email or landline are facts about the business, not Google content as such. Whether they can be used depends on how they were obtained (§1), not on the facts themselves.

**Classification**
- Local business records (business facts only, no ratings or reviews, no individual-linked fields): **Restricted pending evidence** (collection method and terms).
- Ratings, review counts, opening hours, photos, Owner ID: **Not approved for production** until a licence or written legal opinion exists.
- Mobile phones, owner names, WhatsApp, free-mail addresses: **Restricted pending evidence** (personal data, L3).

## 4. Source permissions (registry)

| Check | Result |
|---|---|
| Every source registered before import, with collection method, permission and refresh cadence | ✅ enforced (core/0002) |
| Publishing blocked unless usage is `approved` | ✅ database CHECK |
| Real vs synthetic fixed per source | ✅ core/0016 (trigger blocks relabelling) |
| Licence or terms document attached per source | ❌ only a free-text `usage_notes` / `terms_url`. **Add the evidence (contract, licence, consent records, counsel opinion) to each source before approving it.** |
| Who approved usage and on what basis | ⚠️ the audit log records who changed the field, not the documents behind it |

## 5. Data provenance

✅ Every staged and published record keeps its source id, file, import job and observation dates. Detailed per-field provenance is written to private R2 before the database rows that point to it, and the original files are kept unchanged in R2. This is enough to answer "where did this record come from" and to remove a source's records.
⚠️ Provenance records *where* a record came from, not *with what permission*. Close that gap with §4.

## 6. Customer data access

✅ Search results never contain contact values. Profiles show only whether a channel is on file. Workspace isolation is checked on the server (`authorize`). Rate limits are per workspace, there's no customer impersonation, and Habibi never sees records or contact values.
**Classification:** search and profiles on **business facts**: **Ready after specific corrections** (only for sources approved under §2–3).

## 7. Contact reveals

✅ Masked on the server, quote before charge, atomic ledger, suppression re-checked before every charge, unlocks logged per workspace, locked in production.
**Classification:** **Restricted pending evidence.** This is where personal data is sold, so it waits for L3 and the B2B evidence.

## 8. Exports

✅ Streamed, never stored, suppression re-checked per batch, CSV formula injection neutralised, audit metadata only, 7-day free re-download from record ids only, locked in production. Google Sheets delivery uses the same path.
**Classification:** **Restricted pending evidence** (same reason as reveals; for local data also the Google-content question in §3).

## 9. Privacy obligations and required legal documentation

| Obligation | Current state | Action |
|---|---|---|
| A registered legal entity as data controller | **Company not registered yet** (founder, 2026-12-26) | Register first. It decides the regime (mainland PDPL vs DIFC vs ADGM, L1), who signs Stripe, DPAs and contracts, and what the legal pages name. |
| Tell people where their data came from (GDPR Art. 14; PDPL transparency) | The Privacy Policy describes the data held and that provenance is recorded, but not the **categories of sources** | Add a "Where this information comes from" section naming the categories accurately (for example: public professional profiles, business listings and directories, data providers), worded with counsel. Naming the platforms may be required for EU data subjects who ask; keep that in the access-request process. |
| A help article must not contradict the facts | **Help Center article "Understanding Data Sources and Coverage" (`/help/articles/understanding-data-sources-and-coverage`) says UAEGTM doesn't scrape sources whose terms forbid it, and doesn't bypass logins or bot checks** | **Correct this before launch** unless the collection method is confirmed to match it. If the data was collected with tools that platforms' terms forbid, the sentence is false and misleading. Replace it with a factual description agreed with counsel. |
| Data subject rights (access, deletion, objection) | Suppression in production; the public removal form emails the privacy team; no request references or verification yet (2.6b–f) | Acceptable for a small launch if handled manually within the deadline (L4 provisional 30 days). Build 2.6b before volume. |
| Retention | L6 provisional; no rule for how long a published record stays after its source stops confirming it | Set a retention period per source with counsel (for example: removed if not re-confirmed within N months). |
| Processor terms (DPA) for customers and sub-processors | Not drafted | Needed once a legal entity exists. |
| Legal pages reviewed | `LEGAL_REVIEWED = false`: noindex, out of the sitemap | **Stays off** (founder, 2026-12-26: don't turn indexing on). |
| Marketing copy | No marketing page, product page, press page or banner names LinkedIn or Google Maps as a source. "LinkedIn" appears only as a data field (a profile link on file) and in competitor comparisons; "Google" only for sign-in, Sheets and Search Console | ✅ compliant with the founder's instruction. Keep it that way. Any new copy that names a data source is refused in review. |

## 10. Production readiness: summary

| Dataset or feature | Classification |
|---|---|
| Public website, Help Center, press kit, pricing page (information only) | **Ready for production** (live), after correcting the one help-article sentence in §9 |
| Customer sign-up, workspaces, lists, team roles, credits ledger | **Ready after specific corrections**: needs the registered company, production Google sign-in, secrets rotation, and real prices (O-03) |
| Billing (Stripe) | **Ready after specific corrections**: test mode only; live keys refused in code until `BILLING_LIVE_APPROVED` and a registered company with a live Stripe account. Keys can now be entered in Admin → Billing (C-147) |
| Synthetic demonstration data | Staging only. **Not approved for production** (it would be fake records) |
| B2B real data (people, contact details) | **Unrestricted by founder decision (C-148, 2026-12-27)** |
| Local businesses, business facts only | **Unrestricted by founder decision (C-148)** |
| Local businesses: ratings, reviews, hours, photos, owner fields | **Unrestricted by founder decision (C-148)** |
| Contact reveals | **Unrestricted by founder decision (C-148)**; production switch in Admin → Reveals & exports starts off |
| Exports (CSV, Google Sheets) | **Unrestricted by founder decision (C-148)**; production switch starts off |
| Opportunity Finder | Follows local business facts: **unrestricted (C-148)** |
| Habibi | **Ready after specific corrections**: provider key in production, privacy policy names the provider category (C-73) |
| MCP server | **Restricted pending evidence**: paid tools follow the reveal and export locks; "Return revealed contact values" stays off |

**Update 2026-12-27 (C-148):** the founder clarified that the B2B data is built by the in-house team and permission-based (not taken from Apollo), that the local business data was collected with permission from Google Maps, and that the company will be registered after going live. On that basis the founder lifted the restrictions above. The evidence list in §11 stays open as recommended follow-up; it no longer blocks the code.

## 11. Evidence needed (in this order)

1. **Register the company** and confirm jurisdiction (L1).
2. **For each B2B file:** the exact tool and account used to collect it, the export date, and the contract or terms that applied, so counsel can say whether resale is allowed. If the claim is "permission-based": the consent records themselves (wording, date, channel, per person), or confirmation that they don't exist.
3. **For each local business file:** the tool used and whether the official Google Places API was involved; any licence or written permission from Google; otherwise counsel's view on using business facts without Google content.
4. **Counsel's opinion (L3)** on the legal basis for collecting and selling business contact details of people in the UAE (and the EU or UK if present), the notice wording, and the retention period.
5. **Source registry entries updated** with the documents above. Only then set usage to `approved` for the sources counsel clears.

## 12. Recommended actions before launch

| # | Action | Who | Production change? |
|---|---|---|---|
| 1 | Correct the help-article sentence about scraping (§9) to wording counsel agrees | Claude (on staging) after the founder confirms the collection method | Yes, once approved |
| 2 | Add a "Where this information comes from" section to the Privacy Policy (categories only) | Counsel, then Claude | Yes, once reviewed |
| 3 | Add an evidence field to the data source registry (document links, counsel opinion, approved-by, date) and require it before usage can be `approved` | Claude | Staging first |
| 4 | Add a per-source switch for Google content (ratings, reviews, hours), so local business facts can launch without it | Claude | Staging first |
| 5 | Keep `REAL_DATA_PROCESSING_APPROVED`, `PRODUCTION_ACTIVATION_APPROVED` and `BILLING_LIVE_APPROVED` false until §11 is complete | Everyone | No |
| 6 | Launch option while evidence is gathered: open the website, sign-up and workspaces with **no real data**, as a waitlist or private beta. Or launch with only the local business facts counsel clears | Founder decides | Later |
