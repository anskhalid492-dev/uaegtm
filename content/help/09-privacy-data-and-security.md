+++
n: 67
title: How UAEGTM Handles Business Data
slug: how-uaegtm-handles-business-data
category: privacy-data-and-security
description: The journey of a record from source to search: registration, review, matching, publishing, masking of contact details and removal on request.
tags: data handling, publishing, masking, privacy, records
related: understanding-data-sources-and-coverage, how-to-request-data-removal, understanding-privacy-and-data-rights
seo: How UAEGTM Handles Business Data, Step by Step | UAEGTM
meta: How UAEGTM handles business data: registered sources, review before publishing, careful matching, masked contact details, logged reveals and removal.
featured: true
+++
Every record in UAEGTM follows the same path from its source to your search. Each step has rules, so what you see is published deliberately and personal details are protected.

## From source to search

:::steps
1. Registered: every source is recorded before import, with who owns it, how it was collected, when, and what it may be used for.
2. Imported unchanged: the original file is kept as received, so any import can be repeated from it.
3. Checked: records are mapped to recognised places and categories, or sent to review. Nothing is guessed.
4. Matched: duplicates are found by strong signals, never by a name alone. Uncertain matches go to review instead of being merged.
5. Published: only records from sources whose usage is approved become searchable. Unpublished records are never searchable or exportable.
6. Searched: published records appear in searches, with contact details masked.
:::

## Contact details are masked

Emails and phone numbers stay masked on UAEGTM's servers. A full value is sent to your browser only when your workspace has unlocked it, by a reveal or an export. Search results show only which channels are on file.

## Every reveal and export is logged

UAEGTM records who revealed or exported what, when and which fields, as identifiers and counts. Logs never contain the contact values themselves, and export files are never stored.

## Removal is permanent

Anyone can ask for their personal data to be removed. A removed person or contact detail disappears from search, reveals and exports for every workspace and never comes back through a later import. Removals are recorded so that even restoring a backup can't bring them back. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Business information versus personal data

| Type | Examples | Treatment |
|---|---|---|
| Business information | Company name, industry, website, category | Shown in results |
| Personal contact details | A person's email or direct phone | Masked until unlocked, logged when revealed |
| Special categories | Religion, health, nationality for targeting | Not held |

## What UAEGTM doesn't do

UAEGTM doesn't add fake or altered records to exports, sell list files, or fill gaps in records with invented values.

> [!NOTE] While UAEGTM prepares to launch, contact-level processing runs only on synthetic test data until the legal review of real data is complete.

## Next step

See where records come from in [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage).

+++
n: 68
title: Understanding Data Sources and Coverage
slug: understanding-data-sources-and-coverage
category: privacy-data-and-security
description: Where UAEGTM's records come from, how each source is registered and approved, and how to judge coverage for your own market.
tags: data sources, coverage, provenance, registry, market
related: how-uaegtm-handles-business-data, business-data-accuracy-and-updates, understanding-data-availability-and-limitations
seo: Understanding UAEGTM Data Sources and Coverage | UAEGTM
meta: Where UAEGTM records come from, how every source is registered and approved before publishing, and how to judge coverage for your market with real counts.
+++
UAEGTM's databases were built by the UAEGTM team from sources it collected and organised for the UAE market. This article explains how sources are managed and how to judge coverage for your own needs.

## How sources are managed

Every source goes into a registry before anything is imported. For each one, UAEGTM records:

| Recorded | Why |
|---|---|
| Name and owner | Who is responsible for it |
| How it was collected | So its origin can be explained |
| When it was collected | So its age is known |
| Usage permission | Whether its records may be published |
| Refresh plan | How it will be kept current |

New sources start as **pending review**, with publishing blocked. Publishing can only be switched on once usage is approved. Every change to a source is written to an audit log.

## Records can come from several sources

