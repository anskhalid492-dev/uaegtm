# ADR-0008: Privacy Center, privacy requests and global suppression (Phase 2.6)

- Status: **Partly confirmed** 2026-12-14: 2.6a approved for staging with synthetic data and **built** (see §8); decisions L2, L5, L8, L9 made; L1 and L3 pending (L3 is a launch blocker); L4–L7 and L10 still open (options in §6b)
- Date: 2026-12-14
- Deciders: founder, Claude (proposer); legal items need qualified UAE counsel
- Milestone: Phase 2.6

> This is a technical plan, not legal advice. Building these features does **not** make UAEGTM compliant with the PDPL, DIFC or ADGM rules by itself. Policy texts written by Claude are drafts until reviewed.

## 1. Context

### Legal position (checked 2026-12-14)
| Regime | Status | What it means for us |
|---|---|---|
| UAE federal PDPL (Federal Decree-Law 45/2021) | In force since 2 Jan 2022; the **Executive Regulations are still unissued** (several sources, latest Sept–Oct 2026) | Principles and rights apply now (access, correction, erasure, restriction, objection, consent withdrawal). Response deadlines, verification rules, breach timelines and DPO triggers aren't fixed yet, so we make them **configurable** |
| DIFC Data Protection Law (DIFC Law 5/2020, amended 2022 and 2025) | In force with regulations | Requests answered within **one month**, free of charge; identity checks may affect when the month starts |
| ADGM Data Protection Regulations 2021 | In force with guidance | Similar rights and deadlines to DIFC |

Which regime applies depends on **where UAEGTM's legal entity is licensed** (mainland or another free zone → PDPL; DIFC or ADGM → their own law). See decision L1.

### What exists today
- `suppressions` table (from 1B): kind email/phone/linkedin + **unsalted SHA-256** of the normalised value. Imports already skip suppressed contacts.
- `data_sources` registry: owner, collection method, date, usage permission, refresh cadence.
- The credits unlock service (C-43) has an availability-check port: Phase 3 records plug into it, and suppression will be its main input.
- Transactional email through Resend (`send.uaegtm.com`), the shared email layout, Turnstile, rate limits, the admin audit log, nightly backups to R2.

## 2. Architecture

### 2.1 Principles
1. **One suppression service** (`src/lib/privacy/suppression.ts`) answers "may this person or field be shown, revealed, exported, enriched or imported?". Search, previews, reveals, unlocks, lists, exports, the API, enrichment and imports **all** ask it on the server. Nothing relies on hiding things in the UI.
2. **Minimum data:**
   - Suppression stores **keyed hashes** (HMAC-SHA-256 with a secret `PRIVACY_HASH_KEY` in Worker secrets), never plain emails or phones. Unsalted SHA-256, which we use today, can be reversed by guessing common emails, so the existing rows are migrated.
   - Requesters' contact details are stored **encrypted** (AES-GCM, key `PRIVACY_ENC_KEY`) and purged after the retention period. Request records keep only the reference and the outcome.
3. **No enumeration.** The public site never says whether someone is in our database before their identity is verified. Every form answers the same way, takes about the same time, and is rate-limited plus Turnstile-protected.
4. **Survives restores.** Every suppression change is also appended to a write-once journal in R2 (`privacy/suppression-journal/`). After any restore, a step in the runbook (and an automatic check) re-applies journal entries newer than the backup. A restored database can never "un-remove" someone.
5. **Decisions are hard to reverse.** Lifting a permanent suppression needs a documented legal basis and a reason, plus a fresh admin re-authentication (password + authenticator in production). It is recorded as a new event, never an edit. A two-person approval is ready for when there is more than one admin (decision L9).

