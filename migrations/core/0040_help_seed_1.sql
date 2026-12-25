-- Help Center starter articles 1-20 (founder brief, 2026-12-25). GENERATED from content/help by
-- scripts/help/seed-sql.ts; content.test.ts checks it still matches. Later edits happen in Admin → Help Center.
-- Rollback: DELETE FROM help_revisions/help_articles WHERE id LIKE 'hr_%'/'ha_%' for these slugs, then help_categories WHERE id LIKE 'hc_%'.

INSERT INTO help_categories (id, slug, title, description, icon, position, visible, created_at, updated_at) VALUES
  ('hc_getting-started', 'getting-started', 'Getting Started', 'Create your account, set up a workspace and run your first search.', 'rocket', 1, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_uaegtm-databases', 'uaegtm-databases', 'UAEGTM Databases', 'What the B2B and Local Business databases hold, and what a record can include.', 'database', 2, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_search-and-opportunity-finder', 'search-and-opportunity-finder', 'Search & Opportunity Finder', 'Filters, Has and Doesn''t have, and finding businesses with gaps in their online presence.', 'search', 3, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_habibi-research-assistant', 'habibi-research-assistant', 'Habibi Research Assistant', 'Turn what you sell into suggested audiences, emirates and real searches.', 'sparkles', 4, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_pricing-credits-and-payments', 'pricing-credits-and-payments', 'Pricing, Credits & Payments', 'Credit packages, what reveals cost, credit expiry and payments.', 'coins', 5, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_workspace-and-team-management', 'workspace-and-team-management', 'Workspace & Team Management', 'Workspaces, roles, invitations, usage reports and spending limits.', 'users', 6, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_integrations-and-mcp', 'integrations-and-mcp', 'Integrations & MCP', 'Google Sheets, Slack alerts, and Claude or ChatGPT through MCP.', 'plug', 7, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_lists-reveals-and-exports', 'lists-reveals-and-exports', 'Lists, Reveals & Exports', 'Save records to lists, reveal contact details and export what you need.', 'list', 8, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_privacy-data-and-security', 'privacy-data-and-security', 'Privacy, Data & Security', 'How business data is handled, kept separate and removed on request.', 'shield', 9, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'),
  ('hc_account-and-troubleshooting', 'account-and-troubleshooting', 'Account & Troubleshooting', 'Your profile, signing in, and fixing common search, credit and payment problems.', 'life-buoy', 10, 1, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-is-uaegtm', 'what-is-uaegtm', 'hc_getting-started', 'What Is UAEGTM?', 'What UAEGTM is, the three databases it searches, and how teams use it to find UAE companies, decision-makers and local businesses.', 'UAEGTM is a business intelligence platform built for the United Arab Emirates. Sales teams, agencies, recruiters and founders use it to find the companies, decision-makers and local businesses they want to work with, across all seven emirates, and to turn them into focused lists.

## Three databases in one workspace

UAEGTM searches three kinds of records, each with its own page in the app:

| Search | What it holds | Typical use |
|---|---|---|
| People | Professionals at UAE companies, with job title, seniority and function | Finding the person who owns a decision |
| Companies | UAE companies, with industry, size, founding year and headquarters | Building an account list for a territory |
| Local businesses | Shops, clinics, salons, restaurants and other establishments | Finding businesses by category and area |

People and Companies together make up the B2B database. Local businesses is a separate database with its own categories, areas and online channels. Read [Understanding the UAE B2B Database](/help/articles/understanding-the-uae-b2b-database) and [Understanding the Local Business Database](/help/articles/understanding-the-local-business-database) for the detail.

## What you can do

- **Search and filter** by emirate, industry or category, company size, job title and more. Searching and browsing results is free.
- **Find gaps** with Opportunity Finder, for example businesses with an Instagram page but no website.
- **Ask Habibi**, UAEGTM''s research assistant, to turn a plain-language request into filters, or to suggest which kinds of businesses fit what you sell.
- **Save records to lists** your team can share, tag and come back to.
- **Reveal contact details** such as a work email or phone number when you need them. This uses credits.
- **Export** the records you choose as a CSV file.

## How paying works

UAEGTM is pay as you go. You buy a one-time credit package and spend credits only when you reveal a contact detail or export records. There''s no subscription and nothing renews. You always see the cost before you confirm, and a detail your workspace has already revealed is never charged again. See [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).

## What to expect from a record

Records hold what our sources hold, so not every record has every field. One company may have a revenue figure and a direct line on file, another only a name, an industry and an emirate. [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) explains what to expect.

> [!NOTE] UAEGTM is preparing to launch. While customer accounts are opening, sign-up may show that new accounts aren''t open yet.

## Next step

New here? Follow [Your First Prospecting Workflow](/help/articles/your-first-prospecting-workflow) to go from an empty workspace to a saved list in a few minutes.
', 'UAEGTM team', 'published', 1, 1, 1, '["overview","databases","people","companies","local businesses"]', '["understanding-uaegtms-main-features","your-first-prospecting-workflow","what-are-uaegtm-credits"]', 'What Is UAEGTM? UAE Business Intelligence | UAEGTM', 'UAEGTM is a UAE business intelligence platform: search companies, decision-makers and local businesses across the seven emirates, then reveal what you need.', 'what is uaegtm what uaegtm is the three databases it searches and how teams use it to find uae companies decision-makers and local businesses overview databases people companies local businesses getting started uaegtm is a business intelligence platform built for the united arab emirates sales teams agencies recruiters and founders use it to find the companies decision-makers and local businesses they want to work with across all seven emirates and to turn them into focused lists three databases in one workspace uaegtm searches three kinds of records each with its own page in the app search what it holds typical use people professionals at uae companies with job title seniority and function finding the person who owns a decision companies uae companies with industry size founding year and headquarters building an account list for a territory local businesses shops clinics salons restaurants and other establishments finding businesses by category and area people and companies together make up the b2b database local businesses is a separate database with its own categories areas and online channels read understanding the uae b2b database and understanding the local business database for the detail what you can do search and filter by emirate industry or category company size job title and more searching and browsing results is free find gaps with opportunity finder for example businesses with an instagram page but no website ask habibi uaegtm''s research assistant to turn a plain-language request into filters or to suggest which kinds of businesses fit what you sell save records to lists your team can share tag and come back to reveal contact details such as a work email or phone number when you need them this uses credits export the records you choose as a csv file how paying works uaegtm is pay as you go you buy a one-time credit package and spend credits only when you reveal a contact detail or export records there''s no subscription and nothing renews you always see the cost before you confirm and a detail your workspace has already revealed is never charged again see what are uaegtm credits what to expect from a record records hold what our sources hold so not every record has every field one company may have a revenue figure and a direct line on file another only a name an industry and an emirate understanding data availability and limitations explains what to expect uaegtm is preparing to launch while customer accounts are opening sign-up may show that new accounts aren''t open yet next step new here follow your first prospecting workflow to go from an empty workspace to a saved list in a few minutes', 410, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-is-uaegtm', 'ha_what-is-uaegtm', 'What Is UAEGTM?', 'What UAEGTM is, the three databases it searches, and how teams use it to find UAE companies, decision-makers and local businesses.', 'UAEGTM is a business intelligence platform built for the United Arab Emirates. Sales teams, agencies, recruiters and founders use it to find the companies, decision-makers and local businesses they want to work with, across all seven emirates, and to turn them into focused lists.

## Three databases in one workspace

UAEGTM searches three kinds of records, each with its own page in the app:

| Search | What it holds | Typical use |
|---|---|---|
| People | Professionals at UAE companies, with job title, seniority and function | Finding the person who owns a decision |
| Companies | UAE companies, with industry, size, founding year and headquarters | Building an account list for a territory |
| Local businesses | Shops, clinics, salons, restaurants and other establishments | Finding businesses by category and area |

People and Companies together make up the B2B database. Local businesses is a separate database with its own categories, areas and online channels. Read [Understanding the UAE B2B Database](/help/articles/understanding-the-uae-b2b-database) and [Understanding the Local Business Database](/help/articles/understanding-the-local-business-database) for the detail.

## What you can do

- **Search and filter** by emirate, industry or category, company size, job title and more. Searching and browsing results is free.
- **Find gaps** with Opportunity Finder, for example businesses with an Instagram page but no website.
- **Ask Habibi**, UAEGTM''s research assistant, to turn a plain-language request into filters, or to suggest which kinds of businesses fit what you sell.
- **Save records to lists** your team can share, tag and come back to.
- **Reveal contact details** such as a work email or phone number when you need them. This uses credits.
- **Export** the records you choose as a CSV file.

## How paying works

UAEGTM is pay as you go. You buy a one-time credit package and spend credits only when you reveal a contact detail or export records. There''s no subscription and nothing renews. You always see the cost before you confirm, and a detail your workspace has already revealed is never charged again. See [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).

## What to expect from a record

Records hold what our sources hold, so not every record has every field. One company may have a revenue figure and a direct line on file, another only a name, an industry and an emirate. [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) explains what to expect.

> [!NOTE] UAEGTM is preparing to launch. While customer accounts are opening, sign-up may show that new accounts aren''t open yet.

## Next step

New here? Follow [Your First Prospecting Workflow](/help/articles/your-first-prospecting-workflow) to go from an empty workspace to a saved list in a few minutes.
', '{"slug":"what-is-uaegtm","categoryId":"hc_getting-started","tags":["overview","databases","people","companies","local businesses"],"related":["understanding-uaegtms-main-features","your-first-prospecting-workflow","what-are-uaegtm-credits"],"seoTitle":"What Is UAEGTM? UAE Business Intelligence | UAEGTM","metaDescription":"UAEGTM is a UAE business intelligence platform: search companies, decision-makers and local businesses across the seven emirates, then reveal what you need."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_creating-your-uaegtm-account', 'creating-your-uaegtm-account', 'hc_getting-started', 'Creating Your UAEGTM Account', 'Sign up with an email link or your Google account. There''s no password to create or remember.', 'Creating a UAEGTM account takes about a minute. There''s no password: you sign up with a secure link sent to your email, or with your Google account.

## Sign up

:::steps
1. Open the sign-up page: choose **Get started** or **Create account** on uaegtm.com.
2. Choose how to sign up: enter your work email and choose **Email me a sign-in link**, or choose **Sign up with Google**.
3. Pass the quick bot check: a small Cloudflare check runs on the page. Wait for it to finish before you continue.
4. Open the link: check your inbox and open the link we sent. It works once and expires after 15 minutes.
5. Set up your workspace: you land in a short setup that asks for your name, your company and the markets you focus on.
:::

> [!TIP] Use your work email, like name@company.ae. It''s the address your team will invite and recognise, and it keeps your UAEGTM account separate from personal sign-ins.

## Email link or Google?

Both create the same kind of account. One verified email address belongs to one UAEGTM account, so if you first sign up with a link and later choose Google with the same address, you reach the same account.

| | Email link | Google |
|---|---|---|
| What you need | Access to your inbox | A Google account with a verified email |
| Each sign-in | A new link, valid for 15 minutes | One click |
| Good for | Any company mailbox | Teams on Google Workspace |

Google can only be used when Google has verified the email address. If it hasn''t, UAEGTM asks you to use an email link instead.

## After you sign up

You stay signed in on that browser for up to 30 days, unless you sign out. Your account is yours alone; the work you do lives in a **workspace**, which you create during setup or join through an invitation. Read [Setting Up Your Workspace](/help/articles/setting-up-your-workspace) for the setup steps.

## If sign-up isn''t open

UAEGTM controls who can register while it prepares to launch. The sign-up page tells you which applies:

- **Sign-ups open soon**: new accounts aren''t open yet.
- **Invitation only, for now**: only invited teams can join. Use the link in your invitation email.
- **Down for maintenance**: try again shortly.

## Nothing arrived?

Check your spam folder, make sure the address is spelled correctly, then send a new link. Links expire after 15 minutes and work only once. If you keep seeing "Too many attempts", wait a few minutes before trying again. [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues) covers the other messages you may see.
', 'UAEGTM team', 'published', 0, 1, 2, '["sign up","account","google","email link","register"]', '["setting-up-your-workspace","troubleshooting-login-issues","resetting-your-password-and-account-access"]', 'Creating Your UAEGTM Account: Email Link or Google | UAEGTM', 'How to create a UAEGTM account with a secure email link or Google sign-in, what happens after you sign up, and what to do if sign-up isn''t open.', 'creating your uaegtm account sign up with an email link or your google account there''s no password to create or remember sign up account google email link register getting started creating a uaegtm account takes about a minute there''s no password you sign up with a secure link sent to your email or with your google account sign up open the sign-up page choose get started or create account on uaegtm com choose how to sign up enter your work email and choose email me a sign-in link or choose sign up with google pass the quick bot check a small cloudflare check runs on the page wait for it to finish before you continue open the link check your inbox and open the link we sent it works once and expires after 15 minutes set up your workspace you land in a short setup that asks for your name your company and the markets you focus on use your work email like name company ae it''s the address your team will invite and recognise and it keeps your uaegtm account separate from personal sign-ins email link or google both create the same kind of account one verified email address belongs to one uaegtm account so if you first sign up with a link and later choose google with the same address you reach the same account email link google what you need access to your inbox a google account with a verified email each sign-in a new link valid for 15 minutes one click good for any company mailbox teams on google workspace google can only be used when google has verified the email address if it hasn''t uaegtm asks you to use an email link instead after you sign up you stay signed in on that browser for up to 30 days unless you sign out your account is yours alone the work you do lives in a workspace which you create during setup or join through an invitation read setting up your workspace for the setup steps if sign-up isn''t open uaegtm controls who can register while it prepares to launch the sign-up page tells you which applies sign-ups open soon new accounts aren''t open yet invitation only for now only invited teams can join use the link in your invitation email down for maintenance try again shortly nothing arrived check your spam folder make sure the address is spelled correctly then send a new link links expire after 15 minutes and work only once if you keep seeing too many attempts wait a few minutes before trying again troubleshooting login issues covers the other messages you may see', 410, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_creating-your-uaegtm-account', 'ha_creating-your-uaegtm-account', 'Creating Your UAEGTM Account', 'Sign up with an email link or your Google account. There''s no password to create or remember.', 'Creating a UAEGTM account takes about a minute. There''s no password: you sign up with a secure link sent to your email, or with your Google account.

## Sign up

:::steps
1. Open the sign-up page: choose **Get started** or **Create account** on uaegtm.com.
2. Choose how to sign up: enter your work email and choose **Email me a sign-in link**, or choose **Sign up with Google**.
3. Pass the quick bot check: a small Cloudflare check runs on the page. Wait for it to finish before you continue.
4. Open the link: check your inbox and open the link we sent. It works once and expires after 15 minutes.
5. Set up your workspace: you land in a short setup that asks for your name, your company and the markets you focus on.
:::

> [!TIP] Use your work email, like name@company.ae. It''s the address your team will invite and recognise, and it keeps your UAEGTM account separate from personal sign-ins.

## Email link or Google?

Both create the same kind of account. One verified email address belongs to one UAEGTM account, so if you first sign up with a link and later choose Google with the same address, you reach the same account.

| | Email link | Google |
|---|---|---|
| What you need | Access to your inbox | A Google account with a verified email |
| Each sign-in | A new link, valid for 15 minutes | One click |
| Good for | Any company mailbox | Teams on Google Workspace |

Google can only be used when Google has verified the email address. If it hasn''t, UAEGTM asks you to use an email link instead.

## After you sign up

You stay signed in on that browser for up to 30 days, unless you sign out. Your account is yours alone; the work you do lives in a **workspace**, which you create during setup or join through an invitation. Read [Setting Up Your Workspace](/help/articles/setting-up-your-workspace) for the setup steps.

## If sign-up isn''t open

UAEGTM controls who can register while it prepares to launch. The sign-up page tells you which applies:

- **Sign-ups open soon**: new accounts aren''t open yet.
- **Invitation only, for now**: only invited teams can join. Use the link in your invitation email.
- **Down for maintenance**: try again shortly.

## Nothing arrived?

Check your spam folder, make sure the address is spelled correctly, then send a new link. Links expire after 15 minutes and work only once. If you keep seeing "Too many attempts", wait a few minutes before trying again. [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues) covers the other messages you may see.
', '{"slug":"creating-your-uaegtm-account","categoryId":"hc_getting-started","tags":["sign up","account","google","email link","register"],"related":["setting-up-your-workspace","troubleshooting-login-issues","resetting-your-password-and-account-access"],"seoTitle":"Creating Your UAEGTM Account: Email Link or Google | UAEGTM","metaDescription":"How to create a UAEGTM account with a secure email link or Google sign-in, what happens after you sign up, and what to do if sign-up isn''t open."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_setting-up-your-workspace', 'setting-up-your-workspace', 'hc_getting-started', 'Setting Up Your Workspace', 'The five setup steps after you sign up: your profile, your workspace, your target market, your preferences and the finish.', 'The first time you sign in, UAEGTM walks you through a short setup, one step at a time. Each step is saved when you choose **Continue**, so you can stop and pick up where you left off.

## The five steps

:::steps
1. Your profile: your full name, and optionally your job title and phone number. Your name is the only required detail.
2. Set up your workspace: the workspace name, your company website, your industry, your company size and your role in the company.
3. Choose your target market: **All UAE**, or the emirates you focus on. Choose at least one.
4. Your preferences: the business types and contact levels you''re looking for, and any keywords. These shape suggestions; you can still search everything.
5. You''re all set: a summary of what was set up, including a free trial if one was started.
:::

## What a workspace is

A workspace is where your team''s work lives: lists, saved searches, exports, credits and members. You''re its **owner** when you create it. Everything in it belongs to the workspace rather than to you personally, so the team keeps its lists even when people change. See [Understanding Workspaces](/help/articles/understanding-workspaces).

## Joining instead of creating

If a colleague invited you, open the link in the invitation email instead of creating a new workspace. Invitations are for the invited address only, work once and are valid for 7 days. [Inviting Team Members](/help/articles/inviting-team-members) explains how they work from the owner''s side.

## The free trial

When UAEGTM''s free trial is switched on, a new workspace receives trial credits during setup, and the last step shows how many and when they end. Unused trial credits expire when the trial ends. The trial isn''t always available: [How the Free Trial Works](/help/articles/how-the-free-trial-works) explains the current rules.

## Changing things later

Nothing in setup is permanent:

- Your name, job title and phone: **Settings → Profile**.
- The workspace name, website and other details: **Settings → General** (owners and admins).
- Your target markets and preferences: **Settings → Preferences**, which also holds your search defaults, time zone and date format.

> [!NOTE] Preferences tune what UAEGTM suggests first. They never hide records: a search with your own filters always covers the whole database.

## Skipping ahead

Once your workspace exists, you can skip the remaining steps and finish later. Home shows a **Finish setup** reminder until every step is done.

## Next step

Open [Understanding the UAEGTM Dashboard](/help/articles/understanding-the-uaegtm-dashboard) to see what''s on Home, then run [your first business search](/help/articles/how-to-start-your-first-business-search).
', 'UAEGTM team', 'published', 0, 1, 3, '["onboarding","setup","workspace","target market","preferences"]', '["understanding-workspaces","inviting-team-members","understanding-the-uaegtm-dashboard"]', 'Setting Up Your UAEGTM Workspace in Five Steps | UAEGTM', 'Walk through UAEGTM''s first-time setup: your profile, workspace details, the emirates you target and your search preferences, plus what you can change later.', 'setting up your workspace the five setup steps after you sign up your profile your workspace your target market your preferences and the finish onboarding setup workspace target market preferences getting started the first time you sign in uaegtm walks you through a short setup one step at a time each step is saved when you choose continue so you can stop and pick up where you left off the five steps your profile your full name and optionally your job title and phone number your name is the only required detail set up your workspace the workspace name your company website your industry your company size and your role in the company choose your target market all uae or the emirates you focus on choose at least one your preferences the business types and contact levels you''re looking for and any keywords these shape suggestions you can still search everything you''re all set a summary of what was set up including a free trial if one was started what a workspace is a workspace is where your team''s work lives lists saved searches exports credits and members you''re its owner when you create it everything in it belongs to the workspace rather than to you personally so the team keeps its lists even when people change see understanding workspaces joining instead of creating if a colleague invited you open the link in the invitation email instead of creating a new workspace invitations are for the invited address only work once and are valid for 7 days inviting team members explains how they work from the owner''s side the free trial when uaegtm''s free trial is switched on a new workspace receives trial credits during setup and the last step shows how many and when they end unused trial credits expire when the trial ends the trial isn''t always available how the free trial works explains the current rules changing things later nothing in setup is permanent your name job title and phone settings profile the workspace name website and other details settings general owners and admins your target markets and preferences settings preferences which also holds your search defaults time zone and date format preferences tune what uaegtm suggests first they never hide records a search with your own filters always covers the whole database skipping ahead once your workspace exists you can skip the remaining steps and finish later home shows a finish setup reminder until every step is done next step open understanding the uaegtm dashboard to see what''s on home then run your first business search', 398, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_setting-up-your-workspace', 'ha_setting-up-your-workspace', 'Setting Up Your Workspace', 'The five setup steps after you sign up: your profile, your workspace, your target market, your preferences and the finish.', 'The first time you sign in, UAEGTM walks you through a short setup, one step at a time. Each step is saved when you choose **Continue**, so you can stop and pick up where you left off.

## The five steps

:::steps
1. Your profile: your full name, and optionally your job title and phone number. Your name is the only required detail.
2. Set up your workspace: the workspace name, your company website, your industry, your company size and your role in the company.
3. Choose your target market: **All UAE**, or the emirates you focus on. Choose at least one.
4. Your preferences: the business types and contact levels you''re looking for, and any keywords. These shape suggestions; you can still search everything.
5. You''re all set: a summary of what was set up, including a free trial if one was started.
:::

## What a workspace is

A workspace is where your team''s work lives: lists, saved searches, exports, credits and members. You''re its **owner** when you create it. Everything in it belongs to the workspace rather than to you personally, so the team keeps its lists even when people change. See [Understanding Workspaces](/help/articles/understanding-workspaces).

## Joining instead of creating

If a colleague invited you, open the link in the invitation email instead of creating a new workspace. Invitations are for the invited address only, work once and are valid for 7 days. [Inviting Team Members](/help/articles/inviting-team-members) explains how they work from the owner''s side.

## The free trial

When UAEGTM''s free trial is switched on, a new workspace receives trial credits during setup, and the last step shows how many and when they end. Unused trial credits expire when the trial ends. The trial isn''t always available: [How the Free Trial Works](/help/articles/how-the-free-trial-works) explains the current rules.

## Changing things later

Nothing in setup is permanent:

- Your name, job title and phone: **Settings → Profile**.
- The workspace name, website and other details: **Settings → General** (owners and admins).
- Your target markets and preferences: **Settings → Preferences**, which also holds your search defaults, time zone and date format.

> [!NOTE] Preferences tune what UAEGTM suggests first. They never hide records: a search with your own filters always covers the whole database.

## Skipping ahead

Once your workspace exists, you can skip the remaining steps and finish later. Home shows a **Finish setup** reminder until every step is done.

## Next step

Open [Understanding the UAEGTM Dashboard](/help/articles/understanding-the-uaegtm-dashboard) to see what''s on Home, then run [your first business search](/help/articles/how-to-start-your-first-business-search).
', '{"slug":"setting-up-your-workspace","categoryId":"hc_getting-started","tags":["onboarding","setup","workspace","target market","preferences"],"related":["understanding-workspaces","inviting-team-members","understanding-the-uaegtm-dashboard"],"seoTitle":"Setting Up Your UAEGTM Workspace in Five Steps | UAEGTM","metaDescription":"Walk through UAEGTM''s first-time setup: your profile, workspace details, the emirates you target and your search preferences, plus what you can change later."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-the-uaegtm-dashboard', 'understanding-the-uaegtm-dashboard', 'hc_getting-started', 'Understanding the UAEGTM Dashboard', 'What Home shows: Habibi, shortcuts to common searches, your recent workspace activity and the credit balance in the top bar.', 'Home is the first page you see after signing in. It''s a starting point rather than a report: it gets you into a search quickly and shows what your team has been doing.

## What''s on Home

### Habibi

When Habibi is switched on for UAEGTM, the top of Home holds a box where you can ask for what you''re looking for in plain English, for example "CFOs in Dubai at companies with 100+ employees". Habibi turns the request into search filters and shows exactly which filters it applied and how many records match. Nothing is revealed or charged. Read [Introducing Habibi AI](/help/articles/introducing-habibi-ai).

### Quick links

Shortcuts open the main jobs directly:

| Link | Opens |
|---|---|
| Explore UAE businesses | The Local businesses search |
| Find decision-makers | The People search |
| Build prospect lists | Your lists |
| Company research | The Companies search |

### Recent activity

Saved searches, lists and exports from your workspace appear here with when they happened, so you can return to work in progress. A new workspace shows "No activity yet" until someone saves something. If a record or list you saved is no longer available, it''s labelled that way rather than silently disappearing.

### Finish setup

If you skipped part of the first-time setup, a reminder sits on Home until it''s done. See [Setting Up Your Workspace](/help/articles/setting-up-your-workspace).

## The top bar

The top bar is visible on every page of the app:

- **Credits** shows the workspace''s available balance. Choose it to open **Credits & usage**. If some credits are reserved by an export in progress, the label says so.
- **Your account menu** holds your profile, settings, the Help Center and sign out.

> [!NOTE] The credit balance belongs to the workspace, not to you. Everyone in the workspace spends from the same balance, within any limits the owner sets. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## What Home doesn''t show

Home doesn''t show counts of the whole database or charts of your market. Those come from searches, where every count matches the filters you choose. To size a market, open a search and apply filters: the result count updates as you go.

## Next step

Learn the sidebar in [How to Navigate the Platform](/help/articles/how-to-navigate-the-platform), or go straight to [How to Start Your First Business Search](/help/articles/how-to-start-your-first-business-search).
', 'UAEGTM team', 'published', 0, 1, 4, '["home","dashboard","habibi","activity","credits"]', '["how-to-navigate-the-platform","introducing-habibi-ai","how-to-start-your-first-business-search"]', 'Understanding the UAEGTM Dashboard (Home) | UAEGTM', 'A tour of UAEGTM''s Home page: asking Habibi, quick links to searches, recent activity from your workspace and the credit balance shown in the top bar.', 'understanding the uaegtm dashboard what home shows habibi shortcuts to common searches your recent workspace activity and the credit balance in the top bar home dashboard habibi activity credits getting started home is the first page you see after signing in it''s a starting point rather than a report it gets you into a search quickly and shows what your team has been doing what''s on home habibi when habibi is switched on for uaegtm the top of home holds a box where you can ask for what you''re looking for in plain english for example cfos in dubai at companies with 100 employees habibi turns the request into search filters and shows exactly which filters it applied and how many records match nothing is revealed or charged read introducing habibi ai quick links shortcuts open the main jobs directly link opens explore uae businesses the local businesses search find decision-makers the people search build prospect lists your lists company research the companies search recent activity saved searches lists and exports from your workspace appear here with when they happened so you can return to work in progress a new workspace shows no activity yet until someone saves something if a record or list you saved is no longer available it''s labelled that way rather than silently disappearing finish setup if you skipped part of the first-time setup a reminder sits on home until it''s done see setting up your workspace the top bar the top bar is visible on every page of the app credits shows the workspace''s available balance choose it to open credits usage if some credits are reserved by an export in progress the label says so your account menu holds your profile settings the help center and sign out the credit balance belongs to the workspace not to you everyone in the workspace spends from the same balance within any limits the owner sets see understanding workspace spending limits what home doesn''t show home doesn''t show counts of the whole database or charts of your market those come from searches where every count matches the filters you choose to size a market open a search and apply filters the result count updates as you go next step learn the sidebar in how to navigate the platform or go straight to how to start your first business search', 361, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-the-uaegtm-dashboard', 'ha_understanding-the-uaegtm-dashboard', 'Understanding the UAEGTM Dashboard', 'What Home shows: Habibi, shortcuts to common searches, your recent workspace activity and the credit balance in the top bar.', 'Home is the first page you see after signing in. It''s a starting point rather than a report: it gets you into a search quickly and shows what your team has been doing.

## What''s on Home

### Habibi

When Habibi is switched on for UAEGTM, the top of Home holds a box where you can ask for what you''re looking for in plain English, for example "CFOs in Dubai at companies with 100+ employees". Habibi turns the request into search filters and shows exactly which filters it applied and how many records match. Nothing is revealed or charged. Read [Introducing Habibi AI](/help/articles/introducing-habibi-ai).

### Quick links

Shortcuts open the main jobs directly:

| Link | Opens |
|---|---|
| Explore UAE businesses | The Local businesses search |
| Find decision-makers | The People search |
| Build prospect lists | Your lists |
| Company research | The Companies search |

### Recent activity

Saved searches, lists and exports from your workspace appear here with when they happened, so you can return to work in progress. A new workspace shows "No activity yet" until someone saves something. If a record or list you saved is no longer available, it''s labelled that way rather than silently disappearing.

### Finish setup

If you skipped part of the first-time setup, a reminder sits on Home until it''s done. See [Setting Up Your Workspace](/help/articles/setting-up-your-workspace).

## The top bar

The top bar is visible on every page of the app:

- **Credits** shows the workspace''s available balance. Choose it to open **Credits & usage**. If some credits are reserved by an export in progress, the label says so.
- **Your account menu** holds your profile, settings, the Help Center and sign out.

> [!NOTE] The credit balance belongs to the workspace, not to you. Everyone in the workspace spends from the same balance, within any limits the owner sets. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## What Home doesn''t show

Home doesn''t show counts of the whole database or charts of your market. Those come from searches, where every count matches the filters you choose. To size a market, open a search and apply filters: the result count updates as you go.

## Next step

Learn the sidebar in [How to Navigate the Platform](/help/articles/how-to-navigate-the-platform), or go straight to [How to Start Your First Business Search](/help/articles/how-to-start-your-first-business-search).
', '{"slug":"understanding-the-uaegtm-dashboard","categoryId":"hc_getting-started","tags":["home","dashboard","habibi","activity","credits"],"related":["how-to-navigate-the-platform","introducing-habibi-ai","how-to-start-your-first-business-search"],"seoTitle":"Understanding the UAEGTM Dashboard (Home) | UAEGTM","metaDescription":"A tour of UAEGTM''s Home page: asking Habibi, quick links to searches, recent activity from your workspace and the credit balance shown in the top bar."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-to-start-your-first-business-search', 'how-to-start-your-first-business-search', 'hc_getting-started', 'How to Start Your First Business Search', 'Pick the right search, add two or three filters, read the results and save what you find, without spending any credits.', 'Your first search costs nothing. Searching, filtering and browsing results are free; credits are used only when you reveal a contact detail or export.

## Choose the right search

| If you''re looking for | Open |
|---|---|
| A person in a role, such as a procurement manager | People |
| Companies in a sector or size band | Companies |
| Shops, clinics, restaurants and other establishments | Local businesses |

All three are under **Search & discover** in the sidebar.

## Run the search

:::steps
1. Open the search: for this example, choose **Companies**.
2. Add a filter: under **HQ emirate**, choose **Dubai**. The results and the count update straight away.
3. Add another: under **Industry**, choose a sector such as **Logistics**. Values in different filters combine, so you now see logistics companies headquartered in Dubai.
4. Narrow by size: set **Employees** to a range, for example 50 to 500.
5. Open a record: choose a company name to see its profile, the people UAEGTM holds for it and which contact channels are on file.
:::

> [!TIP] Choosing several values in one filter matches any of them. Choosing **Dubai** and **Sharjah** under HQ emirate shows companies in either emirate.

## Read the results

- **The count** above the results is exact for your filters unless it''s labelled "about" (an estimate) or "at least" (a lower bound).
- **Contact channels** show what''s on file, such as a website, LinkedIn page or phone. The values themselves stay hidden until revealed.
- **Ranges** such as Employees or Founded only match records that hold that figure. A company with no employee count on file is left out of a size filter.

## Keep what you find

Tick the records you want and choose **Add to list**. Lists are free and shared with your workspace unless you make them private. You can also save the search itself from the toolbar to rerun it later. See [Saving Businesses From Search Results](/help/articles/saving-businesses-from-search-results).

## Not sure which filters to use?

Ask Habibi on Home, for example "logistics companies in Dubai with 50 to 500 employees". It sets the filters for you and lists anything it couldn''t apply. For help working out which kinds of businesses buy what you sell, try [Habibi research](/help/articles/how-to-use-habibi-research-assistant).

## Next step

[How UAEGTM Search Works](/help/articles/how-uaegtm-search-works) explains include and exclude, keyword search, sorting and counts in more depth.
', 'UAEGTM team', 'published', 0, 1, 5, '["first search","filters","companies","local businesses","people"]', '["how-uaegtm-search-works","your-first-prospecting-workflow","searching-businesses-by-location"]', 'How to Start Your First Business Search in UAEGTM | UAEGTM', 'Run your first UAEGTM search: choose People, Companies or Local businesses, add filters such as emirate and industry, and save results free of charge.', 'how to start your first business search pick the right search add two or three filters read the results and save what you find without spending any credits first search filters companies local businesses people getting started your first search costs nothing searching filtering and browsing results are free credits are used only when you reveal a contact detail or export choose the right search if you''re looking for open a person in a role such as a procurement manager people companies in a sector or size band companies shops clinics restaurants and other establishments local businesses all three are under search discover in the sidebar run the search open the search for this example choose companies add a filter under hq emirate choose dubai the results and the count update straight away add another under industry choose a sector such as logistics values in different filters combine so you now see logistics companies headquartered in dubai narrow by size set employees to a range for example 50 to 500 open a record choose a company name to see its profile the people uaegtm holds for it and which contact channels are on file choosing several values in one filter matches any of them choosing dubai and sharjah under hq emirate shows companies in either emirate read the results the count above the results is exact for your filters unless it''s labelled about an estimate or at least a lower bound contact channels show what''s on file such as a website linkedin page or phone the values themselves stay hidden until revealed ranges such as employees or founded only match records that hold that figure a company with no employee count on file is left out of a size filter keep what you find tick the records you want and choose add to list lists are free and shared with your workspace unless you make them private you can also save the search itself from the toolbar to rerun it later see saving businesses from search results not sure which filters to use ask habibi on home for example logistics companies in dubai with 50 to 500 employees it sets the filters for you and lists anything it couldn''t apply for help working out which kinds of businesses buy what you sell try habibi research next step how uaegtm search works explains include and exclude keyword search sorting and counts in more depth', 366, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-to-start-your-first-business-search', 'ha_how-to-start-your-first-business-search', 'How to Start Your First Business Search', 'Pick the right search, add two or three filters, read the results and save what you find, without spending any credits.', 'Your first search costs nothing. Searching, filtering and browsing results are free; credits are used only when you reveal a contact detail or export.

## Choose the right search

| If you''re looking for | Open |
|---|---|
| A person in a role, such as a procurement manager | People |
| Companies in a sector or size band | Companies |
| Shops, clinics, restaurants and other establishments | Local businesses |

All three are under **Search & discover** in the sidebar.

## Run the search

:::steps
1. Open the search: for this example, choose **Companies**.
2. Add a filter: under **HQ emirate**, choose **Dubai**. The results and the count update straight away.
3. Add another: under **Industry**, choose a sector such as **Logistics**. Values in different filters combine, so you now see logistics companies headquartered in Dubai.
4. Narrow by size: set **Employees** to a range, for example 50 to 500.
5. Open a record: choose a company name to see its profile, the people UAEGTM holds for it and which contact channels are on file.
:::

> [!TIP] Choosing several values in one filter matches any of them. Choosing **Dubai** and **Sharjah** under HQ emirate shows companies in either emirate.

## Read the results

- **The count** above the results is exact for your filters unless it''s labelled "about" (an estimate) or "at least" (a lower bound).
- **Contact channels** show what''s on file, such as a website, LinkedIn page or phone. The values themselves stay hidden until revealed.
- **Ranges** such as Employees or Founded only match records that hold that figure. A company with no employee count on file is left out of a size filter.

## Keep what you find

Tick the records you want and choose **Add to list**. Lists are free and shared with your workspace unless you make them private. You can also save the search itself from the toolbar to rerun it later. See [Saving Businesses From Search Results](/help/articles/saving-businesses-from-search-results).

## Not sure which filters to use?

Ask Habibi on Home, for example "logistics companies in Dubai with 50 to 500 employees". It sets the filters for you and lists anything it couldn''t apply. For help working out which kinds of businesses buy what you sell, try [Habibi research](/help/articles/how-to-use-habibi-research-assistant).

## Next step

[How UAEGTM Search Works](/help/articles/how-uaegtm-search-works) explains include and exclude, keyword search, sorting and counts in more depth.
', '{"slug":"how-to-start-your-first-business-search","categoryId":"hc_getting-started","tags":["first search","filters","companies","local businesses","people"],"related":["how-uaegtm-search-works","your-first-prospecting-workflow","searching-businesses-by-location"],"seoTitle":"How to Start Your First Business Search in UAEGTM | UAEGTM","metaDescription":"Run your first UAEGTM search: choose People, Companies or Local businesses, add filters such as emirate and industry, and save results free of charge."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-uaegtms-main-features', 'understanding-uaegtms-main-features', 'hc_getting-started', 'Understanding UAEGTM''s Main Features', 'A map of UAEGTM''s features, from searches and Opportunity Finder to Habibi, lists, reveals, exports, team controls and integrations.', 'UAEGTM''s features follow the way prospecting work happens: find the right records, decide who matters, keep them organised and take them where your team works. This article maps each feature and where to read more.

## Find

- **People search**: professionals by job title, seniority, job function, location, employer size, industry and technologies used at their company.
- **Companies search**: UAE companies by industry, company size, HQ emirate, HQ country, employees, annual revenue and founding year.
- **Local businesses search**: establishments by category, emirate and area, with the online channels on file and, where the source states them, ratings and review counts.
- **Opportunity Finder**: the Local businesses search set up to find gaps, using **Doesn''t have**, for example salons with Instagram but no website. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Get help deciding

- **Habibi on Home** turns a plain-language request into filters and shows what it applied.
- **Habibi research** suggests which kinds of UAE businesses could buy what you sell, with reasons, and turns the suggestions into real searches. Suggestions are labelled as hypotheses, not facts.

## Organise

- **Lists** hold people, companies or local businesses. Shared lists are visible to the whole workspace; private lists only to you.
- **Saved searches** rerun a set of filters later, against the latest data.

## Use the details

- **Reveals** show a hidden email or phone number. Each reveal uses credits, you see the cost first, and a detail your workspace already revealed is never charged again.
- **Exports** download the records and fields you choose as a CSV file. Fields not yet revealed in your workspace use credits; the export window shows the exact cost before you confirm. The same export re-downloads free for 7 days.

## Run the team

| Feature | Who uses it | Read more |
|---|---|---|
| Roles: owner, admin, member | Owners and admins | [Understanding Workspace Roles](/help/articles/understanding-workspace-roles) |
| Invitations | Owners and admins | [Inviting Team Members](/help/articles/inviting-team-members) |
| Spending limits | Owners | [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits) |
| Usage reports | Owners and admins | [Understanding Team Usage Reports](/help/articles/understanding-team-usage-reports) |
| Activity log | Owners and admins | [Managing Workspace Settings](/help/articles/managing-workspace-settings) |

## Connect

- **CSV export** is built in.
- **Slack alerts** post low balance, team and spending notices to a channel.
- **Google Sheets** exports and **Claude and ChatGPT** connections through MCP open with customer accounts at launch. See [Understanding UAEGTM Integrations](/help/articles/understanding-uaegtm-integrations).

## Pay as you go

Everything above is included in every account. Credits pay only for reveals and exports, bought in one-time packages with no subscription. Read [Understanding UAEGTM Pricing](/help/articles/understanding-uaegtm-pricing).

> [!NOTE] Features roll out to accounts as UAEGTM launches. Where something isn''t open yet, the app and this Help Center say so rather than showing it as available.
', 'UAEGTM team', 'published', 0, 0, 6, '["features","overview","opportunity finder","habibi","lists","exports"]', '["what-is-uaegtm","how-to-navigate-the-platform","understanding-uaegtm-integrations"]', 'UAEGTM Features: Search, Habibi, Lists and Exports | UAEGTM', 'An overview of every UAEGTM feature: three searches, Opportunity Finder, Habibi, lists, contact reveals, CSV exports, team controls and integrations.', 'understanding uaegtm''s main features a map of uaegtm''s features from searches and opportunity finder to habibi lists reveals exports team controls and integrations features overview opportunity finder habibi lists exports getting started uaegtm''s features follow the way prospecting work happens find the right records decide who matters keep them organised and take them where your team works this article maps each feature and where to read more find people search professionals by job title seniority job function location employer size industry and technologies used at their company companies search uae companies by industry company size hq emirate hq country employees annual revenue and founding year local businesses search establishments by category emirate and area with the online channels on file and where the source states them ratings and review counts opportunity finder the local businesses search set up to find gaps using doesn''t have for example salons with instagram but no website see what is opportunity finder get help deciding habibi on home turns a plain-language request into filters and shows what it applied habibi research suggests which kinds of uae businesses could buy what you sell with reasons and turns the suggestions into real searches suggestions are labelled as hypotheses not facts organise lists hold people companies or local businesses shared lists are visible to the whole workspace private lists only to you saved searches rerun a set of filters later against the latest data use the details reveals show a hidden email or phone number each reveal uses credits you see the cost first and a detail your workspace already revealed is never charged again exports download the records and fields you choose as a csv file fields not yet revealed in your workspace use credits the export window shows the exact cost before you confirm the same export re-downloads free for 7 days run the team feature who uses it read more roles owner admin member owners and admins understanding workspace roles invitations owners and admins inviting team members spending limits owners understanding workspace spending limits usage reports owners and admins understanding team usage reports activity log owners and admins managing workspace settings connect csv export is built in slack alerts post low balance team and spending notices to a channel google sheets exports and claude and chatgpt connections through mcp open with customer accounts at launch see understanding uaegtm integrations pay as you go everything above is included in every account credits pay only for reveals and exports bought in one-time packages with no subscription read understanding uaegtm pricing features roll out to accounts as uaegtm launches where something isn''t open yet the app and this help center say so rather than showing it as available', 418, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-uaegtms-main-features', 'ha_understanding-uaegtms-main-features', 'Understanding UAEGTM''s Main Features', 'A map of UAEGTM''s features, from searches and Opportunity Finder to Habibi, lists, reveals, exports, team controls and integrations.', 'UAEGTM''s features follow the way prospecting work happens: find the right records, decide who matters, keep them organised and take them where your team works. This article maps each feature and where to read more.

## Find

- **People search**: professionals by job title, seniority, job function, location, employer size, industry and technologies used at their company.
- **Companies search**: UAE companies by industry, company size, HQ emirate, HQ country, employees, annual revenue and founding year.
- **Local businesses search**: establishments by category, emirate and area, with the online channels on file and, where the source states them, ratings and review counts.
- **Opportunity Finder**: the Local businesses search set up to find gaps, using **Doesn''t have**, for example salons with Instagram but no website. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Get help deciding

- **Habibi on Home** turns a plain-language request into filters and shows what it applied.
- **Habibi research** suggests which kinds of UAE businesses could buy what you sell, with reasons, and turns the suggestions into real searches. Suggestions are labelled as hypotheses, not facts.

## Organise

- **Lists** hold people, companies or local businesses. Shared lists are visible to the whole workspace; private lists only to you.
- **Saved searches** rerun a set of filters later, against the latest data.

## Use the details

- **Reveals** show a hidden email or phone number. Each reveal uses credits, you see the cost first, and a detail your workspace already revealed is never charged again.
- **Exports** download the records and fields you choose as a CSV file. Fields not yet revealed in your workspace use credits; the export window shows the exact cost before you confirm. The same export re-downloads free for 7 days.

## Run the team

| Feature | Who uses it | Read more |
|---|---|---|
| Roles: owner, admin, member | Owners and admins | [Understanding Workspace Roles](/help/articles/understanding-workspace-roles) |
| Invitations | Owners and admins | [Inviting Team Members](/help/articles/inviting-team-members) |
| Spending limits | Owners | [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits) |
| Usage reports | Owners and admins | [Understanding Team Usage Reports](/help/articles/understanding-team-usage-reports) |
| Activity log | Owners and admins | [Managing Workspace Settings](/help/articles/managing-workspace-settings) |

## Connect

- **CSV export** is built in.
- **Slack alerts** post low balance, team and spending notices to a channel.
- **Google Sheets** exports and **Claude and ChatGPT** connections through MCP open with customer accounts at launch. See [Understanding UAEGTM Integrations](/help/articles/understanding-uaegtm-integrations).

## Pay as you go

Everything above is included in every account. Credits pay only for reveals and exports, bought in one-time packages with no subscription. Read [Understanding UAEGTM Pricing](/help/articles/understanding-uaegtm-pricing).

> [!NOTE] Features roll out to accounts as UAEGTM launches. Where something isn''t open yet, the app and this Help Center say so rather than showing it as available.
', '{"slug":"understanding-uaegtms-main-features","categoryId":"hc_getting-started","tags":["features","overview","opportunity finder","habibi","lists","exports"],"related":["what-is-uaegtm","how-to-navigate-the-platform","understanding-uaegtm-integrations"],"seoTitle":"UAEGTM Features: Search, Habibi, Lists and Exports | UAEGTM","metaDescription":"An overview of every UAEGTM feature: three searches, Opportunity Finder, Habibi, lists, contact reveals, CSV exports, team controls and integrations."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-to-navigate-the-platform', 'how-to-navigate-the-platform', 'hc_getting-started', 'How to Navigate the Platform', 'The sidebar''s three groups, the top bar, the account menu, and where each part of UAEGTM lives.', 'Every page in the UAEGTM app shares the same frame: a sidebar on the left, a top bar with your credit balance and account menu, and the page itself in the middle. On a phone, the sidebar opens from the menu button.

## The sidebar

The sidebar has Home at the top, then three groups.

### Search & discover

| Item | What it opens |
|---|---|
| People | Search professionals at UAE companies |
| Companies | Search UAE companies |
| Local businesses | Search shops, clinics, restaurants and other establishments |
| Opportunity Finder | Local businesses with gaps, such as no website |
| Habibi research | Suggested audiences for what you sell |

### Your work

- **Lists**: every list you can see. Your most recent lists also appear here for quick access.
- **Exports**: your exports and re-downloads. Shown to members who are allowed to export.

### Workspace

- **Credits & usage**: the balance, packages, transactions and usage.
- **Team**: members, roles and invitations.
- **Settings**: your own settings and the workspace''s.
- **Support**: open and follow support requests.

> [!NOTE] What you see depends on your role. A member who can''t export doesn''t see Exports, and someone who can''t view the team doesn''t see Team. The server checks permissions on every action as well, so hiding a link is never the only protection.

## The top bar

- **Credits** shows the workspace''s available balance and opens Credits & usage.
- **The account menu** (your name) opens your profile and settings, the Help Center and sign out.

## Settings at a glance

Settings is split between what''s yours and what belongs to the workspace:

| Yours alone | The workspace''s |
|---|---|
| Profile | General |
| Login & security | Team & permissions |
| Preferences | Credits and Spending limits |
| Notifications | Data & resources, Integrations, Security policies |
| | Billing and Activity log |

What you can change in the workspace''s settings depends on your role. Read [Managing Workspace Settings](/help/articles/managing-workspace-settings).

## Moving between workspaces

If you belong to more than one workspace, switch between them from the workspace menu. Lists, credits and settings change with the workspace: nothing is shared between workspaces.

## Keyboard and screen readers

Searches, tables and menus work with a keyboard. Filters, result tables and dialogs carry labels for screen readers, and focus moves to new content when a step changes.

## Next step

Ready to try it? Follow [Your First Prospecting Workflow](/help/articles/your-first-prospecting-workflow).
', 'UAEGTM team', 'published', 0, 0, 7, '["navigation","sidebar","menu","settings","account menu"]', '["understanding-the-uaegtm-dashboard","managing-workspace-settings","managing-your-account-profile"]', 'How to Navigate UAEGTM: Sidebar, Menus and Settings | UAEGTM', 'Find your way around UAEGTM: the sidebar''s search, work and workspace groups, the credit balance, the account menu and where every setting lives.', 'how to navigate the platform the sidebar''s three groups the top bar the account menu and where each part of uaegtm lives navigation sidebar menu settings account menu getting started every page in the uaegtm app shares the same frame a sidebar on the left a top bar with your credit balance and account menu and the page itself in the middle on a phone the sidebar opens from the menu button the sidebar the sidebar has home at the top then three groups search discover item what it opens people search professionals at uae companies companies search uae companies local businesses search shops clinics restaurants and other establishments opportunity finder local businesses with gaps such as no website habibi research suggested audiences for what you sell your work lists every list you can see your most recent lists also appear here for quick access exports your exports and re-downloads shown to members who are allowed to export workspace credits usage the balance packages transactions and usage team members roles and invitations settings your own settings and the workspace''s support open and follow support requests what you see depends on your role a member who can''t export doesn''t see exports and someone who can''t view the team doesn''t see team the server checks permissions on every action as well so hiding a link is never the only protection the top bar credits shows the workspace''s available balance and opens credits usage the account menu your name opens your profile and settings the help center and sign out settings at a glance settings is split between what''s yours and what belongs to the workspace yours alone the workspace''s profile general login security team permissions preferences credits and spending limits notifications data resources integrations security policies billing and activity log what you can change in the workspace''s settings depends on your role read managing workspace settings moving between workspaces if you belong to more than one workspace switch between them from the workspace menu lists credits and settings change with the workspace nothing is shared between workspaces keyboard and screen readers searches tables and menus work with a keyboard filters result tables and dialogs carry labels for screen readers and focus moves to new content when a step changes next step ready to try it follow your first prospecting workflow', 358, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-to-navigate-the-platform', 'ha_how-to-navigate-the-platform', 'How to Navigate the Platform', 'The sidebar''s three groups, the top bar, the account menu, and where each part of UAEGTM lives.', 'Every page in the UAEGTM app shares the same frame: a sidebar on the left, a top bar with your credit balance and account menu, and the page itself in the middle. On a phone, the sidebar opens from the menu button.

## The sidebar

The sidebar has Home at the top, then three groups.

### Search & discover

| Item | What it opens |
|---|---|
| People | Search professionals at UAE companies |
| Companies | Search UAE companies |
| Local businesses | Search shops, clinics, restaurants and other establishments |
| Opportunity Finder | Local businesses with gaps, such as no website |
| Habibi research | Suggested audiences for what you sell |

### Your work

- **Lists**: every list you can see. Your most recent lists also appear here for quick access.
- **Exports**: your exports and re-downloads. Shown to members who are allowed to export.

### Workspace

- **Credits & usage**: the balance, packages, transactions and usage.
- **Team**: members, roles and invitations.
- **Settings**: your own settings and the workspace''s.
- **Support**: open and follow support requests.

> [!NOTE] What you see depends on your role. A member who can''t export doesn''t see Exports, and someone who can''t view the team doesn''t see Team. The server checks permissions on every action as well, so hiding a link is never the only protection.

## The top bar

- **Credits** shows the workspace''s available balance and opens Credits & usage.
- **The account menu** (your name) opens your profile and settings, the Help Center and sign out.

## Settings at a glance

Settings is split between what''s yours and what belongs to the workspace:

| Yours alone | The workspace''s |
|---|---|
| Profile | General |
| Login & security | Team & permissions |
| Preferences | Credits and Spending limits |
| Notifications | Data & resources, Integrations, Security policies |
| | Billing and Activity log |

What you can change in the workspace''s settings depends on your role. Read [Managing Workspace Settings](/help/articles/managing-workspace-settings).

## Moving between workspaces

If you belong to more than one workspace, switch between them from the workspace menu. Lists, credits and settings change with the workspace: nothing is shared between workspaces.

## Keyboard and screen readers

Searches, tables and menus work with a keyboard. Filters, result tables and dialogs carry labels for screen readers, and focus moves to new content when a step changes.

## Next step

Ready to try it? Follow [Your First Prospecting Workflow](/help/articles/your-first-prospecting-workflow).
', '{"slug":"how-to-navigate-the-platform","categoryId":"hc_getting-started","tags":["navigation","sidebar","menu","settings","account menu"],"related":["understanding-the-uaegtm-dashboard","managing-workspace-settings","managing-your-account-profile"],"seoTitle":"How to Navigate UAEGTM: Sidebar, Menus and Settings | UAEGTM","metaDescription":"Find your way around UAEGTM: the sidebar''s search, work and workspace groups, the credit balance, the account menu and where every setting lives."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_your-first-prospecting-workflow', 'your-first-prospecting-workflow', 'hc_getting-started', 'Your First Prospecting Workflow', 'From a target market to a saved, revealed and exported list, step by step, with the point at which credits are used.', 'This workflow takes you from an idea of who to target to a list you can work from. Everything up to the reveal step is free.

## Example goal

You sell fleet-tracking software and want operations leaders at mid-sized logistics companies in Dubai and Sharjah.

## The workflow

:::steps
1. Find the companies: open **Companies**, choose **Logistics** under Industry, **Dubai** and **Sharjah** under HQ emirate, and set Employees to 50 to 500.
2. Check the fit: open a few profiles. Look at size, founding year and which channels are on file. Remove filters that are too narrow.
3. Find the people: open **People**. Set **Industry** to Logistics, **Location** to Dubai or Sharjah, **Employer size** to the same band and **Job titles** to Operations Manager or Head of Operations.
4. Prefer reachable contacts: under **Has**, choose **Business email on file** or **Direct phone on file**. This only checks what''s on file; nothing is revealed.
5. Save them: tick the people you want and choose **Add to list**. Name the list something your team will recognise, such as "Fleet tracking: Dubai and Sharjah ops".
6. Reveal what you need: open the list and reveal the emails or phones you''ll use. You see the cost and your balance before you confirm.
7. Export: export the list as a CSV for your CRM. Fields you already revealed aren''t charged again.
:::

## Where credits are used

| Step | Credits |
|---|---|
| Searching, filtering, opening profiles | Free |
| Saving to lists, saving searches | Free |
| Revealing an email or phone | Uses credits, shown before you confirm |
| Exporting fields not yet revealed | Uses credits, shown before you confirm |
| Re-downloading the same export within 7 days | Free |

> [!TIP] Reveal from a list rather than from every search result. A list keeps your shortlist in one place, so you only pay for the contacts you actually plan to use.

## Make it faster next time

- **Save the search** from the toolbar so you can rerun it against the latest data.
- **Ask Habibi** on Home: "operations managers at logistics companies in Dubai and Sharjah with 50 to 500 employees" sets most of these filters in one go.
- **Use Habibi research** if you''re not sure which industries to target in the first place. See [How to Research Your Ideal Customer Profile](/help/articles/how-to-research-your-ideal-customer-profile).

## What to expect from the data

Not every record holds every field. Some people have a business email on file and no direct phone; some companies have no employee count. Filters for ranges only match records that hold the figure. [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) explains why.

## Next step

Read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals) before your first reveal, and [How CSV Exports Work](/help/articles/how-csv-exports-work) before your first export.
', 'UAEGTM team', 'published', 1, 1, 8, '["workflow","prospecting","list","reveal","export"]', '["how-to-start-your-first-business-search","creating-and-managing-business-lists","understanding-contact-reveals"]', 'Your First Prospecting Workflow in UAEGTM | UAEGTM', 'A complete first prospecting workflow in UAEGTM: define a target, search, save to a list, reveal the contacts you need and export a CSV for your CRM.', 'your first prospecting workflow from a target market to a saved revealed and exported list step by step with the point at which credits are used workflow prospecting list reveal export getting started this workflow takes you from an idea of who to target to a list you can work from everything up to the reveal step is free example goal you sell fleet-tracking software and want operations leaders at mid-sized logistics companies in dubai and sharjah the workflow find the companies open companies choose logistics under industry dubai and sharjah under hq emirate and set employees to 50 to 500 check the fit open a few profiles look at size founding year and which channels are on file remove filters that are too narrow find the people open people set industry to logistics location to dubai or sharjah employer size to the same band and job titles to operations manager or head of operations prefer reachable contacts under has choose business email on file or direct phone on file this only checks what''s on file nothing is revealed save them tick the people you want and choose add to list name the list something your team will recognise such as fleet tracking dubai and sharjah ops reveal what you need open the list and reveal the emails or phones you''ll use you see the cost and your balance before you confirm export export the list as a csv for your crm fields you already revealed aren''t charged again where credits are used step credits searching filtering opening profiles free saving to lists saving searches free revealing an email or phone uses credits shown before you confirm exporting fields not yet revealed uses credits shown before you confirm re-downloading the same export within 7 days free reveal from a list rather than from every search result a list keeps your shortlist in one place so you only pay for the contacts you actually plan to use make it faster next time save the search from the toolbar so you can rerun it against the latest data ask habibi on home operations managers at logistics companies in dubai and sharjah with 50 to 500 employees sets most of these filters in one go use habibi research if you''re not sure which industries to target in the first place see how to research your ideal customer profile what to expect from the data not every record holds every field some people have a business email on file and no direct phone some companies have no employee count filters for ranges only match records that hold the figure understanding data availability and limitations explains why next step read understanding contact reveals before your first reveal and how csv exports work before your first export', 428, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_your-first-prospecting-workflow', 'ha_your-first-prospecting-workflow', 'Your First Prospecting Workflow', 'From a target market to a saved, revealed and exported list, step by step, with the point at which credits are used.', 'This workflow takes you from an idea of who to target to a list you can work from. Everything up to the reveal step is free.

## Example goal

You sell fleet-tracking software and want operations leaders at mid-sized logistics companies in Dubai and Sharjah.

## The workflow

:::steps
1. Find the companies: open **Companies**, choose **Logistics** under Industry, **Dubai** and **Sharjah** under HQ emirate, and set Employees to 50 to 500.
2. Check the fit: open a few profiles. Look at size, founding year and which channels are on file. Remove filters that are too narrow.
3. Find the people: open **People**. Set **Industry** to Logistics, **Location** to Dubai or Sharjah, **Employer size** to the same band and **Job titles** to Operations Manager or Head of Operations.
4. Prefer reachable contacts: under **Has**, choose **Business email on file** or **Direct phone on file**. This only checks what''s on file; nothing is revealed.
5. Save them: tick the people you want and choose **Add to list**. Name the list something your team will recognise, such as "Fleet tracking: Dubai and Sharjah ops".
6. Reveal what you need: open the list and reveal the emails or phones you''ll use. You see the cost and your balance before you confirm.
7. Export: export the list as a CSV for your CRM. Fields you already revealed aren''t charged again.
:::

## Where credits are used

| Step | Credits |
|---|---|
| Searching, filtering, opening profiles | Free |
| Saving to lists, saving searches | Free |
| Revealing an email or phone | Uses credits, shown before you confirm |
| Exporting fields not yet revealed | Uses credits, shown before you confirm |
| Re-downloading the same export within 7 days | Free |

> [!TIP] Reveal from a list rather than from every search result. A list keeps your shortlist in one place, so you only pay for the contacts you actually plan to use.

## Make it faster next time

- **Save the search** from the toolbar so you can rerun it against the latest data.
- **Ask Habibi** on Home: "operations managers at logistics companies in Dubai and Sharjah with 50 to 500 employees" sets most of these filters in one go.
- **Use Habibi research** if you''re not sure which industries to target in the first place. See [How to Research Your Ideal Customer Profile](/help/articles/how-to-research-your-ideal-customer-profile).

## What to expect from the data

Not every record holds every field. Some people have a business email on file and no direct phone; some companies have no employee count. Filters for ranges only match records that hold the figure. [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) explains why.

## Next step

Read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals) before your first reveal, and [How CSV Exports Work](/help/articles/how-csv-exports-work) before your first export.
', '{"slug":"your-first-prospecting-workflow","categoryId":"hc_getting-started","tags":["workflow","prospecting","list","reveal","export"],"related":["how-to-start-your-first-business-search","creating-and-managing-business-lists","understanding-contact-reveals"],"seoTitle":"Your First Prospecting Workflow in UAEGTM | UAEGTM","metaDescription":"A complete first prospecting workflow in UAEGTM: define a target, search, save to a list, reveal the contacts you need and export a CSV for your CRM."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-the-uae-b2b-database', 'understanding-the-uae-b2b-database', 'hc_uaegtm-databases', 'Understanding the UAE B2B Database', 'How UAEGTM''s B2B database is organised into People and Companies, how the two connect, and what you can filter on.', 'The B2B database holds UAE companies and the professionals who work at them. In the app it appears as two searches, **People** and **Companies**, that share the same underlying records.

## Two connected searches

Every company is held once, and people point at the company they work for. That means you can start from either side:

- Start in **Companies** to build an account list, then open a company to see the people UAEGTM holds for it.
- Start in **People** to find a role across many companies, filtered by the kind of company they work at.

| | People | Companies |
|---|---|---|
| A record is | A professional at a company | A company with a UAE presence |
| Filters | Keywords, Job titles, Seniority, Job function, Employer size, Location, Industry, Technologies, Headcount, Has | Keywords, Industry, Company size, HQ emirate, HQ country, Employees, Annual revenue, Founded, Has |
| Hidden until revealed | Email and phone values | Email and phone values |

## How filters combine

Values inside one filter match any of them: Seniority set to **Founder** and **C-suite** finds either. Different filters must all match: Seniority **Founder** with Industry **Real estate** finds founders in real estate. Many filters also have an **Exclude** option to leave values out.

> [!NOTE] Industry, Location and Technologies in People search are matched exactly against UAEGTM''s own values. A word that isn''t a known value returns no results rather than a loose match, so pick from the list where one is offered.

## What "on file" means

Search results show which contact channels are on file for a record, such as a business email, a direct phone, a LinkedIn profile or a company phone. "On file" means our record holds it; the value stays hidden until your workspace reveals it. A company''s main number is never shown as a person''s direct phone. See [Understanding Business Contact Channels](/help/articles/understanding-business-contact-channels).

## Where the records come from

The B2B records were collected and organised by the UAEGTM team from the sources listed for each dataset, then matched so that each company appears once. Matching never merges two people on a name alone: it needs a stronger signal, such as the same LinkedIn profile or work email together with a similar name. Possible duplicates go to review instead of being merged automatically.

## Dates you may see

Dates such as "first seen" or "last seen" record when our files showed a fact, for example a job title. They''re not hire or leave dates, and an older file never replaces newer information.

## Limits to keep in mind

Records differ in how complete they are. A company may have no revenue figure; a person may have a LinkedIn profile on file but no email. Range filters only match records that hold the figure. Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) before you size a market from a count.

## Next step

See exactly what each record can hold in [What Is Included in a Company Record?](/help/articles/what-is-included-in-a-company-record) and [What Is Included in a Business Contact Record?](/help/articles/what-is-included-in-a-business-contact-record).
', 'UAEGTM team', 'published', 1, 0, 9, '["b2b","people","companies","decision-makers","database"]', '["what-is-included-in-a-company-record","what-is-included-in-a-business-contact-record","understanding-data-availability-and-limitations"]', 'Understanding the UAE B2B Database: People and Companies | UAEGTM', 'How UAEGTM''s UAE B2B database works: people and companies as connected records, the filters each search offers, and how contact details stay protected.', 'understanding the uae b2b database how uaegtm''s b2b database is organised into people and companies how the two connect and what you can filter on b2b people companies decision-makers database uaegtm databases the b2b database holds uae companies and the professionals who work at them in the app it appears as two searches people and companies that share the same underlying records two connected searches every company is held once and people point at the company they work for that means you can start from either side start in companies to build an account list then open a company to see the people uaegtm holds for it start in people to find a role across many companies filtered by the kind of company they work at people companies a record is a professional at a company a company with a uae presence filters keywords job titles seniority job function employer size location industry technologies headcount has keywords industry company size hq emirate hq country employees annual revenue founded has hidden until revealed email and phone values email and phone values how filters combine values inside one filter match any of them seniority set to founder and c-suite finds either different filters must all match seniority founder with industry real estate finds founders in real estate many filters also have an exclude option to leave values out industry location and technologies in people search are matched exactly against uaegtm''s own values a word that isn''t a known value returns no results rather than a loose match so pick from the list where one is offered what on file means search results show which contact channels are on file for a record such as a business email a direct phone a linkedin profile or a company phone on file means our record holds it the value stays hidden until your workspace reveals it a company''s main number is never shown as a person''s direct phone see understanding business contact channels where the records come from the b2b records were collected and organised by the uaegtm team from the sources listed for each dataset then matched so that each company appears once matching never merges two people on a name alone it needs a stronger signal such as the same linkedin profile or work email together with a similar name possible duplicates go to review instead of being merged automatically dates you may see dates such as first seen or last seen record when our files showed a fact for example a job title they''re not hire or leave dates and an older file never replaces newer information limits to keep in mind records differ in how complete they are a company may have no revenue figure a person may have a linkedin profile on file but no email range filters only match records that hold the figure read understanding data availability and limitations before you size a market from a count next step see exactly what each record can hold in what is included in a company record and what is included in a business contact record', 483, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-the-uae-b2b-database', 'ha_understanding-the-uae-b2b-database', 'Understanding the UAE B2B Database', 'How UAEGTM''s B2B database is organised into People and Companies, how the two connect, and what you can filter on.', 'The B2B database holds UAE companies and the professionals who work at them. In the app it appears as two searches, **People** and **Companies**, that share the same underlying records.

## Two connected searches

Every company is held once, and people point at the company they work for. That means you can start from either side:

- Start in **Companies** to build an account list, then open a company to see the people UAEGTM holds for it.
- Start in **People** to find a role across many companies, filtered by the kind of company they work at.

| | People | Companies |
|---|---|---|
| A record is | A professional at a company | A company with a UAE presence |
| Filters | Keywords, Job titles, Seniority, Job function, Employer size, Location, Industry, Technologies, Headcount, Has | Keywords, Industry, Company size, HQ emirate, HQ country, Employees, Annual revenue, Founded, Has |
| Hidden until revealed | Email and phone values | Email and phone values |

## How filters combine

Values inside one filter match any of them: Seniority set to **Founder** and **C-suite** finds either. Different filters must all match: Seniority **Founder** with Industry **Real estate** finds founders in real estate. Many filters also have an **Exclude** option to leave values out.

> [!NOTE] Industry, Location and Technologies in People search are matched exactly against UAEGTM''s own values. A word that isn''t a known value returns no results rather than a loose match, so pick from the list where one is offered.

## What "on file" means

Search results show which contact channels are on file for a record, such as a business email, a direct phone, a LinkedIn profile or a company phone. "On file" means our record holds it; the value stays hidden until your workspace reveals it. A company''s main number is never shown as a person''s direct phone. See [Understanding Business Contact Channels](/help/articles/understanding-business-contact-channels).

## Where the records come from

The B2B records were collected and organised by the UAEGTM team from the sources listed for each dataset, then matched so that each company appears once. Matching never merges two people on a name alone: it needs a stronger signal, such as the same LinkedIn profile or work email together with a similar name. Possible duplicates go to review instead of being merged automatically.

## Dates you may see

Dates such as "first seen" or "last seen" record when our files showed a fact, for example a job title. They''re not hire or leave dates, and an older file never replaces newer information.

## Limits to keep in mind

Records differ in how complete they are. A company may have no revenue figure; a person may have a LinkedIn profile on file but no email. Range filters only match records that hold the figure. Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) before you size a market from a count.

## Next step

See exactly what each record can hold in [What Is Included in a Company Record?](/help/articles/what-is-included-in-a-company-record) and [What Is Included in a Business Contact Record?](/help/articles/what-is-included-in-a-business-contact-record).
', '{"slug":"understanding-the-uae-b2b-database","categoryId":"hc_uaegtm-databases","tags":["b2b","people","companies","decision-makers","database"],"related":["what-is-included-in-a-company-record","what-is-included-in-a-business-contact-record","understanding-data-availability-and-limitations"],"seoTitle":"Understanding the UAE B2B Database: People and Companies | UAEGTM","metaDescription":"How UAEGTM''s UAE B2B database works: people and companies as connected records, the filters each search offers, and how contact details stay protected."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-is-included-in-a-company-record', 'what-is-included-in-a-company-record', 'hc_uaegtm-databases', 'What Is Included in a Company Record?', 'The fields a UAEGTM company record can hold, which ones you can filter on, and which details stay hidden until revealed.', 'A company record describes one company with a UAE presence. This article lists the fields a record can hold. Not every company has every field: completeness depends on what our sources contained.

## Identity

| Field | What it is |
|---|---|
| Name | The company''s trading or registered name |
| Website domain | The company''s own web address, such as company.ae |
| Company type | How the source classifies the company, where stated |

The website is business information, not a personal contact, so it''s shown in results without a reveal.

## Industry and size

| Field | Notes | Filter |
|---|---|---|
| Industry | UAEGTM''s industry, mapped from the source''s own terms | Industry |
| Company size | A size band, such as 51-200 employees | Company size |
| Employees | An employee count, where stated | Employees (range) |
| Annual revenue | Where the source states it | Annual revenue (range) |
| Founded | The founding year | Founded (range) |

> [!NOTE] Range filters only match companies that hold the figure. If you set Employees to 50-500, companies with no employee count on file are left out, even if they''re that size.

## Location

- **HQ emirate**: the emirate where the company is headquartered, for UAE headquarters.
- **HQ country**: the country of the headquarters, useful for international companies with UAE operations.

## People

A company record links to the people UAEGTM holds who work there. The profile shows how many, and you can open them from the company. Read [What Is Included in a Business Contact Record?](/help/articles/what-is-included-in-a-business-contact-record).

## Contact channels on file

Results and profiles show which company-level channels are on file:

- Website
- LinkedIn page
- Company phone
- General email, such as info@ or sales@ addresses
- Facebook
- X

Use the **Has** filter to find companies with a channel on file, for example companies with a general email. The phone number and email address themselves stay hidden until your workspace reveals them; the cost is shown before you confirm.

## Example

A synthetic example of what a well-filled record can look like:

| Field | Example |
|---|---|
| Name | Falcon Freight Solutions LLC |
| Website | falconfreight.example |
| Industry | Logistics |
| Company size | 51-200 employees |
| Founded | 2011 |
| HQ emirate | Dubai |
| On file | Website, LinkedIn, company phone |

Another company might hold only a name, an industry and an emirate. Both are real records; the second simply has less on file.

## Next step

To find companies with specific channels, see [Using Business Information Filters](/help/articles/using-business-information-filters).
', 'UAEGTM team', 'published', 0, 0, 10, '["company record","fields","industry","employees","revenue","headquarters"]', '["understanding-the-uae-b2b-database","what-is-included-in-a-business-contact-record","understanding-business-contact-channels"]', 'What Is Included in a UAEGTM Company Record? | UAEGTM', 'The fields a UAEGTM company record can include, from industry, size, revenue and headquarters to the contact channels on file, and which stay hidden.', 'what is included in a company record the fields a uaegtm company record can hold which ones you can filter on and which details stay hidden until revealed company record fields industry employees revenue headquarters uaegtm databases a company record describes one company with a uae presence this article lists the fields a record can hold not every company has every field completeness depends on what our sources contained identity field what it is name the company''s trading or registered name website domain the company''s own web address such as company ae company type how the source classifies the company where stated the website is business information not a personal contact so it''s shown in results without a reveal industry and size field notes filter industry uaegtm''s industry mapped from the source''s own terms industry company size a size band such as 51-200 employees company size employees an employee count where stated employees range annual revenue where the source states it annual revenue range founded the founding year founded range range filters only match companies that hold the figure if you set employees to 50-500 companies with no employee count on file are left out even if they''re that size location hq emirate the emirate where the company is headquartered for uae headquarters hq country the country of the headquarters useful for international companies with uae operations people a company record links to the people uaegtm holds who work there the profile shows how many and you can open them from the company read what is included in a business contact record contact channels on file results and profiles show which company-level channels are on file website linkedin page company phone general email such as info or sales addresses facebook x use the has filter to find companies with a channel on file for example companies with a general email the phone number and email address themselves stay hidden until your workspace reveals them the cost is shown before you confirm example a synthetic example of what a well-filled record can look like field example name falcon freight solutions llc website falconfreight example industry logistics company size 51-200 employees founded 2011 hq emirate dubai on file website linkedin company phone another company might hold only a name an industry and an emirate both are real records the second simply has less on file next step to find companies with specific channels see using business information filters', 367, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-is-included-in-a-company-record', 'ha_what-is-included-in-a-company-record', 'What Is Included in a Company Record?', 'The fields a UAEGTM company record can hold, which ones you can filter on, and which details stay hidden until revealed.', 'A company record describes one company with a UAE presence. This article lists the fields a record can hold. Not every company has every field: completeness depends on what our sources contained.

## Identity

| Field | What it is |
|---|---|
| Name | The company''s trading or registered name |
| Website domain | The company''s own web address, such as company.ae |
| Company type | How the source classifies the company, where stated |

The website is business information, not a personal contact, so it''s shown in results without a reveal.

## Industry and size

| Field | Notes | Filter |
|---|---|---|
| Industry | UAEGTM''s industry, mapped from the source''s own terms | Industry |
| Company size | A size band, such as 51-200 employees | Company size |
| Employees | An employee count, where stated | Employees (range) |
| Annual revenue | Where the source states it | Annual revenue (range) |
| Founded | The founding year | Founded (range) |

> [!NOTE] Range filters only match companies that hold the figure. If you set Employees to 50-500, companies with no employee count on file are left out, even if they''re that size.

## Location

- **HQ emirate**: the emirate where the company is headquartered, for UAE headquarters.
- **HQ country**: the country of the headquarters, useful for international companies with UAE operations.

## People

A company record links to the people UAEGTM holds who work there. The profile shows how many, and you can open them from the company. Read [What Is Included in a Business Contact Record?](/help/articles/what-is-included-in-a-business-contact-record).

## Contact channels on file

Results and profiles show which company-level channels are on file:

- Website
- LinkedIn page
- Company phone
- General email, such as info@ or sales@ addresses
- Facebook
- X

Use the **Has** filter to find companies with a channel on file, for example companies with a general email. The phone number and email address themselves stay hidden until your workspace reveals them; the cost is shown before you confirm.

## Example

A synthetic example of what a well-filled record can look like:

| Field | Example |
|---|---|
| Name | Falcon Freight Solutions LLC |
| Website | falconfreight.example |
| Industry | Logistics |
| Company size | 51-200 employees |
| Founded | 2011 |
| HQ emirate | Dubai |
| On file | Website, LinkedIn, company phone |

Another company might hold only a name, an industry and an emirate. Both are real records; the second simply has less on file.

## Next step

To find companies with specific channels, see [Using Business Information Filters](/help/articles/using-business-information-filters).
', '{"slug":"what-is-included-in-a-company-record","categoryId":"hc_uaegtm-databases","tags":["company record","fields","industry","employees","revenue","headquarters"],"related":["understanding-the-uae-b2b-database","what-is-included-in-a-business-contact-record","understanding-business-contact-channels"],"seoTitle":"What Is Included in a UAEGTM Company Record? | UAEGTM","metaDescription":"The fields a UAEGTM company record can include, from industry, size, revenue and headquarters to the contact channels on file, and which stay hidden."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-is-included-in-a-business-contact-record', 'what-is-included-in-a-business-contact-record', 'hc_uaegtm-databases', 'What Is Included in a Business Contact Record?', 'What a person record holds: role, seniority, function, employer and location, plus which contact channels are on file and how they''re revealed.', 'A business contact record describes one professional at a company. It tells you who the person is at work and which ways of reaching them are on file. Email and phone values stay hidden until your workspace reveals them.

## Role and employer

| Field | What it is | Filter |
|---|---|---|
| Name | The person''s name | Keywords |
| Job title | The title as our source shows it | Job titles |
| Seniority | A level such as founder, owner, C-suite, director or manager | Seniority |
| Job function | The area they work in, such as finance, sales or IT | Job function |
| Department | Where the source states it | |
| Company | The company record they''re linked to | |
| Employer size | Their company''s size band | Employer size |
| Headcount | Their company''s employee count | Headcount (range) |
| Industry | Their company''s industry | Industry |
| Technologies | Technology tags held for their company | Technologies |

## Location

The person''s emirate and country, where known. The **Location** filter accepts an emirate or a place within an emirate that UAEGTM recognises.

## Contact channels on file

| Channel | What "on file" means |
|---|---|
| Email | An email address is held for the person |
| Business email | The email is on a company domain, not a free or personal provider |
| Direct phone | A phone number that is the person''s own |
| Company phone | Their company has a main number |
| LinkedIn | A LinkedIn profile is held |

A company''s main number is never shown as someone''s direct phone. If only the switchboard is held, the record shows **Company phone**, not **Direct phone**.

> [!WARNING] Some sources report an email as "verified". UAEGTM shows that as the source''s claim and never as its own verification. When UAEGTM''s own email check is switched on, emails are checked at the moment you reveal them, and an address that fails isn''t revealed or charged.

## Revealing details

Choose **Reveal** next to the email or phone. You see the cost and your balance before you confirm. A revealed detail stays visible to everyone in your workspace and is never charged twice. Details that are unavailable or removed for privacy are never charged. Read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).

## Dates on the record

"First seen", "last seen" and "seen from" dates show when our files held a fact, such as a job title. They aren''t hire or leave dates.

## Example

A synthetic record:

| Field | Example |
|---|---|
| Name | Layla Haddad |
| Job title | Head of Procurement |
| Seniority | Director |
| Function | Operations |
| Company | Falcon Freight Solutions LLC |
| Location | Dubai |
| On file | Business email, LinkedIn, company phone |

## Next step

Learn what each channel means in [Understanding Business Contact Channels](/help/articles/understanding-business-contact-channels).
', 'UAEGTM team', 'published', 0, 0, 11, '["contact record","person","job title","seniority","email","phone"]', '["understanding-the-uae-b2b-database","understanding-business-contact-channels","understanding-contact-reveals"]', 'What Is in a UAEGTM Business Contact Record? | UAEGTM', 'The fields in a UAEGTM person record: job title, seniority, function, employer and location, plus the email and phone channels on file and how reveals work.', 'what is included in a business contact record what a person record holds role seniority function employer and location plus which contact channels are on file and how they''re revealed contact record person job title seniority email phone uaegtm databases a business contact record describes one professional at a company it tells you who the person is at work and which ways of reaching them are on file email and phone values stay hidden until your workspace reveals them role and employer field what it is filter name the person''s name keywords job title the title as our source shows it job titles seniority a level such as founder owner c-suite director or manager seniority job function the area they work in such as finance sales or it job function department where the source states it company the company record they''re linked to employer size their company''s size band employer size headcount their company''s employee count headcount range industry their company''s industry industry technologies technology tags held for their company technologies location the person''s emirate and country where known the location filter accepts an emirate or a place within an emirate that uaegtm recognises contact channels on file channel what on file means email an email address is held for the person business email the email is on a company domain not a free or personal provider direct phone a phone number that is the person''s own company phone their company has a main number linkedin a linkedin profile is held a company''s main number is never shown as someone''s direct phone if only the switchboard is held the record shows company phone not direct phone some sources report an email as verified uaegtm shows that as the source''s claim and never as its own verification when uaegtm''s own email check is switched on emails are checked at the moment you reveal them and an address that fails isn''t revealed or charged revealing details choose reveal next to the email or phone you see the cost and your balance before you confirm a revealed detail stays visible to everyone in your workspace and is never charged twice details that are unavailable or removed for privacy are never charged read understanding contact reveals dates on the record first seen last seen and seen from dates show when our files held a fact such as a job title they aren''t hire or leave dates example a synthetic record field example name layla haddad job title head of procurement seniority director function operations company falcon freight solutions llc location dubai on file business email linkedin company phone next step learn what each channel means in understanding business contact channels', 406, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-is-included-in-a-business-contact-record', 'ha_what-is-included-in-a-business-contact-record', 'What Is Included in a Business Contact Record?', 'What a person record holds: role, seniority, function, employer and location, plus which contact channels are on file and how they''re revealed.', 'A business contact record describes one professional at a company. It tells you who the person is at work and which ways of reaching them are on file. Email and phone values stay hidden until your workspace reveals them.

## Role and employer

| Field | What it is | Filter |
|---|---|---|
| Name | The person''s name | Keywords |
| Job title | The title as our source shows it | Job titles |
| Seniority | A level such as founder, owner, C-suite, director or manager | Seniority |
| Job function | The area they work in, such as finance, sales or IT | Job function |
| Department | Where the source states it | |
| Company | The company record they''re linked to | |
| Employer size | Their company''s size band | Employer size |
| Headcount | Their company''s employee count | Headcount (range) |
| Industry | Their company''s industry | Industry |
| Technologies | Technology tags held for their company | Technologies |

## Location

The person''s emirate and country, where known. The **Location** filter accepts an emirate or a place within an emirate that UAEGTM recognises.

## Contact channels on file

| Channel | What "on file" means |
|---|---|
| Email | An email address is held for the person |
| Business email | The email is on a company domain, not a free or personal provider |
| Direct phone | A phone number that is the person''s own |
| Company phone | Their company has a main number |
| LinkedIn | A LinkedIn profile is held |

A company''s main number is never shown as someone''s direct phone. If only the switchboard is held, the record shows **Company phone**, not **Direct phone**.

> [!WARNING] Some sources report an email as "verified". UAEGTM shows that as the source''s claim and never as its own verification. When UAEGTM''s own email check is switched on, emails are checked at the moment you reveal them, and an address that fails isn''t revealed or charged.

## Revealing details

Choose **Reveal** next to the email or phone. You see the cost and your balance before you confirm. A revealed detail stays visible to everyone in your workspace and is never charged twice. Details that are unavailable or removed for privacy are never charged. Read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).

## Dates on the record

"First seen", "last seen" and "seen from" dates show when our files held a fact, such as a job title. They aren''t hire or leave dates.

## Example

A synthetic record:

| Field | Example |
|---|---|
| Name | Layla Haddad |
| Job title | Head of Procurement |
| Seniority | Director |
| Function | Operations |
| Company | Falcon Freight Solutions LLC |
| Location | Dubai |
| On file | Business email, LinkedIn, company phone |

## Next step

Learn what each channel means in [Understanding Business Contact Channels](/help/articles/understanding-business-contact-channels).
', '{"slug":"what-is-included-in-a-business-contact-record","categoryId":"hc_uaegtm-databases","tags":["contact record","person","job title","seniority","email","phone"],"related":["understanding-the-uae-b2b-database","understanding-business-contact-channels","understanding-contact-reveals"],"seoTitle":"What Is in a UAEGTM Business Contact Record? | UAEGTM","metaDescription":"The fields in a UAEGTM person record: job title, seniority, function, employer and location, plus the email and phone channels on file and how reveals work."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-the-local-business-database', 'understanding-the-local-business-database', 'hc_uaegtm-databases', 'Understanding the Local Business Database', 'What the Local Business database covers, how it differs from the B2B database, and the filters you can use to search it.', 'The Local Business database holds establishments you can walk into or call: restaurants, cafés, salons, clinics, gyms, shops, workshops and many more. It sits beside the B2B database and has its own search, **Local businesses**, and its own way of describing a business.

## How it differs from B2B

| | Local businesses | B2B (People and Companies) |
|---|---|---|
| A record is | One establishment at one location | A company, or a person at one |
| Organised by | Category, emirate and area | Industry, size and headquarters |
| People | Not included | Professionals with job titles |
| Online presence | Many channels, from website to TikTok | Website, LinkedIn and a few others |
| Ratings | Ratings and review counts where the source states them | Not included |

A café chain with five branches can appear as five local businesses, one per location. A standalone local business isn''t tied to a B2B company record unless UAEGTM has a clear reason to link them.

## Filters

The Local businesses search offers:

- **Keywords**: words in the business''s name or description.
- **Category**: UAEGTM''s business categories, such as dental clinics or beauty salons.
- **Emirate** and **Area**: where the business is, down to areas within an emirate.
- **Has**: channels that must be on file, such as a website or Instagram.
- **Doesn''t have**: channels that must be missing, such as no website.
- **Rating & reviews**: minimum rating and review count, from what the source states.

Read [Searching Businesses by Category](/help/articles/searching-businesses-by-category) and [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for the detail.

## Opportunity Finder

**Opportunity Finder** is the Local businesses search arranged around gaps, for example clinics with a phone and Instagram but no website. It uses the same records and filters, with **Doesn''t have** front and centre. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Places and categories are managed data

Emirates, areas and categories aren''t free text. UAEGTM maps every business to a recognised place and a category, using reference lists and the source''s own terms. Records that can''t be mapped confidently go to a review queue instead of being guessed, so a search for an area returns businesses actually placed there.

## Business status

Records carry the business status the source reports, such as operating. Treat it as a guide: a business can open, move or close between source updates.

> [!NOTE] Ratings and review counts are what the source stated when we collected the record. UAEGTM doesn''t calculate its own scores or rank businesses by quality.

## Next step

See the fields a local business can hold in [What Information Is Available for Local Businesses?](/help/articles/what-information-is-available-for-local-businesses).
', 'UAEGTM team', 'published', 1, 0, 12, '["local businesses","establishments","categories","areas","database"]', '["what-information-is-available-for-local-businesses","understanding-business-categories","what-is-opportunity-finder"]', 'Understanding the UAE Local Business Database | UAEGTM', 'How UAEGTM''s Local Business database covers shops, clinics, salons and restaurants by category, emirate and area, and how it differs from B2B search.', 'understanding the local business database what the local business database covers how it differs from the b2b database and the filters you can use to search it local businesses establishments categories areas database uaegtm databases the local business database holds establishments you can walk into or call restaurants cafes salons clinics gyms shops workshops and many more it sits beside the b2b database and has its own search local businesses and its own way of describing a business how it differs from b2b local businesses b2b people and companies a record is one establishment at one location a company or a person at one organised by category emirate and area industry size and headquarters people not included professionals with job titles online presence many channels from website to tiktok website linkedin and a few others ratings ratings and review counts where the source states them not included a cafe chain with five branches can appear as five local businesses one per location a standalone local business isn''t tied to a b2b company record unless uaegtm has a clear reason to link them filters the local businesses search offers keywords words in the business''s name or description category uaegtm''s business categories such as dental clinics or beauty salons emirate and area where the business is down to areas within an emirate has channels that must be on file such as a website or instagram doesn''t have channels that must be missing such as no website rating reviews minimum rating and review count from what the source states read searching businesses by category and searching businesses by location for the detail opportunity finder opportunity finder is the local businesses search arranged around gaps for example clinics with a phone and instagram but no website it uses the same records and filters with doesn''t have front and centre see what is opportunity finder places and categories are managed data emirates areas and categories aren''t free text uaegtm maps every business to a recognised place and a category using reference lists and the source''s own terms records that can''t be mapped confidently go to a review queue instead of being guessed so a search for an area returns businesses actually placed there business status records carry the business status the source reports such as operating treat it as a guide a business can open move or close between source updates ratings and review counts are what the source stated when we collected the record uaegtm doesn''t calculate its own scores or rank businesses by quality next step see the fields a local business can hold in what information is available for local businesses', 404, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-the-local-business-database', 'ha_understanding-the-local-business-database', 'Understanding the Local Business Database', 'What the Local Business database covers, how it differs from the B2B database, and the filters you can use to search it.', 'The Local Business database holds establishments you can walk into or call: restaurants, cafés, salons, clinics, gyms, shops, workshops and many more. It sits beside the B2B database and has its own search, **Local businesses**, and its own way of describing a business.

## How it differs from B2B

| | Local businesses | B2B (People and Companies) |
|---|---|---|
| A record is | One establishment at one location | A company, or a person at one |
| Organised by | Category, emirate and area | Industry, size and headquarters |
| People | Not included | Professionals with job titles |
| Online presence | Many channels, from website to TikTok | Website, LinkedIn and a few others |
| Ratings | Ratings and review counts where the source states them | Not included |

A café chain with five branches can appear as five local businesses, one per location. A standalone local business isn''t tied to a B2B company record unless UAEGTM has a clear reason to link them.

## Filters

The Local businesses search offers:

- **Keywords**: words in the business''s name or description.
- **Category**: UAEGTM''s business categories, such as dental clinics or beauty salons.
- **Emirate** and **Area**: where the business is, down to areas within an emirate.
- **Has**: channels that must be on file, such as a website or Instagram.
- **Doesn''t have**: channels that must be missing, such as no website.
- **Rating & reviews**: minimum rating and review count, from what the source states.

Read [Searching Businesses by Category](/help/articles/searching-businesses-by-category) and [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for the detail.

## Opportunity Finder

**Opportunity Finder** is the Local businesses search arranged around gaps, for example clinics with a phone and Instagram but no website. It uses the same records and filters, with **Doesn''t have** front and centre. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Places and categories are managed data

Emirates, areas and categories aren''t free text. UAEGTM maps every business to a recognised place and a category, using reference lists and the source''s own terms. Records that can''t be mapped confidently go to a review queue instead of being guessed, so a search for an area returns businesses actually placed there.

## Business status

Records carry the business status the source reports, such as operating. Treat it as a guide: a business can open, move or close between source updates.

> [!NOTE] Ratings and review counts are what the source stated when we collected the record. UAEGTM doesn''t calculate its own scores or rank businesses by quality.

## Next step

See the fields a local business can hold in [What Information Is Available for Local Businesses?](/help/articles/what-information-is-available-for-local-businesses).
', '{"slug":"understanding-the-local-business-database","categoryId":"hc_uaegtm-databases","tags":["local businesses","establishments","categories","areas","database"],"related":["what-information-is-available-for-local-businesses","understanding-business-categories","what-is-opportunity-finder"],"seoTitle":"Understanding the UAE Local Business Database | UAEGTM","metaDescription":"How UAEGTM''s Local Business database covers shops, clinics, salons and restaurants by category, emirate and area, and how it differs from B2B search."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-information-is-available-for-local-businesses', 'what-information-is-available-for-local-businesses', 'hc_uaegtm-databases', 'What Information Is Available for Local Businesses?', 'The fields a local business record can hold, from name, categories and address to the online channels, opening hours, rating and reviews.', 'A local business record describes one establishment at one location. This article lists what a record can hold. Most records hold some of these fields, not all of them.

## Identity and place

| Field | What it is |
|---|---|
| Name | The business name as the source shows it |
| Categories | One or more UAEGTM categories, such as dental clinic |
| Emirate | The emirate it''s in |
| Area | The area within the emirate, where it could be mapped |
| Address | The street address, where stated |
| Map location | Latitude and longitude, where stated |
| Business status | The status the source reports |

## About the business

- **Website**: the business''s own site, shown in results without a reveal because it''s business information.
- **Description**: the source''s description of the business, where there is one.
- **Opening hours**: where the source lists them.
- **Rating** and **review count**: as stated by the source when collected. UAEGTM doesn''t compute its own score.

## Online channels on file

Results show which channels are on file for the business:

| Channel | |
|---|---|
| Website | Email |
| Phone | WhatsApp |
| Instagram | Facebook |
| LinkedIn | X |
| YouTube | TikTok |
| Pinterest | Snapchat |
| Telegram | |

"On file" means our record holds that channel. Phone numbers and email addresses stay hidden until your workspace reveals them; you see the cost first.

> [!TIP] Use **Has** and **Doesn''t have** together. "Has Instagram, doesn''t have website" finds businesses active on social media without a site of their own, a common starting point for agencies.

## What a missing channel means

If a channel isn''t on file, our record doesn''t hold it. The business may still have one we haven''t collected. That''s why Opportunity Finder results are a shortlist to check, not proof that a business lacks a website. See [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).

## Example

A synthetic record:

| Field | Example |
|---|---|
| Name | Pearl Bay Dental Care |
| Categories | Dental clinic |
| Emirate and area | Abu Dhabi, Khalifa City |
| Rating | 4.6 from 212 reviews (source) |
| On file | Phone, WhatsApp, Instagram |
| Not on file | Website, email |

## Exporting local businesses

You can export local business records you have access to, choosing the fields. Contact fields not yet revealed in your workspace use credits, shown before you confirm. Read [How CSV Exports Work](/help/articles/how-csv-exports-work).

## Next step

Learn how categories are organised in [Understanding Business Categories](/help/articles/understanding-business-categories).
', 'UAEGTM team', 'published', 0, 0, 13, '["local business record","fields","address","channels","rating","opening hours"]', '["understanding-the-local-business-database","understanding-business-contact-channels","what-does-an-average-business-lead-include"]', 'What Information Is Available for Local Businesses? | UAEGTM', 'The fields a UAEGTM local business record can include: name, categories, address and map location, website, opening hours, rating, reviews and channels.', 'what information is available for local businesses the fields a local business record can hold from name categories and address to the online channels opening hours rating and reviews local business record fields address channels rating opening hours uaegtm databases a local business record describes one establishment at one location this article lists what a record can hold most records hold some of these fields not all of them identity and place field what it is name the business name as the source shows it categories one or more uaegtm categories such as dental clinic emirate the emirate it''s in area the area within the emirate where it could be mapped address the street address where stated map location latitude and longitude where stated business status the status the source reports about the business website the business''s own site shown in results without a reveal because it''s business information description the source''s description of the business where there is one opening hours where the source lists them rating and review count as stated by the source when collected uaegtm doesn''t compute its own score online channels on file results show which channels are on file for the business channel website email phone whatsapp instagram facebook linkedin x youtube tiktok pinterest snapchat telegram on file means our record holds that channel phone numbers and email addresses stay hidden until your workspace reveals them you see the cost first use has and doesn''t have together has instagram doesn''t have website finds businesses active on social media without a site of their own a common starting point for agencies what a missing channel means if a channel isn''t on file our record doesn''t hold it the business may still have one we haven''t collected that''s why opportunity finder results are a shortlist to check not proof that a business lacks a website see finding businesses with missing online channels example a synthetic record field example name pearl bay dental care categories dental clinic emirate and area abu dhabi khalifa city rating 4 6 from 212 reviews source on file phone whatsapp instagram not on file website email exporting local businesses you can export local business records you have access to choosing the fields contact fields not yet revealed in your workspace use credits shown before you confirm read how csv exports work next step learn how categories are organised in understanding business categories', 359, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-information-is-available-for-local-businesses', 'ha_what-information-is-available-for-local-businesses', 'What Information Is Available for Local Businesses?', 'The fields a local business record can hold, from name, categories and address to the online channels, opening hours, rating and reviews.', 'A local business record describes one establishment at one location. This article lists what a record can hold. Most records hold some of these fields, not all of them.

## Identity and place

| Field | What it is |
|---|---|
| Name | The business name as the source shows it |
| Categories | One or more UAEGTM categories, such as dental clinic |
| Emirate | The emirate it''s in |
| Area | The area within the emirate, where it could be mapped |
| Address | The street address, where stated |
| Map location | Latitude and longitude, where stated |
| Business status | The status the source reports |

## About the business

- **Website**: the business''s own site, shown in results without a reveal because it''s business information.
- **Description**: the source''s description of the business, where there is one.
- **Opening hours**: where the source lists them.
- **Rating** and **review count**: as stated by the source when collected. UAEGTM doesn''t compute its own score.

## Online channels on file

Results show which channels are on file for the business:

| Channel | |
|---|---|
| Website | Email |
| Phone | WhatsApp |
| Instagram | Facebook |
| LinkedIn | X |
| YouTube | TikTok |
| Pinterest | Snapchat |
| Telegram | |

"On file" means our record holds that channel. Phone numbers and email addresses stay hidden until your workspace reveals them; you see the cost first.

> [!TIP] Use **Has** and **Doesn''t have** together. "Has Instagram, doesn''t have website" finds businesses active on social media without a site of their own, a common starting point for agencies.

## What a missing channel means

If a channel isn''t on file, our record doesn''t hold it. The business may still have one we haven''t collected. That''s why Opportunity Finder results are a shortlist to check, not proof that a business lacks a website. See [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).

## Example

A synthetic record:

| Field | Example |
|---|---|
| Name | Pearl Bay Dental Care |
| Categories | Dental clinic |
| Emirate and area | Abu Dhabi, Khalifa City |
| Rating | 4.6 from 212 reviews (source) |
| On file | Phone, WhatsApp, Instagram |
| Not on file | Website, email |

## Exporting local businesses

You can export local business records you have access to, choosing the fields. Contact fields not yet revealed in your workspace use credits, shown before you confirm. Read [How CSV Exports Work](/help/articles/how-csv-exports-work).

## Next step

Learn how categories are organised in [Understanding Business Categories](/help/articles/understanding-business-categories).
', '{"slug":"what-information-is-available-for-local-businesses","categoryId":"hc_uaegtm-databases","tags":["local business record","fields","address","channels","rating","opening hours"],"related":["understanding-the-local-business-database","understanding-business-contact-channels","what-does-an-average-business-lead-include"],"seoTitle":"What Information Is Available for Local Businesses? | UAEGTM","metaDescription":"The fields a UAEGTM local business record can include: name, categories, address and map location, website, opening hours, rating, reviews and channels."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-business-categories', 'understanding-business-categories', 'hc_uaegtm-databases', 'Understanding Business Categories', 'How UAEGTM organises businesses into industries and categories, how source terms are mapped, and when to use Keywords instead.', 'Sources describe businesses in their own words: one calls a place a "dental surgery", another a "dentist", a third "oral care clinic". UAEGTM maps all of them to one category so a single filter finds them all.

## Industries and categories

UAEGTM uses two levels:

| Level | Used in | Example |
|---|---|---|
| Industry | Companies and People searches, and as a group for local categories | Healthcare |
| Category | Local businesses search | Dental clinic |

Each local category belongs to an industry. Companies carry an industry; local businesses carry one or more categories.

## How mapping works

1. Each source''s category terms are recorded as they arrive.
2. The UAEGTM team maps each term to a category, once, in a managed list.
3. Every business with that term is placed in the category.
4. Terms with no confident match go to a review queue instead of being guessed.

The list of industries, categories and mappings is managed data, not something hardcoded into the app, so it improves as new sources are added.

## Choosing between Category and Keywords

| Use | When |
|---|---|
| **Category** | The kind of business you want has a category, such as beauty salons |
| **Keywords** | You want a word in the name or description, such as "organic" or "24 hour" |
| Both | A category plus a keyword, such as cafés with "specialty" in the description |

> [!TIP] If you can''t find a category for a niche, try Keywords. Habibi research does the same: when it suggests a kind of business UAEGTM doesn''t have as a category, it runs a keyword search instead and labels it "keyword match".

## A business in more than one category

Local businesses can have several categories. A gym with a physiotherapy room might be in both, so it appears in either search. Counts per category can therefore add up to more than the total.

## Industry in People search

In People search, **Industry** is matched exactly against UAEGTM''s industry names. A word that isn''t an industry returns no results rather than partial matches, so pick a value from the list.

## Limitations

Categories describe what a business is, as our sources show it. A business that changed what it does may still sit in its old category until a newer source updates it, and a category never tells you a business''s size.

## Next step

Put this into practice in [Searching Businesses by Category](/help/articles/searching-businesses-by-category), or let Habibi suggest categories in [Finding Business Categories for Your Product](/help/articles/finding-business-categories-for-your-product).
', 'UAEGTM team', 'published', 0, 0, 14, '["categories","industries","taxonomy","keywords","classification"]', '["searching-businesses-by-category","finding-business-categories-for-your-product","understanding-the-local-business-database"]', 'Understanding UAEGTM Business Categories and Industries | UAEGTM', 'How UAEGTM groups UAE businesses into industries and categories, maps each source''s own terms to them, and when a keyword search works better.', 'understanding business categories how uaegtm organises businesses into industries and categories how source terms are mapped and when to use keywords instead categories industries taxonomy keywords classification uaegtm databases sources describe businesses in their own words one calls a place a dental surgery another a dentist a third oral care clinic uaegtm maps all of them to one category so a single filter finds them all industries and categories uaegtm uses two levels level used in example industry companies and people searches and as a group for local categories healthcare category local businesses search dental clinic each local category belongs to an industry companies carry an industry local businesses carry one or more categories how mapping works each source''s category terms are recorded as they arrive the uaegtm team maps each term to a category once in a managed list every business with that term is placed in the category terms with no confident match go to a review queue instead of being guessed the list of industries categories and mappings is managed data not something hardcoded into the app so it improves as new sources are added choosing between category and keywords use when category the kind of business you want has a category such as beauty salons keywords you want a word in the name or description such as organic or 24 hour both a category plus a keyword such as cafes with specialty in the description if you can''t find a category for a niche try keywords habibi research does the same when it suggests a kind of business uaegtm doesn''t have as a category it runs a keyword search instead and labels it keyword match a business in more than one category local businesses can have several categories a gym with a physiotherapy room might be in both so it appears in either search counts per category can therefore add up to more than the total industry in people search in people search industry is matched exactly against uaegtm''s industry names a word that isn''t an industry returns no results rather than partial matches so pick a value from the list limitations categories describe what a business is as our sources show it a business that changed what it does may still sit in its old category until a newer source updates it and a category never tells you a business''s size next step put this into practice in searching businesses by category or let habibi suggest categories in finding business categories for your product', 390, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-business-categories', 'ha_understanding-business-categories', 'Understanding Business Categories', 'How UAEGTM organises businesses into industries and categories, how source terms are mapped, and when to use Keywords instead.', 'Sources describe businesses in their own words: one calls a place a "dental surgery", another a "dentist", a third "oral care clinic". UAEGTM maps all of them to one category so a single filter finds them all.

## Industries and categories

UAEGTM uses two levels:

| Level | Used in | Example |
|---|---|---|
| Industry | Companies and People searches, and as a group for local categories | Healthcare |
| Category | Local businesses search | Dental clinic |

Each local category belongs to an industry. Companies carry an industry; local businesses carry one or more categories.

## How mapping works

1. Each source''s category terms are recorded as they arrive.
2. The UAEGTM team maps each term to a category, once, in a managed list.
3. Every business with that term is placed in the category.
4. Terms with no confident match go to a review queue instead of being guessed.

The list of industries, categories and mappings is managed data, not something hardcoded into the app, so it improves as new sources are added.

## Choosing between Category and Keywords

| Use | When |
|---|---|
| **Category** | The kind of business you want has a category, such as beauty salons |
| **Keywords** | You want a word in the name or description, such as "organic" or "24 hour" |
| Both | A category plus a keyword, such as cafés with "specialty" in the description |

> [!TIP] If you can''t find a category for a niche, try Keywords. Habibi research does the same: when it suggests a kind of business UAEGTM doesn''t have as a category, it runs a keyword search instead and labels it "keyword match".

## A business in more than one category

Local businesses can have several categories. A gym with a physiotherapy room might be in both, so it appears in either search. Counts per category can therefore add up to more than the total.

## Industry in People search

In People search, **Industry** is matched exactly against UAEGTM''s industry names. A word that isn''t an industry returns no results rather than partial matches, so pick a value from the list.

## Limitations

Categories describe what a business is, as our sources show it. A business that changed what it does may still sit in its old category until a newer source updates it, and a category never tells you a business''s size.

## Next step

Put this into practice in [Searching Businesses by Category](/help/articles/searching-businesses-by-category), or let Habibi suggest categories in [Finding Business Categories for Your Product](/help/articles/finding-business-categories-for-your-product).
', '{"slug":"understanding-business-categories","categoryId":"hc_uaegtm-databases","tags":["categories","industries","taxonomy","keywords","classification"],"related":["searching-businesses-by-category","finding-business-categories-for-your-product","understanding-the-local-business-database"],"seoTitle":"Understanding UAEGTM Business Categories and Industries | UAEGTM","metaDescription":"How UAEGTM groups UAE businesses into industries and categories, maps each source''s own terms to them, and when a keyword search works better."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_exploring-the-seven-emirates', 'exploring-the-seven-emirates', 'hc_uaegtm-databases', 'Exploring the Seven Emirates', 'How each search handles the seven emirates, the difference between HQ emirate, Location and Area, and tips for searching across emirates.', 'UAEGTM is built around the seven emirates: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah. Every search lets you focus on one, several or all of them, but each search asks the question in its own way.

## How each search uses emirates

| Search | Filter | What it means |
|---|---|---|
| Companies | HQ emirate | Where the company is headquartered |
| People | Location | Where the person is based: an emirate or a recognised place within one |
| Local businesses | Emirate, then Area | Where the establishment is, down to the area |

So a company headquartered in Dubai can employ someone based in Abu Dhabi. To find people in Abu Dhabi, filter People by Location rather than by their company''s headquarters.

## Areas within an emirate

In Local businesses, **Area** narrows to places inside an emirate, such as a district or neighbourhood. Places and their alternative names, including Arabic names, are managed reference data. A business is placed in an area only when its address matches confidently; otherwise it stays at the emirate level and goes to review.

> [!NOTE] UAEGTM never guesses a place. If you filter by an area, the results are businesses placed there, but a business with an unclear address may only be found by its emirate.

## Searching several emirates

Choosing several emirates matches any of them. A common pattern:

:::steps
1. Start wide: choose the emirates you can serve, for example Dubai, Sharjah and Ajman.
2. Compare: switch between them to see how the count changes, or ask Habibi to "compare this with Abu Dhabi".
3. Narrow: keep the emirates where the fit looks strongest.
:::

## Excluding an emirate

Many filters offer **Exclude**. Excluding Dubai from a Companies search finds companies headquartered in the other emirates, useful when Dubai is already covered by another team.

## Your target markets

The markets you choose during setup, or later in **Settings → Preferences**, shape suggestions such as Habibi research''s emirates. They don''t hide records: a search with your own filters always covers every emirate you pick.

## Counts by emirate

Each emirate value in a filter can show a count for your current filters. Counts are exact unless labelled "about" or "at least". Read [How UAEGTM Search Works](/help/articles/how-uaegtm-search-works).

## Next step

See [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for step-by-step examples.
', 'UAEGTM team', 'published', 0, 0, 15, '["emirates","dubai","abu dhabi","sharjah","location","areas"]', '["searching-businesses-by-location","understanding-the-local-business-database","understanding-the-uae-b2b-database"]', 'Exploring the Seven Emirates in UAEGTM Searches | UAEGTM', 'How UAEGTM covers Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah, and how emirate filters differ in each search.', 'exploring the seven emirates how each search handles the seven emirates the difference between hq emirate location and area and tips for searching across emirates emirates dubai abu dhabi sharjah location areas uaegtm databases uaegtm is built around the seven emirates abu dhabi dubai sharjah ajman umm al quwain ras al khaimah and fujairah every search lets you focus on one several or all of them but each search asks the question in its own way how each search uses emirates search filter what it means companies hq emirate where the company is headquartered people location where the person is based an emirate or a recognised place within one local businesses emirate then area where the establishment is down to the area so a company headquartered in dubai can employ someone based in abu dhabi to find people in abu dhabi filter people by location rather than by their company''s headquarters areas within an emirate in local businesses area narrows to places inside an emirate such as a district or neighbourhood places and their alternative names including arabic names are managed reference data a business is placed in an area only when its address matches confidently otherwise it stays at the emirate level and goes to review uaegtm never guesses a place if you filter by an area the results are businesses placed there but a business with an unclear address may only be found by its emirate searching several emirates choosing several emirates matches any of them a common pattern start wide choose the emirates you can serve for example dubai sharjah and ajman compare switch between them to see how the count changes or ask habibi to compare this with abu dhabi narrow keep the emirates where the fit looks strongest excluding an emirate many filters offer exclude excluding dubai from a companies search finds companies headquartered in the other emirates useful when dubai is already covered by another team your target markets the markets you choose during setup or later in settings preferences shape suggestions such as habibi research''s emirates they don''t hide records a search with your own filters always covers every emirate you pick counts by emirate each emirate value in a filter can show a count for your current filters counts are exact unless labelled about or at least read how uaegtm search works next step see searching businesses by location for step-by-step examples', 366, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_exploring-the-seven-emirates', 'ha_exploring-the-seven-emirates', 'Exploring the Seven Emirates', 'How each search handles the seven emirates, the difference between HQ emirate, Location and Area, and tips for searching across emirates.', 'UAEGTM is built around the seven emirates: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah. Every search lets you focus on one, several or all of them, but each search asks the question in its own way.

## How each search uses emirates

| Search | Filter | What it means |
|---|---|---|
| Companies | HQ emirate | Where the company is headquartered |
| People | Location | Where the person is based: an emirate or a recognised place within one |
| Local businesses | Emirate, then Area | Where the establishment is, down to the area |

So a company headquartered in Dubai can employ someone based in Abu Dhabi. To find people in Abu Dhabi, filter People by Location rather than by their company''s headquarters.

## Areas within an emirate

In Local businesses, **Area** narrows to places inside an emirate, such as a district or neighbourhood. Places and their alternative names, including Arabic names, are managed reference data. A business is placed in an area only when its address matches confidently; otherwise it stays at the emirate level and goes to review.

> [!NOTE] UAEGTM never guesses a place. If you filter by an area, the results are businesses placed there, but a business with an unclear address may only be found by its emirate.

## Searching several emirates

Choosing several emirates matches any of them. A common pattern:

:::steps
1. Start wide: choose the emirates you can serve, for example Dubai, Sharjah and Ajman.
2. Compare: switch between them to see how the count changes, or ask Habibi to "compare this with Abu Dhabi".
3. Narrow: keep the emirates where the fit looks strongest.
:::

## Excluding an emirate

Many filters offer **Exclude**. Excluding Dubai from a Companies search finds companies headquartered in the other emirates, useful when Dubai is already covered by another team.

## Your target markets

The markets you choose during setup, or later in **Settings → Preferences**, shape suggestions such as Habibi research''s emirates. They don''t hide records: a search with your own filters always covers every emirate you pick.

## Counts by emirate

Each emirate value in a filter can show a count for your current filters. Counts are exact unless labelled "about" or "at least". Read [How UAEGTM Search Works](/help/articles/how-uaegtm-search-works).

## Next step

See [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for step-by-step examples.
', '{"slug":"exploring-the-seven-emirates","categoryId":"hc_uaegtm-databases","tags":["emirates","dubai","abu dhabi","sharjah","location","areas"],"related":["searching-businesses-by-location","understanding-the-local-business-database","understanding-the-uae-b2b-database"],"seoTitle":"Exploring the Seven Emirates in UAEGTM Searches | UAEGTM","metaDescription":"How UAEGTM covers Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah, and how emirate filters differ in each search."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-business-contact-channels', 'understanding-business-contact-channels', 'hc_uaegtm-databases', 'Understanding Business Contact Channels', 'What each contact channel means in UAEGTM, the difference between on file and revealed, and why a company phone is never a direct phone.', 'A contact channel is a way of reaching a person or business, such as an email address, a phone number or an Instagram page. UAEGTM shows which channels are on file for each record, so you can decide who to prioritise before spending anything.

## On file versus revealed

| State | What you see | Cost |
|---|---|---|
| On file | A marker that the channel exists in our record | Free |
| Not on file | No marker: our record doesn''t hold it | Free |
| Revealed | The actual email address or phone number | Credits, shown before you confirm |

Websites and social profile links are business information and appear without a reveal. Email addresses and phone numbers are hidden until your workspace reveals them.

## People channels

| Channel | Meaning |
|---|---|
| Email | Some email address is held for the person |
| Business email | The email is on a company domain, not a free or personal provider |
| Direct phone | A number that belongs to the person |
| Company phone | Their company has a main number |
| LinkedIn | A LinkedIn profile is held |

> [!WARNING] A company switchboard is never labelled as someone''s direct phone. If you need a person''s own line, filter **Has → Direct phone on file**.

## Company channels

Website, LinkedIn page, company phone, general email (addresses such as info@ or sales@), Facebook and X.

## Local business channels

Website, email, phone, WhatsApp, Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, Snapchat and Telegram.

## Using channels in searches

- **Has** keeps only records with every channel you choose on file.
- **Doesn''t have** (Local businesses) keeps only records with none of the channels you choose.

For example, People with **Has → Business email** gives you a list you can reach by email once revealed. Local businesses with **Has → Instagram** and **Doesn''t have → Website** finds businesses without a site. See [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).

## Email statuses

Some sources say an email was "verified". UAEGTM keeps that as the source''s claim, labelled as such, and never shows it as its own result. When UAEGTM''s email verification is on, each email is checked when you reveal it. An address that comes back invalid, disposable, catch-all or unknown isn''t revealed and you aren''t charged.

## Privacy

A person can ask for their data to be removed. A removed contact detail disappears from search, reveals and exports for every workspace and doesn''t return through a later import. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Next step

Before revealing, read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).
', 'UAEGTM team', 'published', 0, 0, 16, '["contact channels","email","phone","whatsapp","social","on file"]', '["what-is-included-in-a-business-contact-record","understanding-has-and-doesnt-have-filters","understanding-contact-reveals"]', 'Understanding Business Contact Channels in UAEGTM | UAEGTM', 'What each UAEGTM contact channel means, from business email and direct phone to WhatsApp and Instagram, and the difference between on file and revealed.', 'understanding business contact channels what each contact channel means in uaegtm the difference between on file and revealed and why a company phone is never a direct phone contact channels email phone whatsapp social on file uaegtm databases a contact channel is a way of reaching a person or business such as an email address a phone number or an instagram page uaegtm shows which channels are on file for each record so you can decide who to prioritise before spending anything on file versus revealed state what you see cost on file a marker that the channel exists in our record free not on file no marker our record doesn''t hold it free revealed the actual email address or phone number credits shown before you confirm websites and social profile links are business information and appear without a reveal email addresses and phone numbers are hidden until your workspace reveals them people channels channel meaning email some email address is held for the person business email the email is on a company domain not a free or personal provider direct phone a number that belongs to the person company phone their company has a main number linkedin a linkedin profile is held a company switchboard is never labelled as someone''s direct phone if you need a person''s own line filter has direct phone on file company channels website linkedin page company phone general email addresses such as info or sales facebook and x local business channels website email phone whatsapp instagram facebook linkedin x youtube tiktok pinterest snapchat and telegram using channels in searches has keeps only records with every channel you choose on file doesn''t have local businesses keeps only records with none of the channels you choose for example people with has business email gives you a list you can reach by email once revealed local businesses with has instagram and doesn''t have website finds businesses without a site see understanding has and doesn''t have filters email statuses some sources say an email was verified uaegtm keeps that as the source''s claim labelled as such and never shows it as its own result when uaegtm''s email verification is on each email is checked when you reveal it an address that comes back invalid disposable catch-all or unknown isn''t revealed and you aren''t charged privacy a person can ask for their data to be removed a removed contact detail disappears from search reveals and exports for every workspace and doesn''t return through a later import see how to request data removal next step before revealing read understanding contact reveals', 393, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-business-contact-channels', 'ha_understanding-business-contact-channels', 'Understanding Business Contact Channels', 'What each contact channel means in UAEGTM, the difference between on file and revealed, and why a company phone is never a direct phone.', 'A contact channel is a way of reaching a person or business, such as an email address, a phone number or an Instagram page. UAEGTM shows which channels are on file for each record, so you can decide who to prioritise before spending anything.

## On file versus revealed

| State | What you see | Cost |
|---|---|---|
| On file | A marker that the channel exists in our record | Free |
| Not on file | No marker: our record doesn''t hold it | Free |
| Revealed | The actual email address or phone number | Credits, shown before you confirm |

Websites and social profile links are business information and appear without a reveal. Email addresses and phone numbers are hidden until your workspace reveals them.

## People channels

| Channel | Meaning |
|---|---|
| Email | Some email address is held for the person |
| Business email | The email is on a company domain, not a free or personal provider |
| Direct phone | A number that belongs to the person |
| Company phone | Their company has a main number |
| LinkedIn | A LinkedIn profile is held |

> [!WARNING] A company switchboard is never labelled as someone''s direct phone. If you need a person''s own line, filter **Has → Direct phone on file**.

## Company channels

Website, LinkedIn page, company phone, general email (addresses such as info@ or sales@), Facebook and X.

## Local business channels

Website, email, phone, WhatsApp, Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, Snapchat and Telegram.

## Using channels in searches

- **Has** keeps only records with every channel you choose on file.
- **Doesn''t have** (Local businesses) keeps only records with none of the channels you choose.

For example, People with **Has → Business email** gives you a list you can reach by email once revealed. Local businesses with **Has → Instagram** and **Doesn''t have → Website** finds businesses without a site. See [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).

## Email statuses

Some sources say an email was "verified". UAEGTM keeps that as the source''s claim, labelled as such, and never shows it as its own result. When UAEGTM''s email verification is on, each email is checked when you reveal it. An address that comes back invalid, disposable, catch-all or unknown isn''t revealed and you aren''t charged.

## Privacy

A person can ask for their data to be removed. A removed contact detail disappears from search, reveals and exports for every workspace and doesn''t return through a later import. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Next step

Before revealing, read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).
', '{"slug":"understanding-business-contact-channels","categoryId":"hc_uaegtm-databases","tags":["contact channels","email","phone","whatsapp","social","on file"],"related":["what-is-included-in-a-business-contact-record","understanding-has-and-doesnt-have-filters","understanding-contact-reveals"],"seoTitle":"Understanding Business Contact Channels in UAEGTM | UAEGTM","metaDescription":"What each UAEGTM contact channel means, from business email and direct phone to WhatsApp and Instagram, and the difference between on file and revealed."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-does-an-average-business-lead-include', 'what-does-an-average-business-lead-include', 'hc_uaegtm-databases', 'What Does an Average Business Lead Include?', 'The layers a UAEGTM lead is made of, which fields are usually present, which are optional, and why completeness varies from record to record.', 'There isn''t one fixed shape for a UAEGTM lead. A record is built from what our sources hold about that business or person, so two leads in the same search can carry very different amounts of detail. It helps to think of a lead in layers.

## The layers of a lead

| Layer | Examples | How often present |
|---|---|---|
| Business identity | Name, and for companies a website domain | Always a name; other parts vary |
| Category and geography | Industry or category, emirate, area or HQ emirate | Usually, once mapped |
| Website information | The business''s own website | Often for companies, less often for small local businesses |
| Contact-channel indicators | Which channels are on file: phone, email, WhatsApp, social profiles | Varies widely |
| Professional contact information | For people: job title, seniority, function, employer | B2B people only |
| Optional fields | Employees, revenue, founded, rating, reviews, opening hours, description | Often missing |

## Identity first

Every record has a name. Companies usually have an industry and headquarters; local businesses a category and emirate. If a business couldn''t be placed confidently, it stays at the emirate level rather than being given a guessed area.

## Indicators, not values

The contact layer in search results is a set of indicators: it tells you a business email or a phone is on file, not what it is. Values are revealed one by one with credits. This lets you judge a list''s reach for free.

## Professional details

People records add a role: the job title as the source shows it, plus seniority and function derived from it. A source''s job title can be out of date; the "last seen" date tells you when our files last showed it.

## Two synthetic examples

| Field | Lead A (company contact) | Lead B (local business) |
|---|---|---|
| Name | Omar Saleh | Sunrise Laundry |
| Role | Finance Director | — |
| Company or category | Gulf Packaging Industries | Laundry service |
| Location | Sharjah | Ajman, Al Nuaimiya |
| Website | gulfpackaging.example | Not on file |
| On file | Business email, LinkedIn | Phone, WhatsApp |
| Optional | Company size 201-500 | Rating 4.2 from 38 reviews |

Both are complete enough to act on, in different ways.

> [!WARNING] Don''t plan on every record holding every field. If a field matters to your workflow, filter for it, such as **Has → Direct phone on file**, and the count tells you how many records meet it.

## Why completeness varies

Different sources capture different facts, businesses publish different amounts online, and UAEGTM never fills gaps with invented values. A missing field means our record doesn''t hold it, not that the business lacks it.

## Next step

Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) for how counts and coverage should be read.
', 'UAEGTM team', 'published', 0, 0, 17, '["lead","fields","completeness","record","example"]', '["understanding-data-availability-and-limitations","what-is-included-in-a-company-record","what-information-is-available-for-local-businesses"]', 'What Does an Average Business Lead Include? | UAEGTM', 'The layers of a UAEGTM business lead: identity, category and location, website, contact channels on file and professional details, and why records differ.', 'what does an average business lead include the layers a uaegtm lead is made of which fields are usually present which are optional and why completeness varies from record to record lead fields completeness record example uaegtm databases there isn''t one fixed shape for a uaegtm lead a record is built from what our sources hold about that business or person so two leads in the same search can carry very different amounts of detail it helps to think of a lead in layers the layers of a lead layer examples how often present business identity name and for companies a website domain always a name other parts vary category and geography industry or category emirate area or hq emirate usually once mapped website information the business''s own website often for companies less often for small local businesses contact-channel indicators which channels are on file phone email whatsapp social profiles varies widely professional contact information for people job title seniority function employer b2b people only optional fields employees revenue founded rating reviews opening hours description often missing identity first every record has a name companies usually have an industry and headquarters local businesses a category and emirate if a business couldn''t be placed confidently it stays at the emirate level rather than being given a guessed area indicators not values the contact layer in search results is a set of indicators it tells you a business email or a phone is on file not what it is values are revealed one by one with credits this lets you judge a list''s reach for free professional details people records add a role the job title as the source shows it plus seniority and function derived from it a source''s job title can be out of date the last seen date tells you when our files last showed it two synthetic examples field lead a company contact lead b local business name omar saleh sunrise laundry role finance director company or category gulf packaging industries laundry service location sharjah ajman al nuaimiya website gulfpackaging example not on file on file business email linkedin phone whatsapp optional company size 201-500 rating 4 2 from 38 reviews both are complete enough to act on in different ways don''t plan on every record holding every field if a field matters to your workflow filter for it such as has direct phone on file and the count tells you how many records meet it why completeness varies different sources capture different facts businesses publish different amounts online and uaegtm never fills gaps with invented values a missing field means our record doesn''t hold it not that the business lacks it next step read understanding data availability and limitations for how counts and coverage should be read', 420, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-does-an-average-business-lead-include', 'ha_what-does-an-average-business-lead-include', 'What Does an Average Business Lead Include?', 'The layers a UAEGTM lead is made of, which fields are usually present, which are optional, and why completeness varies from record to record.', 'There isn''t one fixed shape for a UAEGTM lead. A record is built from what our sources hold about that business or person, so two leads in the same search can carry very different amounts of detail. It helps to think of a lead in layers.

## The layers of a lead

| Layer | Examples | How often present |
|---|---|---|
| Business identity | Name, and for companies a website domain | Always a name; other parts vary |
| Category and geography | Industry or category, emirate, area or HQ emirate | Usually, once mapped |
| Website information | The business''s own website | Often for companies, less often for small local businesses |
| Contact-channel indicators | Which channels are on file: phone, email, WhatsApp, social profiles | Varies widely |
| Professional contact information | For people: job title, seniority, function, employer | B2B people only |
| Optional fields | Employees, revenue, founded, rating, reviews, opening hours, description | Often missing |

## Identity first

Every record has a name. Companies usually have an industry and headquarters; local businesses a category and emirate. If a business couldn''t be placed confidently, it stays at the emirate level rather than being given a guessed area.

## Indicators, not values

The contact layer in search results is a set of indicators: it tells you a business email or a phone is on file, not what it is. Values are revealed one by one with credits. This lets you judge a list''s reach for free.

## Professional details

People records add a role: the job title as the source shows it, plus seniority and function derived from it. A source''s job title can be out of date; the "last seen" date tells you when our files last showed it.

## Two synthetic examples

| Field | Lead A (company contact) | Lead B (local business) |
|---|---|---|
| Name | Omar Saleh | Sunrise Laundry |
| Role | Finance Director | — |
| Company or category | Gulf Packaging Industries | Laundry service |
| Location | Sharjah | Ajman, Al Nuaimiya |
| Website | gulfpackaging.example | Not on file |
| On file | Business email, LinkedIn | Phone, WhatsApp |
| Optional | Company size 201-500 | Rating 4.2 from 38 reviews |

Both are complete enough to act on, in different ways.

> [!WARNING] Don''t plan on every record holding every field. If a field matters to your workflow, filter for it, such as **Has → Direct phone on file**, and the count tells you how many records meet it.

## Why completeness varies

Different sources capture different facts, businesses publish different amounts online, and UAEGTM never fills gaps with invented values. A missing field means our record doesn''t hold it, not that the business lacks it.

## Next step

Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) for how counts and coverage should be read.
', '{"slug":"what-does-an-average-business-lead-include","categoryId":"hc_uaegtm-databases","tags":["lead","fields","completeness","record","example"],"related":["understanding-data-availability-and-limitations","what-is-included-in-a-company-record","what-information-is-available-for-local-businesses"],"seoTitle":"What Does an Average Business Lead Include? | UAEGTM","metaDescription":"The layers of a UAEGTM business lead: identity, category and location, website, contact channels on file and professional details, and why records differ."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-data-availability-and-limitations', 'understanding-data-availability-and-limitations', 'hc_uaegtm-databases', 'Understanding Data Availability and Limitations', 'What UAEGTM''s data can and can''t tell you: completeness, exact and estimated counts, record dates, source claims and records that become unavailable.', 'UAEGTM aims to be honest about what it knows. This article explains the limits you''ll meet, so you can read results correctly and plan around them.

## Completeness varies

Records hold what our sources held. A company may have no revenue figure; a local business may have a phone on file but no website; a person may have LinkedIn but no email. UAEGTM never fills a gap with a guess, so a missing field means "not in our record", not "doesn''t exist".

## Range filters skip missing figures

Employees, Annual revenue, Founded, Headcount and Rating & reviews only match records that hold the figure. A size filter therefore under-counts the real market: companies of that size without an employee count on file are left out.

## Reading counts

| Label | Meaning |
|---|---|
| A plain number | Exact for your current filters |
| About | An estimate calculated from a sample, rounded |
| At least | A lower bound: there may be more |

Precomputed counts are shown only when they exactly match your filters. When a search is too broad to count exactly, UAEGTM labels the number rather than presenting an estimate as fact.

> [!TIP] To get an exact count, add filters. Narrower searches are counted exactly.

## Sorting broad searches

Some sorts only work when a search has a limited number of results. If you see "Sorting by … works when a search has … results or fewer", add filters or sort by name.

## Dates mean "seen", not "happened"

"First seen", "last seen" and similar dates record when our files showed a fact. They aren''t the date someone was hired, left or opened a business.

## Claims stay claims

- A source saying an email is "verified" is shown as the source''s claim, never as UAEGTM''s check.
- Ratings and review counts are what the source stated when collected.
- Business status is the status the source reported.

## Records can become unavailable

A record can be removed, restricted or suppressed for privacy, for example after a removal request. It then disappears from search, reveals and exports for every workspace, and lists show it as "No longer available". You''re never charged for an unavailable record, and occasionally a results page shows fewer rows because a removed record was withheld.

## Coverage

UAEGTM doesn''t claim to hold every business in the UAE, and it doesn''t publish coverage percentages it can''t measure. Use searches to see what''s there for your market today.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records are refreshed, and [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage) for where they come from.
', 'UAEGTM team', 'published', 0, 0, 18, '["data quality","limitations","counts","coverage","completeness","accuracy"]', '["what-does-an-average-business-lead-include","business-data-accuracy-and-updates","understanding-data-sources-and-coverage"]', 'Understanding UAEGTM Data Availability and Limitations | UAEGTM', 'What to expect from UAEGTM data: varying completeness, exact versus estimated counts, observation dates, source claims and records that become unavailable.', 'understanding data availability and limitations what uaegtm''s data can and can''t tell you completeness exact and estimated counts record dates source claims and records that become unavailable data quality limitations counts coverage completeness accuracy uaegtm databases uaegtm aims to be honest about what it knows this article explains the limits you''ll meet so you can read results correctly and plan around them completeness varies records hold what our sources held a company may have no revenue figure a local business may have a phone on file but no website a person may have linkedin but no email uaegtm never fills a gap with a guess so a missing field means not in our record not doesn''t exist range filters skip missing figures employees annual revenue founded headcount and rating reviews only match records that hold the figure a size filter therefore under-counts the real market companies of that size without an employee count on file are left out reading counts label meaning a plain number exact for your current filters about an estimate calculated from a sample rounded at least a lower bound there may be more precomputed counts are shown only when they exactly match your filters when a search is too broad to count exactly uaegtm labels the number rather than presenting an estimate as fact to get an exact count add filters narrower searches are counted exactly sorting broad searches some sorts only work when a search has a limited number of results if you see sorting by works when a search has results or fewer add filters or sort by name dates mean seen not happened first seen last seen and similar dates record when our files showed a fact they aren''t the date someone was hired left or opened a business claims stay claims a source saying an email is verified is shown as the source''s claim never as uaegtm''s check ratings and review counts are what the source stated when collected business status is the status the source reported records can become unavailable a record can be removed restricted or suppressed for privacy for example after a removal request it then disappears from search reveals and exports for every workspace and lists show it as no longer available you''re never charged for an unavailable record and occasionally a results page shows fewer rows because a removed record was withheld coverage uaegtm doesn''t claim to hold every business in the uae and it doesn''t publish coverage percentages it can''t measure use searches to see what''s there for your market today next step read business data accuracy and updates for how records are refreshed and understanding data sources and coverage for where they come from', 413, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-data-availability-and-limitations', 'ha_understanding-data-availability-and-limitations', 'Understanding Data Availability and Limitations', 'What UAEGTM''s data can and can''t tell you: completeness, exact and estimated counts, record dates, source claims and records that become unavailable.', 'UAEGTM aims to be honest about what it knows. This article explains the limits you''ll meet, so you can read results correctly and plan around them.

## Completeness varies

Records hold what our sources held. A company may have no revenue figure; a local business may have a phone on file but no website; a person may have LinkedIn but no email. UAEGTM never fills a gap with a guess, so a missing field means "not in our record", not "doesn''t exist".

## Range filters skip missing figures

Employees, Annual revenue, Founded, Headcount and Rating & reviews only match records that hold the figure. A size filter therefore under-counts the real market: companies of that size without an employee count on file are left out.

## Reading counts

| Label | Meaning |
|---|---|
| A plain number | Exact for your current filters |
| About | An estimate calculated from a sample, rounded |
| At least | A lower bound: there may be more |

Precomputed counts are shown only when they exactly match your filters. When a search is too broad to count exactly, UAEGTM labels the number rather than presenting an estimate as fact.

> [!TIP] To get an exact count, add filters. Narrower searches are counted exactly.

## Sorting broad searches

Some sorts only work when a search has a limited number of results. If you see "Sorting by … works when a search has … results or fewer", add filters or sort by name.

## Dates mean "seen", not "happened"

"First seen", "last seen" and similar dates record when our files showed a fact. They aren''t the date someone was hired, left or opened a business.

## Claims stay claims

- A source saying an email is "verified" is shown as the source''s claim, never as UAEGTM''s check.
- Ratings and review counts are what the source stated when collected.
- Business status is the status the source reported.

## Records can become unavailable

A record can be removed, restricted or suppressed for privacy, for example after a removal request. It then disappears from search, reveals and exports for every workspace, and lists show it as "No longer available". You''re never charged for an unavailable record, and occasionally a results page shows fewer rows because a removed record was withheld.

## Coverage

UAEGTM doesn''t claim to hold every business in the UAE, and it doesn''t publish coverage percentages it can''t measure. Use searches to see what''s there for your market today.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records are refreshed, and [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage) for where they come from.
', '{"slug":"understanding-data-availability-and-limitations","categoryId":"hc_uaegtm-databases","tags":["data quality","limitations","counts","coverage","completeness","accuracy"],"related":["what-does-an-average-business-lead-include","business-data-accuracy-and-updates","understanding-data-sources-and-coverage"],"seoTitle":"Understanding UAEGTM Data Availability and Limitations | UAEGTM","metaDescription":"What to expect from UAEGTM data: varying completeness, exact versus estimated counts, observation dates, source claims and records that become unavailable."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-uaegtm-search-works', 'how-uaegtm-search-works', 'hc_search-and-opportunity-finder', 'How UAEGTM Search Works', 'How filters combine, include and exclude, keyword search inside filters, counts, sorting, rows per page and saved searches.', 'Every UAEGTM search, whether People, Companies or Local businesses, works the same way: you narrow a database with filters, and the results and counts update as you go. Searching is always free.

## How filters combine

The rule is short:

- **Inside one filter, values match any.** HQ emirate set to Dubai and Sharjah finds companies in either.
- **Across filters, everything must match.** HQ emirate Dubai plus Industry Logistics finds logistics companies in Dubai.

## Include and exclude

Click a value to include it; it turns green. Use **Exclude** on a value to leave it out instead. Excluding is useful for leaving out an emirate another team covers, or a seniority level you don''t sell to.

## Finding a value in a long list

Long filters, such as Industry or Category, have a small search box at the top. Type part of a name to find the value, then choose it.

## Keywords

**Keywords** searches words in names and descriptions. It''s the right tool for something that isn''t a filter value, such as "organic" or "24 hour". Some filters in People search work differently: **Industry**, **Location** and **Technologies** match UAEGTM''s own values exactly, so an unknown word returns no results rather than a partial match.

## Ranges

Employees, Annual revenue, Founded, Headcount and Rating & reviews take a minimum, a maximum or both. They only match records that hold the figure.

## Counts

The count above the results, and the counts beside filter values, are for your current combination of filters.

| Label | Meaning |
|---|---|
| A number | Exact |
| About | Estimated from a sample and rounded |
| At least | A lower bound |

> [!TIP] Add a filter to turn an "about" count into an exact one. Broad searches are estimated so they stay fast.

## Sorting

Use the toolbar to sort. Some sorts only work when a search has a limited number of results; if you see a message about it, add filters or sort by name.

## Columns and rows per page

The toolbar also lets you choose which columns to show and how many rows per page. Your default rows per page lives in **Settings → Preferences**.

## Selecting results

Tick records to select them. The selection actions appear beside the result count: add to a list, or export the selection or every matching record. Exports show their cost before you confirm.

## Saved searches

Choose **Save search** in the toolbar to keep a set of filters. Reopening it runs the search again against the latest data, so the results can change. Saved searches can be shared with your workspace or kept private, and they appear in recent activity on Home.

## Let Habibi set the filters

On Home, describe what you want in plain English. Habibi applies the filters it can, shows them, and lists anything it couldn''t apply as "Not applied". You can adjust any filter afterwards.

## Next step

See how searches behave with missing data in [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations), or fix a search that returns nothing with [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems).
', 'UAEGTM team', 'published', 1, 0, 19, '["search","filters","include","exclude","counts","sorting","saved searches"]', '["how-to-start-your-first-business-search","using-business-information-filters","troubleshooting-search-problems"]', 'How UAEGTM Search Works: Filters, Counts and Sorting | UAEGTM', 'How UAEGTM search works: how filters combine, include and exclude, keyword search, exact and estimated counts, sorting limits and saved searches.', 'how uaegtm search works how filters combine include and exclude keyword search inside filters counts sorting rows per page and saved searches search filters include exclude counts sorting saved searches search opportunity finder every uaegtm search whether people companies or local businesses works the same way you narrow a database with filters and the results and counts update as you go searching is always free how filters combine the rule is short inside one filter values match any hq emirate set to dubai and sharjah finds companies in either across filters everything must match hq emirate dubai plus industry logistics finds logistics companies in dubai include and exclude click a value to include it it turns green use exclude on a value to leave it out instead excluding is useful for leaving out an emirate another team covers or a seniority level you don''t sell to finding a value in a long list long filters such as industry or category have a small search box at the top type part of a name to find the value then choose it keywords keywords searches words in names and descriptions it''s the right tool for something that isn''t a filter value such as organic or 24 hour some filters in people search work differently industry location and technologies match uaegtm''s own values exactly so an unknown word returns no results rather than a partial match ranges employees annual revenue founded headcount and rating reviews take a minimum a maximum or both they only match records that hold the figure counts the count above the results and the counts beside filter values are for your current combination of filters label meaning a number exact about estimated from a sample and rounded at least a lower bound add a filter to turn an about count into an exact one broad searches are estimated so they stay fast sorting use the toolbar to sort some sorts only work when a search has a limited number of results if you see a message about it add filters or sort by name columns and rows per page the toolbar also lets you choose which columns to show and how many rows per page your default rows per page lives in settings preferences selecting results tick records to select them the selection actions appear beside the result count add to a list or export the selection or every matching record exports show their cost before you confirm saved searches choose save search in the toolbar to keep a set of filters reopening it runs the search again against the latest data so the results can change saved searches can be shared with your workspace or kept private and they appear in recent activity on home let habibi set the filters on home describe what you want in plain english habibi applies the filters it can shows them and lists anything it couldn''t apply as not applied you can adjust any filter afterwards next step see how searches behave with missing data in understanding data availability and limitations or fix a search that returns nothing with troubleshooting search problems', 487, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-uaegtm-search-works', 'ha_how-uaegtm-search-works', 'How UAEGTM Search Works', 'How filters combine, include and exclude, keyword search inside filters, counts, sorting, rows per page and saved searches.', 'Every UAEGTM search, whether People, Companies or Local businesses, works the same way: you narrow a database with filters, and the results and counts update as you go. Searching is always free.

## How filters combine

The rule is short:

- **Inside one filter, values match any.** HQ emirate set to Dubai and Sharjah finds companies in either.
- **Across filters, everything must match.** HQ emirate Dubai plus Industry Logistics finds logistics companies in Dubai.

## Include and exclude

Click a value to include it; it turns green. Use **Exclude** on a value to leave it out instead. Excluding is useful for leaving out an emirate another team covers, or a seniority level you don''t sell to.

## Finding a value in a long list

Long filters, such as Industry or Category, have a small search box at the top. Type part of a name to find the value, then choose it.

## Keywords

**Keywords** searches words in names and descriptions. It''s the right tool for something that isn''t a filter value, such as "organic" or "24 hour". Some filters in People search work differently: **Industry**, **Location** and **Technologies** match UAEGTM''s own values exactly, so an unknown word returns no results rather than a partial match.

## Ranges

Employees, Annual revenue, Founded, Headcount and Rating & reviews take a minimum, a maximum or both. They only match records that hold the figure.

## Counts

The count above the results, and the counts beside filter values, are for your current combination of filters.

| Label | Meaning |
|---|---|
| A number | Exact |
| About | Estimated from a sample and rounded |
| At least | A lower bound |

> [!TIP] Add a filter to turn an "about" count into an exact one. Broad searches are estimated so they stay fast.

## Sorting

Use the toolbar to sort. Some sorts only work when a search has a limited number of results; if you see a message about it, add filters or sort by name.

## Columns and rows per page

The toolbar also lets you choose which columns to show and how many rows per page. Your default rows per page lives in **Settings → Preferences**.

## Selecting results

Tick records to select them. The selection actions appear beside the result count: add to a list, or export the selection or every matching record. Exports show their cost before you confirm.

## Saved searches

Choose **Save search** in the toolbar to keep a set of filters. Reopening it runs the search again against the latest data, so the results can change. Saved searches can be shared with your workspace or kept private, and they appear in recent activity on Home.

## Let Habibi set the filters

On Home, describe what you want in plain English. Habibi applies the filters it can, shows them, and lists anything it couldn''t apply as "Not applied". You can adjust any filter afterwards.

## Next step

See how searches behave with missing data in [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations), or fix a search that returns nothing with [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems).
', '{"slug":"how-uaegtm-search-works","categoryId":"hc_search-and-opportunity-finder","tags":["search","filters","include","exclude","counts","sorting","saved searches"],"related":["how-to-start-your-first-business-search","using-business-information-filters","troubleshooting-search-problems"],"seoTitle":"How UAEGTM Search Works: Filters, Counts and Sorting | UAEGTM","metaDescription":"How UAEGTM search works: how filters combine, include and exclude, keyword search, exact and estimated counts, sorting limits and saved searches."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_searching-businesses-by-category', 'searching-businesses-by-category', 'hc_search-and-opportunity-finder', 'Searching Businesses by Category', 'Find local businesses by category and companies by industry, combine categories with emirates and keywords, and handle niches without a category.', 'Category is usually the first filter you reach for: it answers "what kind of business is this?". In UAEGTM, local businesses use **Category** and companies and people use **Industry**. See [Understanding Business Categories](/help/articles/understanding-business-categories) for how the two relate.

## Local businesses by category

:::steps
1. Open Local businesses: it''s under Search & discover in the sidebar.
2. Find the category: in **Category**, type part of the name, such as "salon", and choose the category.
3. Add more if you like: choosing several categories matches any of them, for example beauty salons and nail salons.
4. Place it: add an **Emirate**, and an **Area** if you serve only part of it.
5. Check the reach: under **Has**, choose the channels you plan to use, such as phone or WhatsApp.
:::

Each category value shows a count for your current filters, so you can compare categories before committing to one.

## Companies by industry

In Companies, the **Industry** filter works the same way. Combine it with **Company size**, **HQ emirate** or **Employees** to describe your target accounts, for example construction companies headquartered in Abu Dhabi with 201-500 employees.

## People by industry

In People, **Industry** describes the person''s employer. It''s matched exactly against UAEGTM''s industry names, so choose a value from the list rather than typing a free word.

## When there''s no category for your niche

Not every niche is a category. When you can''t find one:

| Try | Example |
|---|---|
| A broader category plus Keywords | Category "cafés" with keyword "specialty" |
| Keywords alone | "halal certified" |
| Habibi research | Describe what you sell; unknown categories become labelled keyword searches |

> [!NOTE] Keywords search names and descriptions. A business that doesn''t mention the word won''t match, so a keyword search is a narrower net than a category.

## Excluding categories

Use **Exclude** to leave out categories close to your target that you don''t want, such as excluding fast food when targeting restaurants for fine-dining suppliers.

## A business in several categories

Some businesses sit in more than one category. Choosing two overlapping categories doesn''t count a business twice in the results, but the counts beside each category value can add up to more than the total.

## Turn it into an opportunity search

Pick a category in **Opportunity Finder** and add **Doesn''t have** to find businesses in that category missing a channel, such as clinics without a website. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Next step

Narrow by place with [Searching Businesses by Location](/help/articles/searching-businesses-by-location).
', 'UAEGTM team', 'published', 0, 0, 20, '["category","industry","local businesses","companies","keywords"]', '["understanding-business-categories","searching-businesses-by-location","finding-business-categories-for-your-product"]', 'Searching UAE Businesses by Category and Industry | UAEGTM', 'How to search UAEGTM by category or industry: pick categories for local businesses, industries for companies and people, and fall back on keywords for niches.', 'searching businesses by category find local businesses by category and companies by industry combine categories with emirates and keywords and handle niches without a category category industry local businesses companies keywords search opportunity finder category is usually the first filter you reach for it answers what kind of business is this in uaegtm local businesses use category and companies and people use industry see understanding business categories for how the two relate local businesses by category open local businesses it''s under search discover in the sidebar find the category in category type part of the name such as salon and choose the category add more if you like choosing several categories matches any of them for example beauty salons and nail salons place it add an emirate and an area if you serve only part of it check the reach under has choose the channels you plan to use such as phone or whatsapp each category value shows a count for your current filters so you can compare categories before committing to one companies by industry in companies the industry filter works the same way combine it with company size hq emirate or employees to describe your target accounts for example construction companies headquartered in abu dhabi with 201-500 employees people by industry in people industry describes the person''s employer it''s matched exactly against uaegtm''s industry names so choose a value from the list rather than typing a free word when there''s no category for your niche not every niche is a category when you can''t find one try example a broader category plus keywords category cafes with keyword specialty keywords alone halal certified habibi research describe what you sell unknown categories become labelled keyword searches keywords search names and descriptions a business that doesn''t mention the word won''t match so a keyword search is a narrower net than a category excluding categories use exclude to leave out categories close to your target that you don''t want such as excluding fast food when targeting restaurants for fine-dining suppliers a business in several categories some businesses sit in more than one category choosing two overlapping categories doesn''t count a business twice in the results but the counts beside each category value can add up to more than the total turn it into an opportunity search pick a category in opportunity finder and add doesn''t have to find businesses in that category missing a channel such as clinics without a website see what is opportunity finder next step narrow by place with searching businesses by location', 390, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_searching-businesses-by-category', 'ha_searching-businesses-by-category', 'Searching Businesses by Category', 'Find local businesses by category and companies by industry, combine categories with emirates and keywords, and handle niches without a category.', 'Category is usually the first filter you reach for: it answers "what kind of business is this?". In UAEGTM, local businesses use **Category** and companies and people use **Industry**. See [Understanding Business Categories](/help/articles/understanding-business-categories) for how the two relate.

## Local businesses by category

:::steps
1. Open Local businesses: it''s under Search & discover in the sidebar.
2. Find the category: in **Category**, type part of the name, such as "salon", and choose the category.
3. Add more if you like: choosing several categories matches any of them, for example beauty salons and nail salons.
4. Place it: add an **Emirate**, and an **Area** if you serve only part of it.
5. Check the reach: under **Has**, choose the channels you plan to use, such as phone or WhatsApp.
:::

Each category value shows a count for your current filters, so you can compare categories before committing to one.

## Companies by industry

In Companies, the **Industry** filter works the same way. Combine it with **Company size**, **HQ emirate** or **Employees** to describe your target accounts, for example construction companies headquartered in Abu Dhabi with 201-500 employees.

## People by industry

In People, **Industry** describes the person''s employer. It''s matched exactly against UAEGTM''s industry names, so choose a value from the list rather than typing a free word.

## When there''s no category for your niche

Not every niche is a category. When you can''t find one:

| Try | Example |
|---|---|
| A broader category plus Keywords | Category "cafés" with keyword "specialty" |
| Keywords alone | "halal certified" |
| Habibi research | Describe what you sell; unknown categories become labelled keyword searches |

> [!NOTE] Keywords search names and descriptions. A business that doesn''t mention the word won''t match, so a keyword search is a narrower net than a category.

## Excluding categories

Use **Exclude** to leave out categories close to your target that you don''t want, such as excluding fast food when targeting restaurants for fine-dining suppliers.

## A business in several categories

Some businesses sit in more than one category. Choosing two overlapping categories doesn''t count a business twice in the results, but the counts beside each category value can add up to more than the total.

## Turn it into an opportunity search

Pick a category in **Opportunity Finder** and add **Doesn''t have** to find businesses in that category missing a channel, such as clinics without a website. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Next step

Narrow by place with [Searching Businesses by Location](/help/articles/searching-businesses-by-location).
', '{"slug":"searching-businesses-by-category","categoryId":"hc_search-and-opportunity-finder","tags":["category","industry","local businesses","companies","keywords"],"related":["understanding-business-categories","searching-businesses-by-location","finding-business-categories-for-your-product"],"seoTitle":"Searching UAE Businesses by Category and Industry | UAEGTM","metaDescription":"How to search UAEGTM by category or industry: pick categories for local businesses, industries for companies and people, and fall back on keywords for niches."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');