The same company may appear in more than one source. UAEGTM keeps a single record and notes which sources contributed, so a newer source can update a field without losing where the old value came from. An older file never replaces newer information.

## Coverage

UAEGTM doesn't publish coverage percentages, because a percentage needs a complete list of every UAE business to compare against, and no such list exists. Instead, measure coverage for your market directly:

:::steps
1. Search your market: your categories or industries and your emirates.
2. Read the count: exact unless labelled "about" or "at least".
3. Check reachability: add Has filters for the channels you use.
4. Spot-check: open a sample of records you know, and see whether the details match.
:::

## Why coverage varies

- Some sectors publish more about themselves than others.
- Small local businesses often have fewer channels online.
- Some areas map to places more precisely than others.

## What isn't a source

UAEGTM doesn't scrape sources whose terms forbid it, and doesn't bypass logins, paywalls or bot checks to collect data.

> [!TIP] If an important segment looks thin, tell support which one. It helps UAEGTM prioritise new sources.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records stay current.

+++
n: 69
title: Business Data Accuracy and Updates
slug: business-data-accuracy-and-updates
category: privacy-data-and-security
description: What affects accuracy, how records are updated from newer sources, what "last seen" dates mean, and how to report a record that's wrong.
tags: accuracy, updates, last seen, data quality, corrections
related: understanding-data-sources-and-coverage, understanding-data-availability-and-limitations, contacting-uaegtm-support
seo: UAEGTM Business Data Accuracy and Updates | UAEGTM
meta: How accurate UAEGTM records are, how newer sources update them, what "last seen" dates mean, how email checks work at reveal and how to report errors.
+++
Business data changes all the time: people change jobs, shops move, companies rebrand. UAEGTM is built to show you how current each fact is and to improve as sources are refreshed, rather than claiming a single accuracy figure.

## What affects accuracy

| Factor | Effect |
|---|---|
| Age of the source | Older facts are more likely to have changed |
| What the source states | Some sources list a title, others a full profile |
| Matching | Careful matching avoids merging different people or businesses |
| Mapping | Places and categories are mapped, or sent to review, never guessed |

## Dates tell you how current a fact is

Dates such as **first seen**, **last seen** and **seen from** record when UAEGTM's files showed a fact, such as a job title. They're not hire or leave dates. A recent "last seen" means a recent source still showed it.

## How records are updated

When a newer source arrives, matching records are updated field by field. An older file never replaces newer values. Records that have been removed for privacy stay removed, even if a later source contains them.

## Claims are labelled

- An email a source calls "verified" is shown as the source's claim.
- Ratings, review counts and business status are what the source stated.
- UAEGTM's own Verified label appears only after its email check at reveal.

## Checking before you rely on a record

:::steps
1. Look at the dates: is the job title recently seen?
2. Check the channels: a business with several channels on file is usually easier to confirm.
3. Reveal only what you'll use: when email verification is on, emails that fail the check aren't revealed or charged.
4. Confirm the gap before pitching it: for Opportunity Finder results, search the business online.
:::

## Reporting an error

If a record is wrong, open a support request with the **Data or search results** topic. Include the record's name, the search you used and what's wrong. Never paste contact details you revealed into a public place to report them.

> [!NOTE] UAEGTM doesn't claim that every record is correct or complete. It shows what its sources hold, when they held it, and labels anything it hasn't checked itself.

## Next step

See how your workspace's data is kept separate in [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).

+++
n: 70
title: How Workspace Data Isolation Works
slug: how-workspace-data-isolation-works
category: privacy-data-and-security
description: How UAEGTM keeps each workspace's lists, credits, revealed details and activity separate, and why a workspace id from your browser is never trusted.
tags: isolation, workspace, security, permissions, privacy
related: understanding-workspaces, understanding-account-and-data-security, understanding-workspace-roles
seo: How UAEGTM Workspace Data Isolation Works | UAEGTM
meta: How UAEGTM keeps each workspace's lists, credits, revealed contacts, exports and activity apart, with server-side checks on every request.
+++
Each workspace in UAEGTM is a separate space. Its lists, credits, revealed details, exports, research and activity belong to it alone. This article explains how that separation is enforced.