### 2.2 Database (core DB, migration `0011_privacy.sql`)
| Table | Holds | Key rules |
|---|---|---|
| `privacy_requests` | Reference (`PR-7K3M-9QX2`, random, not guessable), type (access, removal, correction, objection, restriction, withdraw_consent, other), status, jurisdiction, encrypted requester contact, keyed hash of the subject email/phone (for duplicate detection), verification state, deadline, extension, escalation, assignee, decision + legal basis | One open request per (type, subject hash): a duplicate within the configured window is merged into the existing one; status changes are compare-and-set |
| `privacy_request_events` | Append-only timeline: who, what, when, reason. **No personal data in the details** | Triggers reject UPDATE/DELETE |
| `privacy_verifications` | Hashed one-time codes and tracking tokens, expiry, attempts | 6-digit code, 15-minute expiry, max 5 attempts; tracking links valid 7 days and renewable by email |
| `privacy_documents` | R2 key, type, size, `delete_after` | Only when an admin asks for a document. Private R2 (EU), never public. Deleted automatically N days after the decision. PDF/JPG/PNG up to 5 MB |
| `suppression_registry` (replaces `suppressions`) | Kind (contact_id, email, phone, identity, field, source_record), keyed hash or ID, field list (for field-level), effect (`restrict_temporary` until a date, `suppress_permanent`, `legal_hold`), basis, request reference, created by/at | Unique per (kind, value, field); lifting creates a `suppression_events` row with authorization; journal mirrored to R2 |
| `suppression_events` | Append-only: applied, extended, lifted (with basis and authorizer) | Triggers reject UPDATE/DELETE |
| `export_recipients` | Which workspace received which contact IDs in which export (Phase 3 writes it) | Kept only as long as the export file retention + a configurable period; used to notify workspaces and invalidate files |
| `processing_records` | Record of processing activities: purpose, categories, lawful basis, recipients, transfers, retention, security measures | Admin-editable, versioned |
| `retention_policies` | Per data category: period, action (delete / anonymise / review), legal basis | Applied by a nightly job, results logged |
| `security_incidents` | Incident log: detected, assessed, contained, notified (regulator, individuals), closed | Admin only; deadline fields configurable until the PDPL regulations set them |
| `privacy_settings` (in `app_settings`) | Response deadline per regime (default 30 days), extension limit, escalation days, duplicate window, verification rules, retention periods, contact email | Every change audit-logged |

**Data provenance** (prepares Phase 3): new columns on `data_sources` for:
- processing purpose and lawful basis;
- licence restrictions and retention requirement;
- processing location and privacy restrictions;
- last refresh, and sharing history (via `export_recipients`).

Phase 3 record tables also carry `source_id` + `source_record_id` per field. That makes suppression by source record possible and keeps provenance exact. Publicly available business contacts get **no automatic "unrestricted" status**: each source has its own lawful basis and restrictions.

### 2.3 Workflow
```
received → verifying → verified → investigating ⇄ awaiting_info → decided
   decided(approve) → executing (suppress → delete where applicable → propagate) → completed
   decided(reject, with explanation and basis) → completed
   any open state → withdrawn (by requester) | escalated flag when overdue
```
- **Outcomes:**
  - temporary restriction (with an end date);
  - permanent suppression;
  - field-level correction;
  - personal data deletion (removes the record's personal fields, keeps a suppression hash so it can't come back);
  - account deletion (a UAEGTM customer: workspaces, sessions, memberships);
  - legally required retention (kept, but only for the stated purpose, and recorded).
- **Downstream:**
  - **Workspaces:** existing unlocks of a suppressed person stop working immediately, because every read asks the suppression service. Their saved-list entries show as "Removed at the individual's request" and can't be exported. Workspaces that received the person in an export get an in-app notice, and an email if L7 requires it.
  - **Export files:** platform-hosted export files containing the person are invalidated, so they can no longer be downloaded. We say plainly that files already downloaded can't be deleted remotely.
- **Deadlines:**
  - Each request gets a deadline from the settings; it can be extended once with a reason (the requester is emailed).
  - The 15-minute cron flags requests as due soon or overdue, emails the privacy inbox, and shows them first in the admin.

### 2.4 Credits integration
- **What the suppression service checks:**
  - The unlock availability check (`AvailabilityCheck`) becomes the suppression service. Suppressed or restricted records and fields are excluded from quotes, can't be confirmed, and are never served from earlier unlocks.
  - A reveal re-checks suppression inside the same transaction that charges credits. A guard statement fails the batch if a matching suppression exists, so a removal and a reveal at the same moment can't both win, and nobody is charged for a refused reveal.
- **Holds and refunds:**
  - A slow job that hits a suppression releases its hold. Credits go back to the original allocation, or are forfeited if that allocation expired, under the existing rules.
  - Unlocks refused for privacy are never charged; if a charge already happened, an automatic refund entry is created.
- No prices or credit policies change.