## What belongs to a workspace

| Belongs to the workspace | Shared across UAEGTM |
|---|---|
| Lists, saved searches, the Pipeline | The published business records |
| Credits, limits, usage | The search filters and categories |
| Revealed and unlocked details | |
| Exports and their history | |
| Members, roles, policies, integrations | |

Every customer record carries its workspace, and every request is checked against it.

## Checked on the server, every time

When you do anything, UAEGTM's server checks:

:::steps
1. Who you are, from your signed-in session.
2. That you're a current member of the workspace.
3. That your role allows the action.
4. That the workspace's policies and limits allow it.
:::

The workspace your browser asks for is only a hint. If the server's checks don't pass, the request is refused, and it never reveals whether another workspace's list or record exists.

## Unlocks don't cross workspaces

A detail revealed in one workspace is unlocked only there. If you belong to two workspaces, revealing a contact in one doesn't reveal it in the other, and credits never move between them.

## Private inside a workspace

Some things are private even from your teammates:

- Private lists and your Saved lists.
- Your saved Habibi research.
- Your exports: only the creator can download them.
- Your Google and assistant connections.

## No impersonation

UAEGTM doesn't sign in as customers. The UAEGTM team uses a separate admin system with its own sign-in, and admin changes to a workspace need a recorded reason.

## AI assistants follow the same rules

An assistant connected through MCP works in one workspace, with your role's permissions, and every request passes the same checks. See [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).

> [!NOTE] Admins and owners can see workspace activity and usage, but they can't read your private lists, your research or your exports' files.

## Next step

Read [Understanding Account and Data Security](/help/articles/understanding-account-and-data-security) for how your account is protected.

+++
n: 71
title: Understanding Account and Data Security
slug: understanding-account-and-data-security
category: privacy-data-and-security
description: How UAEGTM protects your account and data: passwordless sign-in, sessions, bot checks, encryption of secrets, masked contact details and audit logs.
tags: security, sign in, sessions, encryption, audit
related: how-workspace-data-isolation-works, troubleshooting-login-issues, resetting-your-password-and-account-access
seo: Understanding UAEGTM Account and Data Security | UAEGTM
meta: How UAEGTM protects your account and data: passwordless sign-in links, Google sign-in, session control, bot checks, encrypted secrets and audit logs.
+++
UAEGTM is built so that the most common ways accounts get compromised don't apply, and so that sensitive data is protected even inside the product.

## Signing in without passwords

UAEGTM doesn't use passwords. You sign in with a link sent to your email, which works once and expires after 15 minutes, or with Google. There's no password to steal, reuse or reset.

## Sessions you control

You stay signed in on a device for up to 30 days without use. In **Settings → Login & security** you can see the devices signed in to your account and:

- **Sign out other devices**, keeping this one.
- **Sign out everywhere**, including this one.

## Protection on public pages

Sign-in and sign-up pages use a Cloudflare bot check and rate limits, so automated attempts are slowed and refused.

## How data is protected

| Protection | What it covers |
|---|---|
| Masking on the server | Contact values leave UAEGTM only when your workspace has unlocked them |
| Encrypted secrets | Integration secrets, such as a Slack webhook or a Google connection, are stored encrypted and never shown again |
| No stored exports | Export files are built as you download them and never kept |
| Hashed identifiers for removals | People who asked for removal are stored as one-way hashes |
| Security headers | Every page carries headers that limit what browsers allow |

## Audit trails

Reveals, exports and important workspace changes are logged with who and when, as identifiers. Logs never contain contact values or secrets.

## What you can do