### 2.5 Security
| Threat | Control |
|---|---|
| Impersonation | Prove control of the email (one-time code); also the phone, by SMS code, if the request is about a phone (needs an SMS provider, decision L5); documents only on admin request |
| Spam / abuse | Turnstile on every form; rate limits per IP, per email hash and global; duplicate merging; size limits |
| Enumeration | Identical responses; no "found / not found" before verification; tracking by reference + email code only |
| Cross-workspace leaks | The suppression check runs server-side in every data path; tests cover each path with two workspaces |
| Document uploads | Private R2, type sniffing (not only the extension), size limit, no public URL, short-lived signed download for admins, automatic deletion, never emailed |
| Unauthorized reversal | Re-authentication + basis + reason; append-only events; audit log |
| Expiring links | Hashed tokens, expiry, single-purpose; renewing needs the email code |
| Races | Compare-and-set status changes; the suppression guard inside the charge transaction; unique constraints |
| Retention | Nightly retention job per policy; requester data purged after completion + period |
| Restores | R2 journal re-applied after restore; check in System health |
| Logs | IDs and references only; no emails, phones or names in logs or audit details |
| Admin permissions | New admin permission `privacy.manage` (and `privacy.view`), checked on every privacy page and API (decision L9) |

## 3. Screens

### Public Privacy Center (no account needed)
Its own layout, linked in the site footer. Each page is available in **English and Arabic (RTL)** once L8 is decided:
- `/privacy`: overview and links.
- `/privacy/policy`: Privacy Policy, shown as a **DRAFT** until reviewed.
- `/privacy/data-sources`: how we collect data, the categories of sources, and the purposes.
- `/privacy/rights`: your rights and how to use them.
- `/privacy/request`: one form for removal, access, correction, objection, restriction, consent withdrawal or other. It collects name, email, optional phone, request type, details and jurisdiction ("Not sure" is allowed).
- `/privacy/verify/[token]`: enter the email code.
- `/privacy/track`: enter the reference and email; we email a code, then show the status timeline (no personal data shown).
- `/privacy/contact`: privacy contact details and postal address (from L2).

### Admin → Privacy & Compliance
Tabs:
- **Overview:** real counts of pending, overdue, due this week and completed this month, average processing time, active suppressions. Empty states until requests exist; nothing made up.
- **Privacy requests:** all requests, with filters.
- **Removal, Access, Correction, Restriction:** filtered views of the same queue.
- **Suppression registry:** search by email or phone (hashed on the server, never stored), apply, extend or lift with authorization.
- **Data sources:** the existing registry plus the new provenance fields.
- **Retention policies**, **Processing records**, **Security incidents**.
- **Audit logs:** filtered to privacy actions.
- **Privacy settings:** deadlines, escalation, duplicates, retention, contact email.

Request detail page:
- the timeline, verification state and documents;
- actions: request info, approve, reject, escalate, extend, complete, each needing a reason;
- the outcome checklist (suppress → delete → propagate → confirm), each step recorded.

### Emails
These go through the existing transactional layout and are kept separate from marketing:
- request received; verification required; more information needed; under review;
- approved; removal completed; correction completed; access completed (secure link, expires); restriction applied;
- rejected with explanation; deadline extended; escalated;
- internal overdue alert.

## 4. Sub-phases (each tested and shown on staging before the next)
| # | Scope |
|---|---|
| 2.6a | Suppression service + `suppression_registry` (keyed hashes, migration of existing rows), R2 journal + restore re-apply, credits integration (availability check + in-transaction guard), import integration. Tests: concurrent remove vs reveal on real D1, unlocked-then-removed, reimport blocked, cross-workspace |
| 2.6b | Privacy requests: public form, email verification, references, tracking, duplicate merging, rate limits, confirmation emails, configurable deadlines |
| 2.6c | Admin → Privacy & Compliance: overview, queues, request detail with every decision path, suppression registry, settings, permissions, audit |
| 2.6d | Removal execution: deletion / correction / restriction, downstream propagation (unlocks, lists, export invalidation, workspace notices), access-request package, overdue escalation cron |
| 2.6e | Provenance fields, retention policies + nightly job, processing records, security incidents |
| 2.6f | Privacy Center pages and policy drafts, Arabic/RTL (after L8), all emails, accessibility and mobile, browser tests |

## 5. Acceptance criteria
1. A person can submit any request type without an account, verify by email, get a reference, and follow its status. The site never reveals whether they're in our data before verification.
2. Duplicate requests merge; spam is limited; verification codes expire and lock after 5 tries.
3. Once a suppression takes effect, the person or field is excluded from every data path. That includes earlier unlocks, saved lists, exports, the API, enrichment and imports, and it's proven by tests that use two workspaces.
4. A removal and a reveal running at the same moment never both succeed, and nobody is charged for a refused reveal (tested on real D1).
5. A suppressed contact can't come back through a reimport or refresh, and stays suppressed after a database restore.
6. Hosted export files containing a removed person can't be downloaded any more; affected workspaces see a notice.
7. Admins can investigate, approve, reject, escalate, extend and complete requests. Every sensitive action needs a reason and is audit-logged without personal data. Lifting a permanent suppression needs re-authentication and a basis.
8. Overdue requests are flagged and the privacy inbox is emailed.
9. The admin overview shows only real numbers.
10. English (and Arabic, if decided) pages pass accessibility checks and work on phones; policy pages are labelled DRAFT until approved.
11. No real prices, trials or payments are switched on, and production sign-in stays closed.

## 6. Decisions needed (your call; legal items need counsel)
| # | Decision | Why it blocks | My recommendation |
|---|---|---|---|
| L1 | Where is UAEGTM's company licensed (mainland emirate / DIFC / ADGM / other free zone / outside UAE)? | Decides which law applies, deadlines and the regulator named in the policy | Tell me the licence; build all three as configurable regimes either way |
| L2 | Privacy contact: who is responsible, which mailbox, which postal address? | `uaegtm.com` has no mailbox (null MX), so we need an inbox that can receive mail | A real mailbox (e.g. on Google Workspace) such as privacy@ on a domain that accepts mail; I'll wire alerts to it |
| L3 | **Lawful basis for collecting and selling B2B contact data** | The most important legal question for the whole business; the PDPL defaults to consent with listed exceptions | **Qualified UAE legal review before launch.** I'll record each source's basis per field but can't decide it |
| L4 | Default response deadline and extension | PDPL regulations unissued | 30 days, one extension of up to 30 days with notice (fits DIFC/ADGM and is cautious for PDPL); configurable |
| L5 | Identity verification | Avoid collecting IDs | Email code for all; SMS code for phone-only requests (needs an SMS provider, a non-Cloudflare service, so an approval); documents only when an admin asks |
| L6 | Retention: request records, requester contact details, documents, suppression hashes | Minimisation vs proof | Requester contact 24 months after completion, documents 30 days after decision, request summary 6 years, suppression hashes kept while we process data (needed to prevent reappearance) |
| L7 | Notify workspaces that exported a removed person? | Possibly required; certainly good practice | Yes, in-app + email to owners, naming only the record reference, never the person's other data |
| L8 | Arabic | Earlier decision: English-only UI. Arabic legal text needs professional translation | Build RTL support now; publish Arabic pages only with a professional translation you approve |
| L9 | Admin roles | Today there is one admin identity | Add admin permissions (`privacy.view`, `privacy.manage`) now; two-person approval for reversals once a second admin exists |
| L10 | Policy text | Must not publish unreviewed | I draft clear policies marked DRAFT; a lawyer finalises; you approve publication |

## 6a. Founder decisions (2026-12-14)
| # | Decision |
|---|---|
| L1 | **Pending.** Don't assume mainland, DIFC or ADGM until the founder confirms the company registration. Regimes stay configurable |
| L2 | **hello@uaegtm.com** (changed from privacy@ on 2026-12-14): one official support + privacy contact, configurable in Admin → General settings, never hardcoded. Mailbox on Hostinger Mail ([operations/contact-email.md](../operations/contact-email.md)); app emails stay from `noreply@send.uaegtm.com` with `Reply-To` set to the contact address. Inbound, outbound and reply must be tested before the feature counts as complete |
| L3 | **Mandatory launch blocker.** Build with synthetic data only. Don't assume public business contact data may be collected or sold. No real personal data processing, reveals or exports until the legal basis is reviewed |
| L5 | **No paid SMS.** Email verification plus risk-based manual verification by an admin; no unnecessary identity documents. The verification layer stays pluggable for SMS later |
| L8 | **English only** for now. Components are localisation-ready and RTL-compatible; no machine-translated legal texts; Arabic only when professionally reviewed and required |
| L9 | **Role-based admin permissions:** Super Admin, Privacy & Compliance Admin, Customer Support, Data Operations, Read-only Auditor. Least privilege, audit-logged. The founder stays the only admin (Super Admin) for now |