- Sign in with your work email, not a shared mailbox.
- Review signed-in devices from time to time.
- Remove members who leave, and check assistant connections you no longer use.
- Keep the number of admins small.

> [!WARNING] UAEGTM will never ask you for a sign-in link, code or Google password by email, chat or phone. If someone does, don't share it, and tell support.

## Certifications

UAEGTM doesn't currently claim any security certification. This Help Center will say so if that changes.

## Next step

See how removal requests work in [How to Request Data Removal](/help/articles/how-to-request-data-removal).

+++
n: 72
title: How to Request Data Removal
slug: how-to-request-data-removal
category: privacy-data-and-security
description: How anyone can ask UAEGTM to remove their personal data, what happens after a request, and what customers see when a record is removed.
tags: data removal, opt out, privacy request, suppression, delete
related: understanding-privacy-and-data-rights, how-uaegtm-handles-business-data, contacting-uaegtm-support
seo: How to Request Data Removal from UAEGTM | UAEGTM
meta: How to ask UAEGTM to remove your personal data, what happens after the request, and why a removed record never comes back through later imports.
+++
Anyone can ask UAEGTM to remove their personal data, whether or not they're a UAEGTM customer. Removal applies to every workspace and lasts: a removed person or contact detail doesn't come back through a later import.

## How to ask

Email {{contact|the contact address shown on uaegtm.com}} with:

- Your name.
- The contact details you want removed, such as an email address or phone number.
- Optionally, the company you're associated with, to help find the record.

Customers can also open a support request with the **Privacy or data removal** topic.

## What happens next

:::steps
1. UAEGTM confirms the request: we may ask you to confirm it's you, so nobody can remove someone else.
2. The data is suppressed: the person or details are removed from search, reveals and exports for every workspace.
3. Future imports are checked: anything matching the removal is kept out of new imports.
4. We reply: you're told when it's done.
:::

## How removals stay removed

UAEGTM keeps a removal list that every search, reveal, export and import checks on the server. The list stores the removed identifiers only as one-way hashes, so it doesn't become a new copy of your details. Removals are also journalled separately, so even restoring an old backup can't bring removed data back.

## What customers see

In a customer's lists, a removed record shows as **No longer available**. It can't be revealed or exported, and they aren't charged for it. Details a workspace revealed before the removal no longer appear in UAEGTM.

> [!NOTE] A removal covers UAEGTM. It doesn't reach copies a customer exported before the removal. If you're contacted by a business using an earlier export, you can ask that business directly to stop.

## Business details

Information about a business itself, such as a company name, industry or website, isn't personal data in the same way. Ask about it through the same address, and the team will look at what can be changed.

## Next step

Read [Understanding Privacy and Data Rights](/help/articles/understanding-privacy-and-data-rights) for the rights behind these requests.

+++
n: 73
title: Understanding Privacy and Data Rights
slug: understanding-privacy-and-data-rights
category: privacy-data-and-security
description: The privacy laws UAEGTM designs around, the rights people have over their data, and the responsibilities customers take on when they use contacts.
tags: privacy, data rights, pdpl, gdpr, responsibilities
related: how-to-request-data-removal, how-uaegtm-handles-business-data, understanding-contact-reveals
seo: Understanding Privacy and Data Rights at UAEGTM | UAEGTM
meta: The privacy laws UAEGTM designs around, the rights people have over their personal data, and the responsibilities customers take on when using contacts.
+++
UAEGTM holds personal data about people in the UAE, such as professionals' work emails. This article explains the laws UAEGTM designs around, the rights people have, and what customers are responsible for.

> [!NOTE] This article is general information, not legal advice. If you need to know how a law applies to your business, ask a lawyer.

## The laws UAEGTM designs around

| Law | Where it applies |
|---|---|
| UAE Personal Data Protection Law (Federal Decree-Law No. 45 of 2021) | Most of the UAE, including mainland and many free zones |
| DIFC Data Protection Law (No. 5 of 2020) | The Dubai International Financial Centre |
| ADGM Data Protection Regulations 2021 | Abu Dhabi Global Market |
| GDPR | Where people in the EU are involved |