## 6b. Open decisions L4–L7 and L10: options (2026-12-14)
| # | Recommendation | Alternatives | Build cost | Risks |
|---|---|---|---|---|
| L4 Response deadline | **30 days by default, one extension of up to 30 more with a notice to the requester, set per regime** (PDPL / DIFC / ADGM / GDPR) in admin settings | (a) DIFC's "one month" everywhere; (b) wait for PDPL regulations before building deadlines; (c) a shorter internal target (e.g. 14 days) shown to admins as well | Small: settings + deadline fields already in the 2.6b plan | If the PDPL regulations set a shorter period we must lower the default (a setting, no code). If L1 says DIFC/ADGM, their own rules apply and the setting follows |
| L6 Retention | **Requester contact details 24 months after closing; documents 30 days after the decision; request summary (no contact details) 6 years; suppression hashes kept for as long as we process the data** | (a) Shorter (12 months contact; 3 years summary): less data held, weaker proof in a dispute; (b) longer: more proof, more exposure in a breach | Small–medium: a nightly retention job + `retention_policies` table (2.6e) | Deleting too early loses proof that we honoured a request; too late conflicts with minimisation. Periods are settings, so counsel can change them without code |
| L7 Notify earlier exporters | **Yes: in-app notice plus email to the workspace owner, naming only the record reference** (never the person's other data), asking them to delete it from their copies | (a) In-app only: cheaper, may be missed; (b) no notice: simplest, likely below good practice and possibly below the law | Medium: needs `export_recipients` (Phase 3 export writes it) + a notice job (2.6d) | We can't force deletion of downloaded files and must not claim to; the notice itself mustn't reveal more personal data. Volume is small pre-launch |
| L10 Policy text | **I draft plain-English Privacy Policy, Terms and Removal page marked DRAFT; a UAE lawyer finalises; you approve publication.** Nothing goes live as final until then | (a) Paid policy generator, then lawyer review: faster draft, generic; (b) lawyer writes from scratch: most accurate, slowest and most expensive | Small for me (drafting + a "draft" banner and versioning); lawyer fees outside the code | Publishing unreviewed text is the main risk, so pages stay DRAFT/unpublished in production. Text depends on L1 and L3 |

## 7. Consequences
- **Easier:** every Phase 3 data path gets one privacy check to call; removals are provable; restores are safe.
- **Harder:** every new data path must call the suppression service (enforced by code review, tests and a lint rule on direct record queries). Plus new Worker secrets: `PRIVACY_HASH_KEY_<n>` (2.6a, one per key version) and later `PRIVACY_ENC_KEY` (2.6b, requester contact encryption).
- **Not in scope:** making legal determinations; promising remote deletion of downloaded files.

## 8. Implementation notes, 2.6a (2026-12-14, staging)
- **Migration `0011_suppression.sql`** (note: named for its content, not `0011_privacy.sql`; request tables come in 2.6b). Creates `suppression_registry`, `suppression_events` and `privacy_guard`; copies every row of the old `suppressions` table as a `sha256-legacy` entry with basis `legacy` and a `migrated` event; **fails the migration (and therefore the deploy) unless every old row arrived**; then drops the old table. Nothing is discarded.
- **Legacy entries.** The old list held unsalted SHA-256 hashes, and the original values were never stored, so they can't be converted. They keep blocking exactly as before. When the same email/phone/LinkedIn is seen again (an import, a request), the service adds a keyed-hash entry and marks the old one `superseded`, keeping its basis. System health shows how many are still on the old hash.
- **Keys.** One Worker secret per version, `PRIVACY_HASH_KEY_1`, `_2`, …; the highest is current. Generated in the browser on Admin → System health (never sent to the app). Rotation adds a version; old versions stay for matching. Missing or malformed key = fail closed: imports refuse to run and System health shows "Check".
- **Service** `src/lib/privacy/suppression.ts`: `applySuppression`, `liftSuppression` (documented basis + reason; re-authentication arrives with the admin UI in 2.6c), `checkSubjects` (whole-record and field-level, temporary restrictions end on their own), `guardStatement`, `suppressedIdentifiers` (imports). Registry rows can't be deleted or edited (triggers); status only moves forward.
- **Journal** `src/lib/privacy/journal.ts`: every change is also written to R2 `privacy/suppression-journal/` (hashes and references only). New suppressions are journalled before the database write; lifts after. The 15-minute cron replays the journal, so a restored database regains missing suppressions within 15 minutes; the backup runbook says to keep customer sign-in closed until a replay has run.
- **Imports** use the service (all workspaces, all sources); the workflow fails closed without keys.
- **Credits.** Availability is field-level (`Map<ref, "all" | fields>`). A reveal's charge batch includes a `privacy_guard` insert computed from the registry at commit time, so a removal and a reveal arriving together can't both win: a suppressed field is never unlocked or charged. `suppressed` is retryable, so the re-quote simply drops it. Earlier unlocks of suppressed records/fields are hidden on every read.
- **Audit** `privacy.suppression_applied/lifted/replayed`: suppression id, kind, basis and fields only.
- **Tests**: unit (keys, rotation, hashing, field-level, restrictions, immutability, guard, journal replay, migration of legacy rows) and real D1 (removal racing a reveal, cross-workspace, re-import blocked).
- **Not yet:** admin screens (2.6c), request intake (2.6b), notices (2.6d), retention (2.6e). Phase 3 record reads must call `unlockPrivacy`/`checkSubjects`.

### 8.1 Additional safeguards (founder review 2026-12-14; staging)
| Requirement | How it is met | Test |
|---|---|---|
| No window after a restore | R2 keeps a **head** marker (time of the newest change, advanced only by conditional writes). **Every** privacy check first compares it with the database's newest change; if the database is behind, it is reconciled from the journal **before answering**. The 15-minute cron is a backstop, not the protection | `a restored database serves nothing removed` |
| Reconcile before serving | Same check; if reconciliation can't catch up, the check throws `PrivacyUnavailable` and the caller serves nothing | `fails closed when … can't catch up` |
| Fail closed without storage or secrets | Journal unreadable → `PrivacyUnavailable`; missing/malformed key → imports refuse, System health "Check" | unit + readiness tests |
| Failed writes between database and journal | **A suppression is acknowledged only when it is in both the database and the R2 journal** (founder condition 2026-12-14). Journal-then-database: if the journal write fails (after 3 tries), the suppression still protects from the database at once, but the caller gets `not_durable`; the 2.6b request stays open and the requester is told nothing until a retry (idempotent) or the cron has journalled it. So a restore can only lose a suppression that was never acknowledged. If the database write fails after the journal write, the next read reconciles it in. Lifts: database first; journal failure leaves `journalPending`, a restore would re-apply the suppression until the cron journals the lift (errs to protection) | 3 tests |
| Restrictions survive restores | Journal rows carry `restrict_until`; replay restores it unchanged; the restriction still ends on its own | `temporary restrictions keep their end date` |
| Older entries never override newer decisions | Replay never overwrites an existing row and applies entries in time order, so a lift or re-key always lands after the suppression it changes | `an older journal entry never overrides` |
| Key rotation | Entries keep their key version; all versions are tried | `after rotation, entries made with the old key still match` |
| Concurrency | Removal vs reveal and removal vs import tested on real D1; cross-workspace and earlier unlocks tested; refused reveals charge nothing | D1 + unit tests |
| Exports | Not built yet (Phase 3). The export job must call `checkSubjects` when generating the file; a test is part of 3.6 acceptance | — |

**Permissions.** Hash keys are Worker secrets (write-only in the dashboard; readable only by the Worker). The journal lives in the private EU bucket `uaegtm-files` (no public access, no `r2.dev` URL, no custom domain; to be confirmed on the dashboard, see the secrets doc). Only the Worker binding writes it. Anyone with Cloudflare account access can read R2 and secrets, so account access stays limited to the founder, with 2FA. `CF_API_TOKEN` (D1 Edit) must be rolled before launch.

**Remaining exposure of legacy unsalted hashes.** Rows migrated from the old list are SHA-256 of the bare value. Anyone with a database or backup copy can test guesses: UAE mobile numbers (about 60 million possibilities) can be recovered in seconds, and common email patterns quickly. They can't be converted (originals were never stored), so they're replaced when the same identifier is seen again, and System health shows how many remain. The old list had no admin screen, so production is expected to hold few or none; the count will confirm it once 2.6 is deployed. If any remain at launch, options are: keep (exposure as above) or ask the people concerned again through the request flow.

**Import race.** If an import's check runs just before a removal, that row can still be written to the *staging* intake table. Staged rows are never searchable or exportable, every read checks the registry, and Phase 3 publishing must re-check before a record goes live.