UAEGTM builds its data handling as if these rules fully apply.

## Rights people have

Depending on the law that applies, people can generally:

- **Know** what data is held about them and where it came from.
- **Correct** data that's wrong.
- **Remove** their data, or object to its use.

To use any of these rights with UAEGTM, email {{contact|the contact address shown on uaegtm.com}}, or see [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## How UAEGTM supports these rights

- Every source is recorded with how it was collected.
- Removal requests take effect across every workspace and stay in effect.
- Reveals and exports are logged, so use can be traced.
- No special-category data, such as religion or health, is held.

## What customers are responsible for

When your workspace reveals or exports contact details, your business decides how they're used. That means:

- Having a lawful reason to contact the people you reveal.
- Making your messages relevant to their work.
- Honouring anyone who asks you to stop, and removing them from your lists and CRM.
- Keeping exported files secure and sharing them only with people who need them.

> [!WARNING] Exported files leave UAEGTM's protections. A removal request at UAEGTM can't reach a file you exported earlier, so keep your own records up to date.

## Questions

For a question about UAEGTM's handling of personal data, email {{contact|the contact address shown on uaegtm.com}}. The same address handles support and privacy requests.

## Next step

Review the apps connected to your account in [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).

+++
n: 74
title: Managing Connected Application Permissions
slug: managing-connected-application-permissions
category: privacy-data-and-security
description: Review and remove the apps connected to your UAEGTM account: AI assistants, Google Sheets and Slack, and what each one can access.
tags: connected apps, permissions, revoke, mcp, google, slack
related: understanding-mcp-tools-and-permissions, managing-and-troubleshooting-integrations, understanding-account-and-data-security
seo: Managing Connected Application Permissions | UAEGTM
meta: Review and revoke the apps connected to UAEGTM: AI assistants through MCP, your Google Sheets connection and Slack, and what each one can access.
+++
Connected applications are outside tools you've allowed to work with UAEGTM: AI assistants, your Google account for Sheets exports and the workspace's Slack channel. Review them regularly and remove what you don't use.

## Where to find them

All of them are in **Settings → Integrations**.

| Connection | Whose it is | What it can access |
|---|---|---|
| AI assistants (MCP) | Yours, per workspace | The permissions you granted, within your role, in one workspace |
| Google Sheets | Yours, per workspace | Spreadsheets UAEGTM creates or you pick, and your Google email |
| Slack | The workspace's, set by the owner | Posting alert messages to one channel |

## Reviewing AI assistants

Each assistant connection shows its name, when it was connected and when it was last used. Owners see every member's connections; members see their own.

:::steps
1. Open Settings, then Integrations, and find AI Assistants (MCP).
2. Check each connection: do you recognise it, and is it still used?
3. Choose Disconnect on any you don't need. Access stops immediately.
:::

The assistant loses access to that workspace at once. You can connect it again later, choosing permissions afresh.

## Changing an assistant's permissions

Permissions are chosen when you connect. To change them, for example to switch on reveals, disconnect and connect again, then tick the permissions you want on UAEGTM's consent page.

## Your Google connection

Disconnecting Google removes UAEGTM's access to your Google account. Spreadsheets already exported stay in your Drive. You can also remove UAEGTM in your Google account's own security settings.

## Slack

Only the owner can connect, change or disconnect Slack. Slack receives short alerts, never records or contact details.

## When someone leaves

Removing a member from the workspace ends their access, including any assistant they connected to that workspace: every request checks that the person is still a member.

> [!TIP] Make reviewing connections part of offboarding. When someone leaves, remove them from Team, then check Integrations for anything they set up.

## Next step

Manage your own account in [Managing Your Account Profile](/help/articles/managing-your-account-profile).
