-- Help Center starter articles 61-80 (founder brief, 2026-12-25). GENERATED from content/help by
-- scripts/help/seed-sql.ts; content.test.ts checks it still matches. Later edits happen in Admin → Help Center.
-- Rollback: DELETE FROM help_revisions/help_articles WHERE id LIKE 'hr_%'/'ha_%' for these slugs.

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_creating-and-managing-business-lists', 'creating-and-managing-business-lists', 'hc_lists-reveals-and-exports', 'Creating and Managing Business Lists', 'Create shared or private lists, rename and delete them, analyse them with Habibi, and track records on the Pipeline.', 'Lists are where a search becomes work. They hold the people, companies or local businesses you''ve chosen, so you and your team can reveal, export and follow up on them.

## Kinds of list

| List | Who sees it | Notes |
|---|---|---|
| Shared with your workspace | Everyone in the workspace | Any member can add or remove records |
| Private | Only you | Nobody else can see that it exists |
| Saved lists | Only you | Records you saved with the bookmark from profiles |

Each list holds one kind of record: people, companies or local businesses. A record can be in a list only once.

## Create a list

:::steps
1. Open Lists in the sidebar, and choose New list.
2. Name it: something your team will recognise, such as "Dubai fintech CFOs".
3. Choose who sees it: shared with your workspace, or private.
4. Add records: from search results, profiles or Habibi.
:::

You can also create a list while saving results: choose **Add to list**, then create a new one.

## Rename or delete

- Private lists: you can rename or delete your own.
- Shared lists: the creator, an admin or the owner can rename or delete them.

Deleting a list removes the list, not the records in UAEGTM. Details your workspace revealed stay revealed.

## Limits

A workspace can have up to 200 lists. If you reach it, delete lists you no longer need.

## Analyse a list

Ask Habibi to analyse a list: it shows how many records are still available, how many have an email or phone on file, and breakdowns by industry, emirate or category. It never reveals values or spends credits.

## Records that become unavailable

Lists hold references to records, not copies. If a record is removed for privacy or no longer published, it shows as **No longer available** and can''t be revealed or exported. You''re never charged for it.

## The Pipeline

Track the records in your lists on the **Pipeline**, under Lists:

| Status | Use it for |
|---|---|
| New | Not contacted yet |
| Contacted | First message or call made |
| Replied | They answered |
| Meeting | A meeting is booked |
| Won or Lost | The outcome |

Add follow-up dates and notes, assign leads to teammates and filter by overdue follow-ups. Habibi can update statuses for records you select, after you confirm.

> [!TIP] Use one list per campaign and the Pipeline for progress. Lists say who; the Pipeline says where each one is.

## Next step

See every way to add records in [Saving Businesses to a List](/help/articles/saving-businesses-to-a-list).
', 'UAEGTM team', 'published', 1, 0, 61, '["lists","shared lists","private lists","pipeline","manage"]', '["saving-businesses-to-a-list","saving-businesses-from-search-results","understanding-workspace-roles"]', 'Creating and Managing Business Lists in UAEGTM | UAEGTM', 'How to create, share, rename and delete UAEGTM lists, analyse them with Habibi, and track each record''s progress on the Pipeline with statuses and follow-ups.', 'creating and managing business lists create shared or private lists rename and delete them analyse them with habibi and track records on the pipeline lists shared lists private lists pipeline manage lists reveals exports lists are where a search becomes work they hold the people companies or local businesses you''ve chosen so you and your team can reveal export and follow up on them kinds of list list who sees it notes shared with your workspace everyone in the workspace any member can add or remove records private only you nobody else can see that it exists saved lists only you records you saved with the bookmark from profiles each list holds one kind of record people companies or local businesses a record can be in a list only once create a list open lists in the sidebar and choose new list name it something your team will recognise such as dubai fintech cfos choose who sees it shared with your workspace or private add records from search results profiles or habibi you can also create a list while saving results choose add to list then create a new one rename or delete private lists you can rename or delete your own shared lists the creator an admin or the owner can rename or delete them deleting a list removes the list not the records in uaegtm details your workspace revealed stay revealed limits a workspace can have up to 200 lists if you reach it delete lists you no longer need analyse a list ask habibi to analyse a list it shows how many records are still available how many have an email or phone on file and breakdowns by industry emirate or category it never reveals values or spends credits records that become unavailable lists hold references to records not copies if a record is removed for privacy or no longer published it shows as no longer available and can''t be revealed or exported you''re never charged for it the pipeline track the records in your lists on the pipeline under lists status use it for new not contacted yet contacted first message or call made replied they answered meeting a meeting is booked won or lost the outcome add follow-up dates and notes assign leads to teammates and filter by overdue follow-ups habibi can update statuses for records you select after you confirm use one list per campaign and the pipeline for progress lists say who the pipeline says where each one is next step see every way to add records in saving businesses to a list', 396, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_creating-and-managing-business-lists', 'ha_creating-and-managing-business-lists', 'Creating and Managing Business Lists', 'Create shared or private lists, rename and delete them, analyse them with Habibi, and track records on the Pipeline.', 'Lists are where a search becomes work. They hold the people, companies or local businesses you''ve chosen, so you and your team can reveal, export and follow up on them.

## Kinds of list

| List | Who sees it | Notes |
|---|---|---|
| Shared with your workspace | Everyone in the workspace | Any member can add or remove records |
| Private | Only you | Nobody else can see that it exists |
| Saved lists | Only you | Records you saved with the bookmark from profiles |

Each list holds one kind of record: people, companies or local businesses. A record can be in a list only once.

## Create a list

:::steps
1. Open Lists in the sidebar, and choose New list.
2. Name it: something your team will recognise, such as "Dubai fintech CFOs".
3. Choose who sees it: shared with your workspace, or private.
4. Add records: from search results, profiles or Habibi.
:::

You can also create a list while saving results: choose **Add to list**, then create a new one.

## Rename or delete

- Private lists: you can rename or delete your own.
- Shared lists: the creator, an admin or the owner can rename or delete them.

Deleting a list removes the list, not the records in UAEGTM. Details your workspace revealed stay revealed.

## Limits

A workspace can have up to 200 lists. If you reach it, delete lists you no longer need.

## Analyse a list

Ask Habibi to analyse a list: it shows how many records are still available, how many have an email or phone on file, and breakdowns by industry, emirate or category. It never reveals values or spends credits.

## Records that become unavailable

Lists hold references to records, not copies. If a record is removed for privacy or no longer published, it shows as **No longer available** and can''t be revealed or exported. You''re never charged for it.

## The Pipeline

Track the records in your lists on the **Pipeline**, under Lists:

| Status | Use it for |
|---|---|
| New | Not contacted yet |
| Contacted | First message or call made |
| Replied | They answered |
| Meeting | A meeting is booked |
| Won or Lost | The outcome |

Add follow-up dates and notes, assign leads to teammates and filter by overdue follow-ups. Habibi can update statuses for records you select, after you confirm.

> [!TIP] Use one list per campaign and the Pipeline for progress. Lists say who; the Pipeline says where each one is.

## Next step

See every way to add records in [Saving Businesses to a List](/help/articles/saving-businesses-to-a-list).
', '{"slug":"creating-and-managing-business-lists","categoryId":"hc_lists-reveals-and-exports","tags":["lists","shared lists","private lists","pipeline","manage"],"related":["saving-businesses-to-a-list","saving-businesses-from-search-results","understanding-workspace-roles"],"seoTitle":"Creating and Managing Business Lists in UAEGTM | UAEGTM","metaDescription":"How to create, share, rename and delete UAEGTM lists, analyse them with Habibi, and track each record''s progress on the Pipeline with statuses and follow-ups."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_saving-businesses-to-a-list', 'saving-businesses-to-a-list', 'hc_lists-reveals-and-exports', 'Saving Businesses to a List', 'Every way to add records to a list: from search results, profiles and Habibi, plus duplicates, list kinds and removing records.', 'Saving to a list is free and takes a click. This article covers every way to do it and the rules that keep lists tidy.

## From search results

:::steps
1. Tick the records in People, Companies, Local businesses or Opportunity Finder.
2. Choose Add to list beside the result count.
3. Pick a list of the same kind, or create a new one.
:::

## From a profile

Open a record and use the bookmark to save it. Bookmarked records collect in your private **Saved lists**, a quick shortlist while you research. Move them into a named list when you''re ready.

## With Habibi

Ask Habibi to "add these to my list Dubai clinics" after selecting records, or to "create a list called …". Habibi always asks you to confirm before it changes a list.

## The rules

| Rule | Why |
|---|---|
| One kind per list | A list of companies can''t hold people, so exports and reveals stay consistent |
| No duplicates | A record already in the list isn''t added again |
| Published records only | Records that aren''t published or are unavailable can''t be added |
| References, not copies | The list always shows the record''s latest details |

## Removing records

Open the list, tick the records and choose to remove them. Removing a record from a list doesn''t affect other lists, and anything your workspace revealed for it stays revealed.

## Who can change a list

- Your private lists and Saved lists: only you.
- Shared lists: any member can add or remove records. Renaming or deleting needs the creator, an admin or the owner.

## Saving doesn''t reveal

Adding a record to a list never reveals its email or phone, and never uses credits. Revealing is a separate step with its cost shown first. This means you can build a large shortlist, then reveal only the contacts you''ll actually use.

> [!TIP] Name lists by audience and campaign, such as "Sharjah pharmacies: WhatsApp offer". Your team can then find and reuse them without asking.

## Next step

When you''re ready to reach out, read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).
', 'UAEGTM team', 'published', 0, 0, 62, '["save to list","add to list","bookmark","saved lists","records"]', '["creating-and-managing-business-lists","saving-businesses-from-search-results","understanding-contact-reveals"]', 'Saving Businesses to a List in UAEGTM | UAEGTM', 'Every way to save records to a UAEGTM list: from search results, profiles and Habibi, with how duplicates, list kinds and record removal work.', 'saving businesses to a list every way to add records to a list from search results profiles and habibi plus duplicates list kinds and removing records save to list add to list bookmark saved lists records lists reveals exports saving to a list is free and takes a click this article covers every way to do it and the rules that keep lists tidy from search results tick the records in people companies local businesses or opportunity finder choose add to list beside the result count pick a list of the same kind or create a new one from a profile open a record and use the bookmark to save it bookmarked records collect in your private saved lists a quick shortlist while you research move them into a named list when you''re ready with habibi ask habibi to add these to my list dubai clinics after selecting records or to create a list called habibi always asks you to confirm before it changes a list the rules rule why one kind per list a list of companies can''t hold people so exports and reveals stay consistent no duplicates a record already in the list isn''t added again published records only records that aren''t published or are unavailable can''t be added references not copies the list always shows the record''s latest details removing records open the list tick the records and choose to remove them removing a record from a list doesn''t affect other lists and anything your workspace revealed for it stays revealed who can change a list your private lists and saved lists only you shared lists any member can add or remove records renaming or deleting needs the creator an admin or the owner saving doesn''t reveal adding a record to a list never reveals its email or phone and never uses credits revealing is a separate step with its cost shown first this means you can build a large shortlist then reveal only the contacts you''ll actually use name lists by audience and campaign such as sharjah pharmacies whatsapp offer your team can then find and reuse them without asking next step when you''re ready to reach out read understanding contact reveals', 327, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_saving-businesses-to-a-list', 'ha_saving-businesses-to-a-list', 'Saving Businesses to a List', 'Every way to add records to a list: from search results, profiles and Habibi, plus duplicates, list kinds and removing records.', 'Saving to a list is free and takes a click. This article covers every way to do it and the rules that keep lists tidy.

## From search results

:::steps
1. Tick the records in People, Companies, Local businesses or Opportunity Finder.
2. Choose Add to list beside the result count.
3. Pick a list of the same kind, or create a new one.
:::

## From a profile

Open a record and use the bookmark to save it. Bookmarked records collect in your private **Saved lists**, a quick shortlist while you research. Move them into a named list when you''re ready.

## With Habibi

Ask Habibi to "add these to my list Dubai clinics" after selecting records, or to "create a list called …". Habibi always asks you to confirm before it changes a list.

## The rules

| Rule | Why |
|---|---|
| One kind per list | A list of companies can''t hold people, so exports and reveals stay consistent |
| No duplicates | A record already in the list isn''t added again |
| Published records only | Records that aren''t published or are unavailable can''t be added |
| References, not copies | The list always shows the record''s latest details |

## Removing records

Open the list, tick the records and choose to remove them. Removing a record from a list doesn''t affect other lists, and anything your workspace revealed for it stays revealed.

## Who can change a list

- Your private lists and Saved lists: only you.
- Shared lists: any member can add or remove records. Renaming or deleting needs the creator, an admin or the owner.

## Saving doesn''t reveal

Adding a record to a list never reveals its email or phone, and never uses credits. Revealing is a separate step with its cost shown first. This means you can build a large shortlist, then reveal only the contacts you''ll actually use.

> [!TIP] Name lists by audience and campaign, such as "Sharjah pharmacies: WhatsApp offer". Your team can then find and reuse them without asking.

## Next step

When you''re ready to reach out, read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).
', '{"slug":"saving-businesses-to-a-list","categoryId":"hc_lists-reveals-and-exports","tags":["save to list","add to list","bookmark","saved lists","records"],"related":["creating-and-managing-business-lists","saving-businesses-from-search-results","understanding-contact-reveals"],"seoTitle":"Saving Businesses to a List in UAEGTM | UAEGTM","metaDescription":"Every way to save records to a UAEGTM list: from search results, profiles and Habibi, with how duplicates, list kinds and record removal work."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-contact-reveals', 'understanding-contact-reveals', 'hc_lists-reveals-and-exports', 'Understanding Contact Reveals', 'How revealing an email or phone works: the quote, the charge, the email check, who sees revealed details and when you''re never charged.', 'Emails and phone numbers are hidden until your workspace reveals them. A reveal unlocks one detail for everyone in your workspace, for a credit cost you see before you confirm.

## Reveal one detail

:::steps
1. Find the record in a search, a profile or a list.
2. Choose Reveal next to the email or phone.
3. Check the cost and your balance, then confirm.
4. The detail appears, and stays visible to your whole workspace.
:::

The current prices: an email costs {{reveal:email|the price shown before you confirm}}, a phone number {{reveal:phone|the price shown before you confirm}}.

## Reveal several at once

From a list or a selection, reveal a field for many records together. You see one quote for the whole batch, which leaves out details already unlocked. If anything changes before you confirm, such as a price or a record becoming unavailable, you''re shown a new quote instead of being charged a different amount.

## When you''re never charged

- The detail is already unlocked in your workspace.
- The record is unavailable, or the detail was removed for privacy.
- The email check is on and the address doesn''t pass.
- The reveal fails before the detail is shown.

## Email checks

When UAEGTM''s email verification is on, each email is checked at the moment you reveal it, before credits are used. **Verified** addresses are revealed and charged; **Invalid**, **Disposable**, **Catch-all** or **Unknown** addresses aren''t revealed or charged. If the check can''t run, nothing happens and you can try again shortly. The Verified label appears only after a reveal, and a source''s own "verified" claim is never shown as Verified.

## Who can reveal

Anyone in the workspace, unless the owner has limited reveals to owners and admins in Security policies. Spending limits also apply: if the workspace or your allowance has reached its monthly limit, reveals pause until the limit is raised or the month ends.

## Every reveal is logged

Each reveal is recorded with who did it, when and which record and field, never the value itself. Owners and admins see the credits in Team usage.

> [!WARNING] Revealed details are personal data about real people. Use them for legitimate business contact, keep them inside your team, and remove anyone who asks not to be contacted.

## Next step

See how exports use the same rules in [How CSV Exports Work](/help/articles/how-csv-exports-work).
', 'UAEGTM team', 'published', 1, 0, 63, '["reveal","contact details","email","phone","credits","verification"]', '["how-much-does-an-email-reveal-cost","how-much-does-a-phone-reveal-cost","understanding-export-credit-costs"]', 'Understanding Contact Reveals in UAEGTM | UAEGTM', 'How UAEGTM contact reveals work: the cost shown first, email checks before charging, details unlocked for the whole workspace and when nothing is charged.', 'understanding contact reveals how revealing an email or phone works the quote the charge the email check who sees revealed details and when you''re never charged reveal contact details email phone credits verification lists reveals exports emails and phone numbers are hidden until your workspace reveals them a reveal unlocks one detail for everyone in your workspace for a credit cost you see before you confirm reveal one detail find the record in a search a profile or a list choose reveal next to the email or phone check the cost and your balance then confirm the detail appears and stays visible to your whole workspace the current prices an email costs 1 credit a phone number 2 credits reveal several at once from a list or a selection reveal a field for many records together you see one quote for the whole batch which leaves out details already unlocked if anything changes before you confirm such as a price or a record becoming unavailable you''re shown a new quote instead of being charged a different amount when you''re never charged the detail is already unlocked in your workspace the record is unavailable or the detail was removed for privacy the email check is on and the address doesn''t pass the reveal fails before the detail is shown email checks when uaegtm''s email verification is on each email is checked at the moment you reveal it before credits are used verified addresses are revealed and charged invalid disposable catch-all or unknown addresses aren''t revealed or charged if the check can''t run nothing happens and you can try again shortly the verified label appears only after a reveal and a source''s own verified claim is never shown as verified who can reveal anyone in the workspace unless the owner has limited reveals to owners and admins in security policies spending limits also apply if the workspace or your allowance has reached its monthly limit reveals pause until the limit is raised or the month ends every reveal is logged each reveal is recorded with who did it when and which record and field never the value itself owners and admins see the credits in team usage revealed details are personal data about real people use them for legitimate business contact keep them inside your team and remove anyone who asks not to be contacted next step see how exports use the same rules in how csv exports work', 371, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-contact-reveals', 'ha_understanding-contact-reveals', 'Understanding Contact Reveals', 'How revealing an email or phone works: the quote, the charge, the email check, who sees revealed details and when you''re never charged.', 'Emails and phone numbers are hidden until your workspace reveals them. A reveal unlocks one detail for everyone in your workspace, for a credit cost you see before you confirm.

## Reveal one detail

:::steps
1. Find the record in a search, a profile or a list.
2. Choose Reveal next to the email or phone.
3. Check the cost and your balance, then confirm.
4. The detail appears, and stays visible to your whole workspace.
:::

The current prices: an email costs {{reveal:email|the price shown before you confirm}}, a phone number {{reveal:phone|the price shown before you confirm}}.

## Reveal several at once

From a list or a selection, reveal a field for many records together. You see one quote for the whole batch, which leaves out details already unlocked. If anything changes before you confirm, such as a price or a record becoming unavailable, you''re shown a new quote instead of being charged a different amount.

## When you''re never charged

- The detail is already unlocked in your workspace.
- The record is unavailable, or the detail was removed for privacy.
- The email check is on and the address doesn''t pass.
- The reveal fails before the detail is shown.

## Email checks

When UAEGTM''s email verification is on, each email is checked at the moment you reveal it, before credits are used. **Verified** addresses are revealed and charged; **Invalid**, **Disposable**, **Catch-all** or **Unknown** addresses aren''t revealed or charged. If the check can''t run, nothing happens and you can try again shortly. The Verified label appears only after a reveal, and a source''s own "verified" claim is never shown as Verified.

## Who can reveal

Anyone in the workspace, unless the owner has limited reveals to owners and admins in Security policies. Spending limits also apply: if the workspace or your allowance has reached its monthly limit, reveals pause until the limit is raised or the month ends.

## Every reveal is logged

Each reveal is recorded with who did it, when and which record and field, never the value itself. Owners and admins see the credits in Team usage.

> [!WARNING] Revealed details are personal data about real people. Use them for legitimate business contact, keep them inside your team, and remove anyone who asks not to be contacted.

## Next step

See how exports use the same rules in [How CSV Exports Work](/help/articles/how-csv-exports-work).
', '{"slug":"understanding-contact-reveals","categoryId":"hc_lists-reveals-and-exports","tags":["reveal","contact details","email","phone","credits","verification"],"related":["how-much-does-an-email-reveal-cost","how-much-does-a-phone-reveal-cost","understanding-export-credit-costs"],"seoTitle":"Understanding Contact Reveals in UAEGTM | UAEGTM","metaDescription":"How UAEGTM contact reveals work: the cost shown first, email checks before charging, details unlocked for the whole workspace and when nothing is charged."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-csv-exports-work', 'how-csv-exports-work', 'hc_lists-reveals-and-exports', 'How CSV Exports Work', 'Export people, companies or local businesses from a list or search: choosing fields, the quote, streamed downloads and the free 7-day re-download.', 'An export downloads the records and fields you choose as a CSV file, ready for a spreadsheet or CRM. You can export people, companies or local businesses, from a list or from search results.

## Export from a list or a search

:::steps
1. Choose what to export: open a list, or tick records in a search. Beside the count you can also choose all matching records.
2. Choose Export: then CSV as the destination.
3. Pick the fields: names, titles, company details, location, and contact fields such as email and phone.
4. Review the quote: contact fields not yet unlocked in your workspace use credits. The cost is shown before anything is charged.
5. Confirm and download: the file is built as it downloads.
:::

## Files are never stored

UAEGTM builds the file while you download it and doesn''t keep it on its servers. What it keeps is the export''s record: which records and fields, when and by whom, and its status.

## Re-download free for 7 days

The same export can be downloaded again, free, for 7 days, by the person who created it, in the same workspace. It uses the same records and fields. Before every download, UAEGTM checks again for records removed for privacy and leaves them out.

## What''s in the file

- One row per record, with the fields you chose.
- Contact values for fields that are unlocked, including those this export unlocked.
- Values that could run as spreadsheet formulas are neutralised, so a cell can''t run code when the file is opened.

## Who can export

Anyone in the workspace, unless the owner has limited exports to owners and admins. Limits on how many records and exports per day apply, and UAEGTM shows a clear message if you reach one.

## If a download stops

If your connection drops mid-download, that download is marked **Interrupted**. Download it again from the **Exports** page within 7 days at no extra cost.

## Importing into a CRM

The CSV works with HubSpot, Salesforce, Zoho, Pipedrive and most other CRMs'' import tools. Map the columns once and save the mapping in your CRM for next time.

> [!NOTE] Prefer a spreadsheet in your Drive? The same export can go to Google Sheets once it opens at launch. See [Exporting Business Data to Google Sheets](/help/articles/exporting-business-data-to-google-sheets).

## Next step

See exactly what an export costs in [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).
', 'UAEGTM team', 'published', 0, 0, 64, '["csv export","export","download","fields","crm"]', '["understanding-export-credit-costs","managing-and-downloading-previous-exports","exporting-business-data-to-google-sheets"]', 'How CSV Exports Work in UAEGTM | UAEGTM', 'How UAEGTM CSV exports work: export from a list or search, choose fields, review the quote, download as it streams and re-download free for 7 days.', 'how csv exports work export people companies or local businesses from a list or search choosing fields the quote streamed downloads and the free 7-day re-download csv export export download fields crm lists reveals exports an export downloads the records and fields you choose as a csv file ready for a spreadsheet or crm you can export people companies or local businesses from a list or from search results export from a list or a search choose what to export open a list or tick records in a search beside the count you can also choose all matching records choose export then csv as the destination pick the fields names titles company details location and contact fields such as email and phone review the quote contact fields not yet unlocked in your workspace use credits the cost is shown before anything is charged confirm and download the file is built as it downloads files are never stored uaegtm builds the file while you download it and doesn''t keep it on its servers what it keeps is the export''s record which records and fields when and by whom and its status re-download free for 7 days the same export can be downloaded again free for 7 days by the person who created it in the same workspace it uses the same records and fields before every download uaegtm checks again for records removed for privacy and leaves them out what''s in the file one row per record with the fields you chose contact values for fields that are unlocked including those this export unlocked values that could run as spreadsheet formulas are neutralised so a cell can''t run code when the file is opened who can export anyone in the workspace unless the owner has limited exports to owners and admins limits on how many records and exports per day apply and uaegtm shows a clear message if you reach one if a download stops if your connection drops mid-download that download is marked interrupted download it again from the exports page within 7 days at no extra cost importing into a crm the csv works with hubspot salesforce zoho pipedrive and most other crms'' import tools map the columns once and save the mapping in your crm for next time prefer a spreadsheet in your drive the same export can go to google sheets once it opens at launch see exporting business data to google sheets next step see exactly what an export costs in understanding export credit costs', 384, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-csv-exports-work', 'ha_how-csv-exports-work', 'How CSV Exports Work', 'Export people, companies or local businesses from a list or search: choosing fields, the quote, streamed downloads and the free 7-day re-download.', 'An export downloads the records and fields you choose as a CSV file, ready for a spreadsheet or CRM. You can export people, companies or local businesses, from a list or from search results.

## Export from a list or a search

:::steps
1. Choose what to export: open a list, or tick records in a search. Beside the count you can also choose all matching records.
2. Choose Export: then CSV as the destination.
3. Pick the fields: names, titles, company details, location, and contact fields such as email and phone.
4. Review the quote: contact fields not yet unlocked in your workspace use credits. The cost is shown before anything is charged.
5. Confirm and download: the file is built as it downloads.
:::

## Files are never stored

UAEGTM builds the file while you download it and doesn''t keep it on its servers. What it keeps is the export''s record: which records and fields, when and by whom, and its status.

## Re-download free for 7 days

The same export can be downloaded again, free, for 7 days, by the person who created it, in the same workspace. It uses the same records and fields. Before every download, UAEGTM checks again for records removed for privacy and leaves them out.

## What''s in the file

- One row per record, with the fields you chose.
- Contact values for fields that are unlocked, including those this export unlocked.
- Values that could run as spreadsheet formulas are neutralised, so a cell can''t run code when the file is opened.

## Who can export

Anyone in the workspace, unless the owner has limited exports to owners and admins. Limits on how many records and exports per day apply, and UAEGTM shows a clear message if you reach one.

## If a download stops

If your connection drops mid-download, that download is marked **Interrupted**. Download it again from the **Exports** page within 7 days at no extra cost.

## Importing into a CRM

The CSV works with HubSpot, Salesforce, Zoho, Pipedrive and most other CRMs'' import tools. Map the columns once and save the mapping in your CRM for next time.

> [!NOTE] Prefer a spreadsheet in your Drive? The same export can go to Google Sheets once it opens at launch. See [Exporting Business Data to Google Sheets](/help/articles/exporting-business-data-to-google-sheets).

## Next step

See exactly what an export costs in [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).
', '{"slug":"how-csv-exports-work","categoryId":"hc_lists-reveals-and-exports","tags":["csv export","export","download","fields","crm"],"related":["understanding-export-credit-costs","managing-and-downloading-previous-exports","exporting-business-data-to-google-sheets"],"seoTitle":"How CSV Exports Work in UAEGTM | UAEGTM","metaDescription":"How UAEGTM CSV exports work: export from a list or search, choose fields, review the quote, download as it streams and re-download free for 7 days."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-export-credit-costs', 'understanding-export-credit-costs', 'hc_lists-reveals-and-exports', 'Understanding Export Credit Costs', 'How an export''s credit cost is worked out, why already-unlocked fields are free, how the quote protects you, and how to keep exports cheap.', 'An export costs credits only for contact details your workspace hasn''t unlocked yet. Everything else in the file is free.

## How the cost is worked out

For each record and each contact field you choose:

| Field state | Cost |
|---|---|
| Already unlocked in your workspace | Free |
| Not unlocked, on file | The same as revealing it: email {{reveal:email|as shown in the quote}}, phone {{reveal:phone|as shown in the quote}} |
| Not on file for that record | Free: nothing to export |
| Record unavailable or removed for privacy | Free: the record is left out |
| Non-contact fields, such as name, title or industry | Free |

The quote adds these up and shows the total and your balance before you confirm.

## Confirming unlocks the fields

When you confirm, the export charges for those fields and unlocks them permanently for your workspace. They then appear in profiles and lists for your whole team, and a later reveal or export of the same details is free.

## The quote protects you

If something changes between the quote and your confirmation, such as a price, a record becoming unavailable or another member unlocking some of the same fields, the old quote is refused and you see the new one. You''re never charged a different amount from the one you confirmed.

## Re-downloads are free

The same export downloads again free for 7 days, by the person who created it. A new export of the same records is also free for fields already unlocked.

## Keeping exports cheap

- **Choose only the contact fields you need.** Exporting phones you won''t call costs credits.
- **Filter first.** Use Has: Business email on file, so you don''t pay to export records you can''t use.
- **Export from a list**, not a whole search, so only your shortlist is charged.
- **Reveal and export together.** Fields revealed earlier are free in the export.

## Limits that apply

Spending limits count export charges. If the workspace or your allowance would go over its monthly limit, the export is refused before anything is charged. Large exports may reserve credits while they run; only what''s delivered is charged.

> [!TIP] Before a big export, check the quote''s total against the 60-day expiry view on Credits & usage. Spending credits that expire soonest first is automatic.

## Next step

Find your past exports in [Managing and Downloading Previous Exports](/help/articles/managing-and-downloading-previous-exports).
', 'UAEGTM team', 'published', 0, 0, 65, '["export cost","credits","quote","unlocked fields","pricing"]', '["how-csv-exports-work","understanding-contact-reveals","what-are-uaegtm-credits"]', 'Understanding UAEGTM Export Credit Costs | UAEGTM', 'How UAEGTM works out an export''s credit cost: contact fields not yet unlocked, already-unlocked fields free, the quote before you confirm and ways to save.', 'understanding export credit costs how an export''s credit cost is worked out why already-unlocked fields are free how the quote protects you and how to keep exports cheap export cost credits quote unlocked fields pricing lists reveals exports an export costs credits only for contact details your workspace hasn''t unlocked yet everything else in the file is free how the cost is worked out for each record and each contact field you choose field state cost already unlocked in your workspace free not unlocked on file the same as revealing it email 1 credit phone 2 credits not on file for that record free nothing to export record unavailable or removed for privacy free the record is left out non-contact fields such as name title or industry free the quote adds these up and shows the total and your balance before you confirm confirming unlocks the fields when you confirm the export charges for those fields and unlocks them permanently for your workspace they then appear in profiles and lists for your whole team and a later reveal or export of the same details is free the quote protects you if something changes between the quote and your confirmation such as a price a record becoming unavailable or another member unlocking some of the same fields the old quote is refused and you see the new one you''re never charged a different amount from the one you confirmed re-downloads are free the same export downloads again free for 7 days by the person who created it a new export of the same records is also free for fields already unlocked keeping exports cheap choose only the contact fields you need exporting phones you won''t call costs credits filter first use has business email on file so you don''t pay to export records you can''t use export from a list not a whole search so only your shortlist is charged reveal and export together fields revealed earlier are free in the export limits that apply spending limits count export charges if the workspace or your allowance would go over its monthly limit the export is refused before anything is charged large exports may reserve credits while they run only what''s delivered is charged before a big export check the quote''s total against the 60-day expiry view on credits usage spending credits that expire soonest first is automatic next step find your past exports in managing and downloading previous exports', 370, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-export-credit-costs', 'ha_understanding-export-credit-costs', 'Understanding Export Credit Costs', 'How an export''s credit cost is worked out, why already-unlocked fields are free, how the quote protects you, and how to keep exports cheap.', 'An export costs credits only for contact details your workspace hasn''t unlocked yet. Everything else in the file is free.

## How the cost is worked out

For each record and each contact field you choose:

| Field state | Cost |
|---|---|
| Already unlocked in your workspace | Free |
| Not unlocked, on file | The same as revealing it: email {{reveal:email|as shown in the quote}}, phone {{reveal:phone|as shown in the quote}} |
| Not on file for that record | Free: nothing to export |
| Record unavailable or removed for privacy | Free: the record is left out |
| Non-contact fields, such as name, title or industry | Free |

The quote adds these up and shows the total and your balance before you confirm.

## Confirming unlocks the fields

When you confirm, the export charges for those fields and unlocks them permanently for your workspace. They then appear in profiles and lists for your whole team, and a later reveal or export of the same details is free.

## The quote protects you

If something changes between the quote and your confirmation, such as a price, a record becoming unavailable or another member unlocking some of the same fields, the old quote is refused and you see the new one. You''re never charged a different amount from the one you confirmed.

## Re-downloads are free

The same export downloads again free for 7 days, by the person who created it. A new export of the same records is also free for fields already unlocked.

## Keeping exports cheap

- **Choose only the contact fields you need.** Exporting phones you won''t call costs credits.
- **Filter first.** Use Has: Business email on file, so you don''t pay to export records you can''t use.
- **Export from a list**, not a whole search, so only your shortlist is charged.
- **Reveal and export together.** Fields revealed earlier are free in the export.

## Limits that apply

Spending limits count export charges. If the workspace or your allowance would go over its monthly limit, the export is refused before anything is charged. Large exports may reserve credits while they run; only what''s delivered is charged.

> [!TIP] Before a big export, check the quote''s total against the 60-day expiry view on Credits & usage. Spending credits that expire soonest first is automatic.

## Next step

Find your past exports in [Managing and Downloading Previous Exports](/help/articles/managing-and-downloading-previous-exports).
', '{"slug":"understanding-export-credit-costs","categoryId":"hc_lists-reveals-and-exports","tags":["export cost","credits","quote","unlocked fields","pricing"],"related":["how-csv-exports-work","understanding-contact-reveals","what-are-uaegtm-credits"],"seoTitle":"Understanding UAEGTM Export Credit Costs | UAEGTM","metaDescription":"How UAEGTM works out an export''s credit cost: contact fields not yet unlocked, already-unlocked fields free, the quote before you confirm and ways to save."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-and-downloading-previous-exports', 'managing-and-downloading-previous-exports', 'hc_lists-reveals-and-exports', 'Managing and Downloading Previous Exports', 'Use the Exports page to see your exports, their status, re-download within 7 days, follow Google Sheets deliveries and understand interrupted downloads.', 'The **Exports** page, in the sidebar under Your work, lists your own exports in the current workspace. It''s where you re-download a file, follow a Google Sheets delivery and see what you exported earlier.

## What you see

Each export shows when it was created, what kind of records it holds, how many records and which fields, where it went and its status.

| Status | Meaning |
|---|---|
| Confirmed | Charged and ready to download |
| Downloaded | The file has been downloaded at least once |
| Interrupted | A download stopped part-way; download again |
| Failed | A download or Google Sheets delivery didn''t finish; try again |
| Expired | The 7-day re-download window has passed and the record list was deleted |

## Re-download within 7 days

Choose **Download** on an export to download it again, free, for 7 days after it was created. It contains the same records and fields as the original. UAEGTM checks for records removed for privacy before every download and leaves them out, so a re-download can have fewer rows than the first.

## Why only your own exports

Exports contain contact details, so each one is visible and downloadable only by the person who created it, in that workspace. Owners and admins see export credits in Team usage, but not other people''s files.

## After 7 days

The export stays in the list for your records, but it can''t be downloaded again: UAEGTM deletes the list of records it was made from after 7 days. To get the data again, run a new export. Fields already unlocked in your workspace are free in the new export.

## Google Sheets deliveries

Exports sent to Google Sheets show their delivery progress here. When it''s done, open the spreadsheet from the export. If a delivery failed, choose **Retry**, or download the same export as a CSV instead, free within 7 days.

> [!NOTE] Files are never stored by UAEGTM. "Download" builds the file again from the export''s records and fields as it streams to your browser.

## If you can''t see Exports

The Exports page is shown to people allowed to export. If your owner limited exports to owners and admins, ask one of them to export for you.

## Next step

Learn how UAEGTM handles the data in exports in [How UAEGTM Handles Business Data](/help/articles/how-uaegtm-handles-business-data).
', 'UAEGTM team', 'published', 0, 0, 66, '["exports page","re-download","export history","interrupted","google sheets"]', '["how-csv-exports-work","understanding-export-credit-costs","exporting-business-data-to-google-sheets"]', 'Managing and Downloading Previous UAEGTM Exports | UAEGTM', 'How to use the UAEGTM Exports page: export status, free re-downloads for 7 days, interrupted downloads, Google Sheets deliveries and older exports.', 'managing and downloading previous exports use the exports page to see your exports their status re-download within 7 days follow google sheets deliveries and understand interrupted downloads exports page re-download export history interrupted google sheets lists reveals exports the exports page in the sidebar under your work lists your own exports in the current workspace it''s where you re-download a file follow a google sheets delivery and see what you exported earlier what you see each export shows when it was created what kind of records it holds how many records and which fields where it went and its status status meaning confirmed charged and ready to download downloaded the file has been downloaded at least once interrupted a download stopped part-way download again failed a download or google sheets delivery didn''t finish try again expired the 7-day re-download window has passed and the record list was deleted re-download within 7 days choose download on an export to download it again free for 7 days after it was created it contains the same records and fields as the original uaegtm checks for records removed for privacy before every download and leaves them out so a re-download can have fewer rows than the first why only your own exports exports contain contact details so each one is visible and downloadable only by the person who created it in that workspace owners and admins see export credits in team usage but not other people''s files after 7 days the export stays in the list for your records but it can''t be downloaded again uaegtm deletes the list of records it was made from after 7 days to get the data again run a new export fields already unlocked in your workspace are free in the new export google sheets deliveries exports sent to google sheets show their delivery progress here when it''s done open the spreadsheet from the export if a delivery failed choose retry or download the same export as a csv instead free within 7 days files are never stored by uaegtm download builds the file again from the export''s records and fields as it streams to your browser if you can''t see exports the exports page is shown to people allowed to export if your owner limited exports to owners and admins ask one of them to export for you next step learn how uaegtm handles the data in exports in how uaegtm handles business data', 369, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-and-downloading-previous-exports', 'ha_managing-and-downloading-previous-exports', 'Managing and Downloading Previous Exports', 'Use the Exports page to see your exports, their status, re-download within 7 days, follow Google Sheets deliveries and understand interrupted downloads.', 'The **Exports** page, in the sidebar under Your work, lists your own exports in the current workspace. It''s where you re-download a file, follow a Google Sheets delivery and see what you exported earlier.

## What you see

Each export shows when it was created, what kind of records it holds, how many records and which fields, where it went and its status.

| Status | Meaning |
|---|---|
| Confirmed | Charged and ready to download |
| Downloaded | The file has been downloaded at least once |
| Interrupted | A download stopped part-way; download again |
| Failed | A download or Google Sheets delivery didn''t finish; try again |
| Expired | The 7-day re-download window has passed and the record list was deleted |

## Re-download within 7 days

Choose **Download** on an export to download it again, free, for 7 days after it was created. It contains the same records and fields as the original. UAEGTM checks for records removed for privacy before every download and leaves them out, so a re-download can have fewer rows than the first.

## Why only your own exports

Exports contain contact details, so each one is visible and downloadable only by the person who created it, in that workspace. Owners and admins see export credits in Team usage, but not other people''s files.

## After 7 days

The export stays in the list for your records, but it can''t be downloaded again: UAEGTM deletes the list of records it was made from after 7 days. To get the data again, run a new export. Fields already unlocked in your workspace are free in the new export.

## Google Sheets deliveries

Exports sent to Google Sheets show their delivery progress here. When it''s done, open the spreadsheet from the export. If a delivery failed, choose **Retry**, or download the same export as a CSV instead, free within 7 days.

> [!NOTE] Files are never stored by UAEGTM. "Download" builds the file again from the export''s records and fields as it streams to your browser.

## If you can''t see Exports

The Exports page is shown to people allowed to export. If your owner limited exports to owners and admins, ask one of them to export for you.

## Next step

Learn how UAEGTM handles the data in exports in [How UAEGTM Handles Business Data](/help/articles/how-uaegtm-handles-business-data).
', '{"slug":"managing-and-downloading-previous-exports","categoryId":"hc_lists-reveals-and-exports","tags":["exports page","re-download","export history","interrupted","google sheets"],"related":["how-csv-exports-work","understanding-export-credit-costs","exporting-business-data-to-google-sheets"],"seoTitle":"Managing and Downloading Previous UAEGTM Exports | UAEGTM","metaDescription":"How to use the UAEGTM Exports page: export status, free re-downloads for 7 days, interrupted downloads, Google Sheets deliveries and older exports."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-uaegtm-handles-business-data', 'how-uaegtm-handles-business-data', 'hc_privacy-data-and-security', 'How UAEGTM Handles Business Data', 'The journey of a record from source to search: registration, review, matching, publishing, masking of contact details and removal on request.', 'Every record in UAEGTM follows the same path from its source to your search. Each step has rules, so what you see is published deliberately and personal details are protected.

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

Emails and phone numbers stay masked on UAEGTM''s servers. A full value is sent to your browser only when your workspace has unlocked it, by a reveal or an export. Search results show only which channels are on file.

## Every reveal and export is logged

UAEGTM records who revealed or exported what, when and which fields, as identifiers and counts. Logs never contain the contact values themselves, and export files are never stored.

## Removal is permanent

Anyone can ask for their personal data to be removed. A removed person or contact detail disappears from search, reveals and exports for every workspace and never comes back through a later import. Removals are recorded so that even restoring a backup can''t bring them back. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Business information versus personal data

| Type | Examples | Treatment |
|---|---|---|
| Business information | Company name, industry, website, category | Shown in results |
| Personal contact details | A person''s email or direct phone | Masked until unlocked, logged when revealed |
| Special categories | Religion, health, nationality for targeting | Not held |

## What UAEGTM doesn''t do

UAEGTM doesn''t add fake or altered records to exports, sell list files, or fill gaps in records with invented values.

> [!NOTE] While UAEGTM prepares to launch, contact-level processing runs only on synthetic test data until the legal review of real data is complete.

## Next step

See where records come from in [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage).
', 'UAEGTM team', 'published', 1, 0, 67, '["data handling","publishing","masking","privacy","records"]', '["understanding-data-sources-and-coverage","how-to-request-data-removal","understanding-privacy-and-data-rights"]', 'How UAEGTM Handles Business Data, Step by Step | UAEGTM', 'How UAEGTM handles business data: registered sources, review before publishing, careful matching, masked contact details, logged reveals and removal.', 'how uaegtm handles business data the journey of a record from source to search registration review matching publishing masking of contact details and removal on request data handling publishing masking privacy records privacy data security every record in uaegtm follows the same path from its source to your search each step has rules so what you see is published deliberately and personal details are protected from source to search registered every source is recorded before import with who owns it how it was collected when and what it may be used for imported unchanged the original file is kept as received so any import can be repeated from it checked records are mapped to recognised places and categories or sent to review nothing is guessed matched duplicates are found by strong signals never by a name alone uncertain matches go to review instead of being merged published only records from sources whose usage is approved become searchable unpublished records are never searchable or exportable searched published records appear in searches with contact details masked contact details are masked emails and phone numbers stay masked on uaegtm''s servers a full value is sent to your browser only when your workspace has unlocked it by a reveal or an export search results show only which channels are on file every reveal and export is logged uaegtm records who revealed or exported what when and which fields as identifiers and counts logs never contain the contact values themselves and export files are never stored removal is permanent anyone can ask for their personal data to be removed a removed person or contact detail disappears from search reveals and exports for every workspace and never comes back through a later import removals are recorded so that even restoring a backup can''t bring them back see how to request data removal business information versus personal data type examples treatment business information company name industry website category shown in results personal contact details a person''s email or direct phone masked until unlocked logged when revealed special categories religion health nationality for targeting not held what uaegtm doesn''t do uaegtm doesn''t add fake or altered records to exports sell list files or fill gaps in records with invented values while uaegtm prepares to launch contact-level processing runs only on synthetic test data until the legal review of real data is complete next step see where records come from in understanding data sources and coverage', 372, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-uaegtm-handles-business-data', 'ha_how-uaegtm-handles-business-data', 'How UAEGTM Handles Business Data', 'The journey of a record from source to search: registration, review, matching, publishing, masking of contact details and removal on request.', 'Every record in UAEGTM follows the same path from its source to your search. Each step has rules, so what you see is published deliberately and personal details are protected.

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

Emails and phone numbers stay masked on UAEGTM''s servers. A full value is sent to your browser only when your workspace has unlocked it, by a reveal or an export. Search results show only which channels are on file.

## Every reveal and export is logged

UAEGTM records who revealed or exported what, when and which fields, as identifiers and counts. Logs never contain the contact values themselves, and export files are never stored.

## Removal is permanent

Anyone can ask for their personal data to be removed. A removed person or contact detail disappears from search, reveals and exports for every workspace and never comes back through a later import. Removals are recorded so that even restoring a backup can''t bring them back. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Business information versus personal data

| Type | Examples | Treatment |
|---|---|---|
| Business information | Company name, industry, website, category | Shown in results |
| Personal contact details | A person''s email or direct phone | Masked until unlocked, logged when revealed |
| Special categories | Religion, health, nationality for targeting | Not held |

## What UAEGTM doesn''t do

UAEGTM doesn''t add fake or altered records to exports, sell list files, or fill gaps in records with invented values.

> [!NOTE] While UAEGTM prepares to launch, contact-level processing runs only on synthetic test data until the legal review of real data is complete.

## Next step

See where records come from in [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage).
', '{"slug":"how-uaegtm-handles-business-data","categoryId":"hc_privacy-data-and-security","tags":["data handling","publishing","masking","privacy","records"],"related":["understanding-data-sources-and-coverage","how-to-request-data-removal","understanding-privacy-and-data-rights"],"seoTitle":"How UAEGTM Handles Business Data, Step by Step | UAEGTM","metaDescription":"How UAEGTM handles business data: registered sources, review before publishing, careful matching, masked contact details, logged reveals and removal."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-data-sources-and-coverage', 'understanding-data-sources-and-coverage', 'hc_privacy-data-and-security', 'Understanding Data Sources and Coverage', 'Where UAEGTM''s records come from, how each source is registered and approved, and how to judge coverage for your own market.', 'UAEGTM''s databases were built by the UAEGTM team from sources it collected and organised for the UAE market. This article explains how sources are managed and how to judge coverage for your own needs.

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

UAEGTM doesn''t publish coverage percentages, because a percentage needs a complete list of every UAE business to compare against, and no such list exists. Instead, measure coverage for your market directly:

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

## What isn''t a source

UAEGTM doesn''t scrape sources whose terms forbid it, and doesn''t bypass logins, paywalls or bot checks to collect data.

> [!TIP] If an important segment looks thin, tell support which one. It helps UAEGTM prioritise new sources.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records stay current.
', 'UAEGTM team', 'published', 0, 0, 68, '["data sources","coverage","provenance","registry","market"]', '["how-uaegtm-handles-business-data","business-data-accuracy-and-updates","understanding-data-availability-and-limitations"]', 'Understanding UAEGTM Data Sources and Coverage | UAEGTM', 'Where UAEGTM records come from, how every source is registered and approved before publishing, and how to judge coverage for your market with real counts.', 'understanding data sources and coverage where uaegtm''s records come from how each source is registered and approved and how to judge coverage for your own market data sources coverage provenance registry market privacy data security uaegtm''s databases were built by the uaegtm team from sources it collected and organised for the uae market this article explains how sources are managed and how to judge coverage for your own needs how sources are managed every source goes into a registry before anything is imported for each one uaegtm records recorded why name and owner who is responsible for it how it was collected so its origin can be explained when it was collected so its age is known usage permission whether its records may be published refresh plan how it will be kept current new sources start as pending review with publishing blocked publishing can only be switched on once usage is approved every change to a source is written to an audit log records can come from several sources the same company may appear in more than one source uaegtm keeps a single record and notes which sources contributed so a newer source can update a field without losing where the old value came from an older file never replaces newer information coverage uaegtm doesn''t publish coverage percentages because a percentage needs a complete list of every uae business to compare against and no such list exists instead measure coverage for your market directly search your market your categories or industries and your emirates read the count exact unless labelled about or at least check reachability add has filters for the channels you use spot-check open a sample of records you know and see whether the details match why coverage varies some sectors publish more about themselves than others small local businesses often have fewer channels online some areas map to places more precisely than others what isn''t a source uaegtm doesn''t scrape sources whose terms forbid it and doesn''t bypass logins paywalls or bot checks to collect data if an important segment looks thin tell support which one it helps uaegtm prioritise new sources next step read business data accuracy and updates for how records stay current', 333, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-data-sources-and-coverage', 'ha_understanding-data-sources-and-coverage', 'Understanding Data Sources and Coverage', 'Where UAEGTM''s records come from, how each source is registered and approved, and how to judge coverage for your own market.', 'UAEGTM''s databases were built by the UAEGTM team from sources it collected and organised for the UAE market. This article explains how sources are managed and how to judge coverage for your own needs.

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

UAEGTM doesn''t publish coverage percentages, because a percentage needs a complete list of every UAE business to compare against, and no such list exists. Instead, measure coverage for your market directly:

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

## What isn''t a source

UAEGTM doesn''t scrape sources whose terms forbid it, and doesn''t bypass logins, paywalls or bot checks to collect data.

> [!TIP] If an important segment looks thin, tell support which one. It helps UAEGTM prioritise new sources.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records stay current.
', '{"slug":"understanding-data-sources-and-coverage","categoryId":"hc_privacy-data-and-security","tags":["data sources","coverage","provenance","registry","market"],"related":["how-uaegtm-handles-business-data","business-data-accuracy-and-updates","understanding-data-availability-and-limitations"],"seoTitle":"Understanding UAEGTM Data Sources and Coverage | UAEGTM","metaDescription":"Where UAEGTM records come from, how every source is registered and approved before publishing, and how to judge coverage for your market with real counts."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_business-data-accuracy-and-updates', 'business-data-accuracy-and-updates', 'hc_privacy-data-and-security', 'Business Data Accuracy and Updates', 'What affects accuracy, how records are updated from newer sources, what "last seen" dates mean, and how to report a record that''s wrong.', 'Business data changes all the time: people change jobs, shops move, companies rebrand. UAEGTM is built to show you how current each fact is and to improve as sources are refreshed, rather than claiming a single accuracy figure.

## What affects accuracy

| Factor | Effect |
|---|---|
| Age of the source | Older facts are more likely to have changed |
| What the source states | Some sources list a title, others a full profile |
| Matching | Careful matching avoids merging different people or businesses |
| Mapping | Places and categories are mapped, or sent to review, never guessed |

## Dates tell you how current a fact is

Dates such as **first seen**, **last seen** and **seen from** record when UAEGTM''s files showed a fact, such as a job title. They''re not hire or leave dates. A recent "last seen" means a recent source still showed it.

## How records are updated

When a newer source arrives, matching records are updated field by field. An older file never replaces newer values. Records that have been removed for privacy stay removed, even if a later source contains them.

## Claims are labelled

- An email a source calls "verified" is shown as the source''s claim.
- Ratings, review counts and business status are what the source stated.
- UAEGTM''s own Verified label appears only after its email check at reveal.

## Checking before you rely on a record

:::steps
1. Look at the dates: is the job title recently seen?
2. Check the channels: a business with several channels on file is usually easier to confirm.
3. Reveal only what you''ll use: when email verification is on, emails that fail the check aren''t revealed or charged.
4. Confirm the gap before pitching it: for Opportunity Finder results, search the business online.
:::

## Reporting an error

If a record is wrong, open a support request with the **Data or search results** topic. Include the record''s name, the search you used and what''s wrong. Never paste contact details you revealed into a public place to report them.

> [!NOTE] UAEGTM doesn''t claim that every record is correct or complete. It shows what its sources hold, when they held it, and labels anything it hasn''t checked itself.

## Next step

See how your workspace''s data is kept separate in [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).
', 'UAEGTM team', 'published', 0, 0, 69, '["accuracy","updates","last seen","data quality","corrections"]', '["understanding-data-sources-and-coverage","understanding-data-availability-and-limitations","contacting-uaegtm-support"]', 'UAEGTM Business Data Accuracy and Updates | UAEGTM', 'How accurate UAEGTM records are, how newer sources update them, what "last seen" dates mean, how email checks work at reveal and how to report errors.', 'business data accuracy and updates what affects accuracy how records are updated from newer sources what last seen dates mean and how to report a record that''s wrong accuracy updates last seen data quality corrections privacy data security business data changes all the time people change jobs shops move companies rebrand uaegtm is built to show you how current each fact is and to improve as sources are refreshed rather than claiming a single accuracy figure what affects accuracy factor effect age of the source older facts are more likely to have changed what the source states some sources list a title others a full profile matching careful matching avoids merging different people or businesses mapping places and categories are mapped or sent to review never guessed dates tell you how current a fact is dates such as first seen last seen and seen from record when uaegtm''s files showed a fact such as a job title they''re not hire or leave dates a recent last seen means a recent source still showed it how records are updated when a newer source arrives matching records are updated field by field an older file never replaces newer values records that have been removed for privacy stay removed even if a later source contains them claims are labelled an email a source calls verified is shown as the source''s claim ratings review counts and business status are what the source stated uaegtm''s own verified label appears only after its email check at reveal checking before you rely on a record look at the dates is the job title recently seen check the channels a business with several channels on file is usually easier to confirm reveal only what you''ll use when email verification is on emails that fail the check aren''t revealed or charged confirm the gap before pitching it for opportunity finder results search the business online reporting an error if a record is wrong open a support request with the data or search results topic include the record''s name the search you used and what''s wrong never paste contact details you revealed into a public place to report them uaegtm doesn''t claim that every record is correct or complete it shows what its sources hold when they held it and labels anything it hasn''t checked itself next step see how your workspace''s data is kept separate in how workspace data isolation works', 364, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_business-data-accuracy-and-updates', 'ha_business-data-accuracy-and-updates', 'Business Data Accuracy and Updates', 'What affects accuracy, how records are updated from newer sources, what "last seen" dates mean, and how to report a record that''s wrong.', 'Business data changes all the time: people change jobs, shops move, companies rebrand. UAEGTM is built to show you how current each fact is and to improve as sources are refreshed, rather than claiming a single accuracy figure.

## What affects accuracy

| Factor | Effect |
|---|---|
| Age of the source | Older facts are more likely to have changed |
| What the source states | Some sources list a title, others a full profile |
| Matching | Careful matching avoids merging different people or businesses |
| Mapping | Places and categories are mapped, or sent to review, never guessed |

## Dates tell you how current a fact is

Dates such as **first seen**, **last seen** and **seen from** record when UAEGTM''s files showed a fact, such as a job title. They''re not hire or leave dates. A recent "last seen" means a recent source still showed it.

## How records are updated

When a newer source arrives, matching records are updated field by field. An older file never replaces newer values. Records that have been removed for privacy stay removed, even if a later source contains them.

## Claims are labelled

- An email a source calls "verified" is shown as the source''s claim.
- Ratings, review counts and business status are what the source stated.
- UAEGTM''s own Verified label appears only after its email check at reveal.

## Checking before you rely on a record

:::steps
1. Look at the dates: is the job title recently seen?
2. Check the channels: a business with several channels on file is usually easier to confirm.
3. Reveal only what you''ll use: when email verification is on, emails that fail the check aren''t revealed or charged.
4. Confirm the gap before pitching it: for Opportunity Finder results, search the business online.
:::

## Reporting an error

If a record is wrong, open a support request with the **Data or search results** topic. Include the record''s name, the search you used and what''s wrong. Never paste contact details you revealed into a public place to report them.

> [!NOTE] UAEGTM doesn''t claim that every record is correct or complete. It shows what its sources hold, when they held it, and labels anything it hasn''t checked itself.

## Next step

See how your workspace''s data is kept separate in [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).
', '{"slug":"business-data-accuracy-and-updates","categoryId":"hc_privacy-data-and-security","tags":["accuracy","updates","last seen","data quality","corrections"],"related":["understanding-data-sources-and-coverage","understanding-data-availability-and-limitations","contacting-uaegtm-support"],"seoTitle":"UAEGTM Business Data Accuracy and Updates | UAEGTM","metaDescription":"How accurate UAEGTM records are, how newer sources update them, what \"last seen\" dates mean, how email checks work at reveal and how to report errors."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-workspace-data-isolation-works', 'how-workspace-data-isolation-works', 'hc_privacy-data-and-security', 'How Workspace Data Isolation Works', 'How UAEGTM keeps each workspace''s lists, credits, revealed details and activity separate, and why a workspace id from your browser is never trusted.', 'Each workspace in UAEGTM is a separate space. Its lists, credits, revealed details, exports, research and activity belong to it alone. This article explains how that separation is enforced.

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

When you do anything, UAEGTM''s server checks:

:::steps
1. Who you are, from your signed-in session.
2. That you''re a current member of the workspace.
3. That your role allows the action.
4. That the workspace''s policies and limits allow it.
:::

The workspace your browser asks for is only a hint. If the server''s checks don''t pass, the request is refused, and it never reveals whether another workspace''s list or record exists.

## Unlocks don''t cross workspaces

A detail revealed in one workspace is unlocked only there. If you belong to two workspaces, revealing a contact in one doesn''t reveal it in the other, and credits never move between them.

## Private inside a workspace

Some things are private even from your teammates:

- Private lists and your Saved lists.
- Your saved Habibi research.
- Your exports: only the creator can download them.
- Your Google and assistant connections.

## No impersonation

UAEGTM doesn''t sign in as customers. The UAEGTM team uses a separate admin system with its own sign-in, and admin changes to a workspace need a recorded reason.

## AI assistants follow the same rules

An assistant connected through MCP works in one workspace, with your role''s permissions, and every request passes the same checks. See [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).

> [!NOTE] Admins and owners can see workspace activity and usage, but they can''t read your private lists, your research or your exports'' files.

## Next step

Read [Understanding Account and Data Security](/help/articles/understanding-account-and-data-security) for how your account is protected.
', 'UAEGTM team', 'published', 0, 0, 70, '["isolation","workspace","security","permissions","privacy"]', '["understanding-workspaces","understanding-account-and-data-security","understanding-workspace-roles"]', 'How UAEGTM Workspace Data Isolation Works | UAEGTM', 'How UAEGTM keeps each workspace''s lists, credits, revealed contacts, exports and activity apart, with server-side checks on every request.', 'how workspace data isolation works how uaegtm keeps each workspace''s lists credits revealed details and activity separate and why a workspace id from your browser is never trusted isolation workspace security permissions privacy privacy data security each workspace in uaegtm is a separate space its lists credits revealed details exports research and activity belong to it alone this article explains how that separation is enforced what belongs to a workspace belongs to the workspace shared across uaegtm lists saved searches the pipeline the published business records credits limits usage the search filters and categories revealed and unlocked details exports and their history members roles policies integrations every customer record carries its workspace and every request is checked against it checked on the server every time when you do anything uaegtm''s server checks who you are from your signed-in session that you''re a current member of the workspace that your role allows the action that the workspace''s policies and limits allow it the workspace your browser asks for is only a hint if the server''s checks don''t pass the request is refused and it never reveals whether another workspace''s list or record exists unlocks don''t cross workspaces a detail revealed in one workspace is unlocked only there if you belong to two workspaces revealing a contact in one doesn''t reveal it in the other and credits never move between them private inside a workspace some things are private even from your teammates private lists and your saved lists your saved habibi research your exports only the creator can download them your google and assistant connections no impersonation uaegtm doesn''t sign in as customers the uaegtm team uses a separate admin system with its own sign-in and admin changes to a workspace need a recorded reason ai assistants follow the same rules an assistant connected through mcp works in one workspace with your role''s permissions and every request passes the same checks see understanding mcp tools and permissions admins and owners can see workspace activity and usage but they can''t read your private lists your research or your exports'' files next step read understanding account and data security for how your account is protected', 326, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-workspace-data-isolation-works', 'ha_how-workspace-data-isolation-works', 'How Workspace Data Isolation Works', 'How UAEGTM keeps each workspace''s lists, credits, revealed details and activity separate, and why a workspace id from your browser is never trusted.', 'Each workspace in UAEGTM is a separate space. Its lists, credits, revealed details, exports, research and activity belong to it alone. This article explains how that separation is enforced.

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

When you do anything, UAEGTM''s server checks:

:::steps
1. Who you are, from your signed-in session.
2. That you''re a current member of the workspace.
3. That your role allows the action.
4. That the workspace''s policies and limits allow it.
:::

The workspace your browser asks for is only a hint. If the server''s checks don''t pass, the request is refused, and it never reveals whether another workspace''s list or record exists.

## Unlocks don''t cross workspaces

A detail revealed in one workspace is unlocked only there. If you belong to two workspaces, revealing a contact in one doesn''t reveal it in the other, and credits never move between them.

## Private inside a workspace

Some things are private even from your teammates:

- Private lists and your Saved lists.
- Your saved Habibi research.
- Your exports: only the creator can download them.
- Your Google and assistant connections.

## No impersonation

UAEGTM doesn''t sign in as customers. The UAEGTM team uses a separate admin system with its own sign-in, and admin changes to a workspace need a recorded reason.

## AI assistants follow the same rules

An assistant connected through MCP works in one workspace, with your role''s permissions, and every request passes the same checks. See [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).

> [!NOTE] Admins and owners can see workspace activity and usage, but they can''t read your private lists, your research or your exports'' files.

## Next step

Read [Understanding Account and Data Security](/help/articles/understanding-account-and-data-security) for how your account is protected.
', '{"slug":"how-workspace-data-isolation-works","categoryId":"hc_privacy-data-and-security","tags":["isolation","workspace","security","permissions","privacy"],"related":["understanding-workspaces","understanding-account-and-data-security","understanding-workspace-roles"],"seoTitle":"How UAEGTM Workspace Data Isolation Works | UAEGTM","metaDescription":"How UAEGTM keeps each workspace''s lists, credits, revealed contacts, exports and activity apart, with server-side checks on every request."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-account-and-data-security', 'understanding-account-and-data-security', 'hc_privacy-data-and-security', 'Understanding Account and Data Security', 'How UAEGTM protects your account and data: passwordless sign-in, sessions, bot checks, encryption of secrets, masked contact details and audit logs.', 'UAEGTM is built so that the most common ways accounts get compromised don''t apply, and so that sensitive data is protected even inside the product.

## Signing in without passwords

UAEGTM doesn''t use passwords. You sign in with a link sent to your email, which works once and expires after 15 minutes, or with Google. There''s no password to steal, reuse or reset.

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

> [!WARNING] UAEGTM will never ask you for a sign-in link, code or Google password by email, chat or phone. If someone does, don''t share it, and tell support.

## Certifications

UAEGTM doesn''t currently claim any security certification. This Help Center will say so if that changes.

## Next step

See how removal requests work in [How to Request Data Removal](/help/articles/how-to-request-data-removal).
', 'UAEGTM team', 'published', 0, 0, 71, '["security","sign in","sessions","encryption","audit"]', '["how-workspace-data-isolation-works","troubleshooting-login-issues","resetting-your-password-and-account-access"]', 'Understanding UAEGTM Account and Data Security | UAEGTM', 'How UAEGTM protects your account and data: passwordless sign-in links, Google sign-in, session control, bot checks, encrypted secrets and audit logs.', 'understanding account and data security how uaegtm protects your account and data passwordless sign-in sessions bot checks encryption of secrets masked contact details and audit logs security sign in sessions encryption audit privacy data security uaegtm is built so that the most common ways accounts get compromised don''t apply and so that sensitive data is protected even inside the product signing in without passwords uaegtm doesn''t use passwords you sign in with a link sent to your email which works once and expires after 15 minutes or with google there''s no password to steal reuse or reset sessions you control you stay signed in on a device for up to 30 days without use in settings login security you can see the devices signed in to your account and sign out other devices keeping this one sign out everywhere including this one protection on public pages sign-in and sign-up pages use a cloudflare bot check and rate limits so automated attempts are slowed and refused how data is protected protection what it covers masking on the server contact values leave uaegtm only when your workspace has unlocked them encrypted secrets integration secrets such as a slack webhook or a google connection are stored encrypted and never shown again no stored exports export files are built as you download them and never kept hashed identifiers for removals people who asked for removal are stored as one-way hashes security headers every page carries headers that limit what browsers allow audit trails reveals exports and important workspace changes are logged with who and when as identifiers logs never contain contact values or secrets what you can do sign in with your work email not a shared mailbox review signed-in devices from time to time remove members who leave and check assistant connections you no longer use keep the number of admins small uaegtm will never ask you for a sign-in link code or google password by email chat or phone if someone does don''t share it and tell support certifications uaegtm doesn''t currently claim any security certification this help center will say so if that changes next step see how removal requests work in how to request data removal', 331, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-account-and-data-security', 'ha_understanding-account-and-data-security', 'Understanding Account and Data Security', 'How UAEGTM protects your account and data: passwordless sign-in, sessions, bot checks, encryption of secrets, masked contact details and audit logs.', 'UAEGTM is built so that the most common ways accounts get compromised don''t apply, and so that sensitive data is protected even inside the product.

## Signing in without passwords

UAEGTM doesn''t use passwords. You sign in with a link sent to your email, which works once and expires after 15 minutes, or with Google. There''s no password to steal, reuse or reset.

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

> [!WARNING] UAEGTM will never ask you for a sign-in link, code or Google password by email, chat or phone. If someone does, don''t share it, and tell support.

## Certifications

UAEGTM doesn''t currently claim any security certification. This Help Center will say so if that changes.

## Next step

See how removal requests work in [How to Request Data Removal](/help/articles/how-to-request-data-removal).
', '{"slug":"understanding-account-and-data-security","categoryId":"hc_privacy-data-and-security","tags":["security","sign in","sessions","encryption","audit"],"related":["how-workspace-data-isolation-works","troubleshooting-login-issues","resetting-your-password-and-account-access"],"seoTitle":"Understanding UAEGTM Account and Data Security | UAEGTM","metaDescription":"How UAEGTM protects your account and data: passwordless sign-in links, Google sign-in, session control, bot checks, encrypted secrets and audit logs."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-to-request-data-removal', 'how-to-request-data-removal', 'hc_privacy-data-and-security', 'How to Request Data Removal', 'How anyone can ask UAEGTM to remove their personal data, what happens after a request, and what customers see when a record is removed.', 'Anyone can ask UAEGTM to remove their personal data, whether or not they''re a UAEGTM customer. Removal applies to every workspace and lasts: a removed person or contact detail doesn''t come back through a later import.

## How to ask

Email {{contact|the contact address shown on uaegtm.com}} with:

- Your name.
- The contact details you want removed, such as an email address or phone number.
- Optionally, the company you''re associated with, to help find the record.

Customers can also open a support request with the **Privacy or data removal** topic.

## What happens next

:::steps
1. UAEGTM confirms the request: we may ask you to confirm it''s you, so nobody can remove someone else.
2. The data is suppressed: the person or details are removed from search, reveals and exports for every workspace.
3. Future imports are checked: anything matching the removal is kept out of new imports.
4. We reply: you''re told when it''s done.
:::

## How removals stay removed

UAEGTM keeps a removal list that every search, reveal, export and import checks on the server. The list stores the removed identifiers only as one-way hashes, so it doesn''t become a new copy of your details. Removals are also journalled separately, so even restoring an old backup can''t bring removed data back.

## What customers see

In a customer''s lists, a removed record shows as **No longer available**. It can''t be revealed or exported, and they aren''t charged for it. Details a workspace revealed before the removal no longer appear in UAEGTM.

> [!NOTE] A removal covers UAEGTM. It doesn''t reach copies a customer exported before the removal. If you''re contacted by a business using an earlier export, you can ask that business directly to stop.

## Business details

Information about a business itself, such as a company name, industry or website, isn''t personal data in the same way. Ask about it through the same address, and the team will look at what can be changed.

## Next step

Read [Understanding Privacy and Data Rights](/help/articles/understanding-privacy-and-data-rights) for the rights behind these requests.
', 'UAEGTM team', 'published', 0, 0, 72, '["data removal","opt out","privacy request","suppression","delete"]', '["understanding-privacy-and-data-rights","how-uaegtm-handles-business-data","contacting-uaegtm-support"]', 'How to Request Data Removal from UAEGTM | UAEGTM', 'How to ask UAEGTM to remove your personal data, what happens after the request, and why a removed record never comes back through later imports.', 'how to request data removal how anyone can ask uaegtm to remove their personal data what happens after a request and what customers see when a record is removed data removal opt out privacy request suppression delete privacy data security anyone can ask uaegtm to remove their personal data whether or not they''re a uaegtm customer removal applies to every workspace and lasts a removed person or contact detail doesn''t come back through a later import how to ask email hello uaegtm com with your name the contact details you want removed such as an email address or phone number optionally the company you''re associated with to help find the record customers can also open a support request with the privacy or data removal topic what happens next uaegtm confirms the request we may ask you to confirm it''s you so nobody can remove someone else the data is suppressed the person or details are removed from search reveals and exports for every workspace future imports are checked anything matching the removal is kept out of new imports we reply you''re told when it''s done how removals stay removed uaegtm keeps a removal list that every search reveal export and import checks on the server the list stores the removed identifiers only as one-way hashes so it doesn''t become a new copy of your details removals are also journalled separately so even restoring an old backup can''t bring removed data back what customers see in a customer''s lists a removed record shows as no longer available it can''t be revealed or exported and they aren''t charged for it details a workspace revealed before the removal no longer appear in uaegtm a removal covers uaegtm it doesn''t reach copies a customer exported before the removal if you''re contacted by a business using an earlier export you can ask that business directly to stop business details information about a business itself such as a company name industry or website isn''t personal data in the same way ask about it through the same address and the team will look at what can be changed next step read understanding privacy and data rights for the rights behind these requests', 324, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-to-request-data-removal', 'ha_how-to-request-data-removal', 'How to Request Data Removal', 'How anyone can ask UAEGTM to remove their personal data, what happens after a request, and what customers see when a record is removed.', 'Anyone can ask UAEGTM to remove their personal data, whether or not they''re a UAEGTM customer. Removal applies to every workspace and lasts: a removed person or contact detail doesn''t come back through a later import.

## How to ask

Email {{contact|the contact address shown on uaegtm.com}} with:

- Your name.
- The contact details you want removed, such as an email address or phone number.
- Optionally, the company you''re associated with, to help find the record.

Customers can also open a support request with the **Privacy or data removal** topic.

## What happens next

:::steps
1. UAEGTM confirms the request: we may ask you to confirm it''s you, so nobody can remove someone else.
2. The data is suppressed: the person or details are removed from search, reveals and exports for every workspace.
3. Future imports are checked: anything matching the removal is kept out of new imports.
4. We reply: you''re told when it''s done.
:::

## How removals stay removed

UAEGTM keeps a removal list that every search, reveal, export and import checks on the server. The list stores the removed identifiers only as one-way hashes, so it doesn''t become a new copy of your details. Removals are also journalled separately, so even restoring an old backup can''t bring removed data back.

## What customers see

In a customer''s lists, a removed record shows as **No longer available**. It can''t be revealed or exported, and they aren''t charged for it. Details a workspace revealed before the removal no longer appear in UAEGTM.

> [!NOTE] A removal covers UAEGTM. It doesn''t reach copies a customer exported before the removal. If you''re contacted by a business using an earlier export, you can ask that business directly to stop.

## Business details

Information about a business itself, such as a company name, industry or website, isn''t personal data in the same way. Ask about it through the same address, and the team will look at what can be changed.

## Next step

Read [Understanding Privacy and Data Rights](/help/articles/understanding-privacy-and-data-rights) for the rights behind these requests.
', '{"slug":"how-to-request-data-removal","categoryId":"hc_privacy-data-and-security","tags":["data removal","opt out","privacy request","suppression","delete"],"related":["understanding-privacy-and-data-rights","how-uaegtm-handles-business-data","contacting-uaegtm-support"],"seoTitle":"How to Request Data Removal from UAEGTM | UAEGTM","metaDescription":"How to ask UAEGTM to remove your personal data, what happens after the request, and why a removed record never comes back through later imports."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-privacy-and-data-rights', 'understanding-privacy-and-data-rights', 'hc_privacy-data-and-security', 'Understanding Privacy and Data Rights', 'The privacy laws UAEGTM designs around, the rights people have over their data, and the responsibilities customers take on when they use contacts.', 'UAEGTM holds personal data about people in the UAE, such as professionals'' work emails. This article explains the laws UAEGTM designs around, the rights people have, and what customers are responsible for.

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
- **Correct** data that''s wrong.
- **Remove** their data, or object to its use.

To use any of these rights with UAEGTM, email {{contact|the contact address shown on uaegtm.com}}, or see [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## How UAEGTM supports these rights

- Every source is recorded with how it was collected.
- Removal requests take effect across every workspace and stay in effect.
- Reveals and exports are logged, so use can be traced.
- No special-category data, such as religion or health, is held.

## What customers are responsible for

When your workspace reveals or exports contact details, your business decides how they''re used. That means:

- Having a lawful reason to contact the people you reveal.
- Making your messages relevant to their work.
- Honouring anyone who asks you to stop, and removing them from your lists and CRM.
- Keeping exported files secure and sharing them only with people who need them.

> [!WARNING] Exported files leave UAEGTM''s protections. A removal request at UAEGTM can''t reach a file you exported earlier, so keep your own records up to date.

## Questions

For a question about UAEGTM''s handling of personal data, email {{contact|the contact address shown on uaegtm.com}}. The same address handles support and privacy requests.

## Next step

Review the apps connected to your account in [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).
', 'UAEGTM team', 'published', 0, 0, 73, '["privacy","data rights","pdpl","gdpr","responsibilities"]', '["how-to-request-data-removal","how-uaegtm-handles-business-data","understanding-contact-reveals"]', 'Understanding Privacy and Data Rights at UAEGTM | UAEGTM', 'The privacy laws UAEGTM designs around, the rights people have over their personal data, and the responsibilities customers take on when using contacts.', 'understanding privacy and data rights the privacy laws uaegtm designs around the rights people have over their data and the responsibilities customers take on when they use contacts privacy data rights pdpl gdpr responsibilities privacy data security uaegtm holds personal data about people in the uae such as professionals'' work emails this article explains the laws uaegtm designs around the rights people have and what customers are responsible for this article is general information not legal advice if you need to know how a law applies to your business ask a lawyer the laws uaegtm designs around law where it applies uae personal data protection law federal decree-law no 45 of 2021 most of the uae including mainland and many free zones difc data protection law no 5 of 2020 the dubai international financial centre adgm data protection regulations 2021 abu dhabi global market gdpr where people in the eu are involved uaegtm builds its data handling as if these rules fully apply rights people have depending on the law that applies people can generally know what data is held about them and where it came from correct data that''s wrong remove their data or object to its use to use any of these rights with uaegtm email hello uaegtm com or see how to request data removal how uaegtm supports these rights every source is recorded with how it was collected removal requests take effect across every workspace and stay in effect reveals and exports are logged so use can be traced no special-category data such as religion or health is held what customers are responsible for when your workspace reveals or exports contact details your business decides how they''re used that means having a lawful reason to contact the people you reveal making your messages relevant to their work honouring anyone who asks you to stop and removing them from your lists and crm keeping exported files secure and sharing them only with people who need them exported files leave uaegtm''s protections a removal request at uaegtm can''t reach a file you exported earlier so keep your own records up to date questions for a question about uaegtm''s handling of personal data email hello uaegtm com the same address handles support and privacy requests next step review the apps connected to your account in managing connected application permissions', 351, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-privacy-and-data-rights', 'ha_understanding-privacy-and-data-rights', 'Understanding Privacy and Data Rights', 'The privacy laws UAEGTM designs around, the rights people have over their data, and the responsibilities customers take on when they use contacts.', 'UAEGTM holds personal data about people in the UAE, such as professionals'' work emails. This article explains the laws UAEGTM designs around, the rights people have, and what customers are responsible for.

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
- **Correct** data that''s wrong.
- **Remove** their data, or object to its use.

To use any of these rights with UAEGTM, email {{contact|the contact address shown on uaegtm.com}}, or see [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## How UAEGTM supports these rights

- Every source is recorded with how it was collected.
- Removal requests take effect across every workspace and stay in effect.
- Reveals and exports are logged, so use can be traced.
- No special-category data, such as religion or health, is held.

## What customers are responsible for

When your workspace reveals or exports contact details, your business decides how they''re used. That means:

- Having a lawful reason to contact the people you reveal.
- Making your messages relevant to their work.
- Honouring anyone who asks you to stop, and removing them from your lists and CRM.
- Keeping exported files secure and sharing them only with people who need them.

> [!WARNING] Exported files leave UAEGTM''s protections. A removal request at UAEGTM can''t reach a file you exported earlier, so keep your own records up to date.

## Questions

For a question about UAEGTM''s handling of personal data, email {{contact|the contact address shown on uaegtm.com}}. The same address handles support and privacy requests.

## Next step

Review the apps connected to your account in [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).
', '{"slug":"understanding-privacy-and-data-rights","categoryId":"hc_privacy-data-and-security","tags":["privacy","data rights","pdpl","gdpr","responsibilities"],"related":["how-to-request-data-removal","how-uaegtm-handles-business-data","understanding-contact-reveals"],"seoTitle":"Understanding Privacy and Data Rights at UAEGTM | UAEGTM","metaDescription":"The privacy laws UAEGTM designs around, the rights people have over their personal data, and the responsibilities customers take on when using contacts."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-connected-application-permissions', 'managing-connected-application-permissions', 'hc_privacy-data-and-security', 'Managing Connected Application Permissions', 'Review and remove the apps connected to your UAEGTM account: AI assistants, Google Sheets and Slack, and what each one can access.', 'Connected applications are outside tools you''ve allowed to work with UAEGTM: AI assistants, your Google account for Sheets exports and the workspace''s Slack channel. Review them regularly and remove what you don''t use.

## Where to find them

All of them are in **Settings → Integrations**.

| Connection | Whose it is | What it can access |
|---|---|---|
| AI assistants (MCP) | Yours, per workspace | The permissions you granted, within your role, in one workspace |
| Google Sheets | Yours, per workspace | Spreadsheets UAEGTM creates or you pick, and your Google email |
| Slack | The workspace''s, set by the owner | Posting alert messages to one channel |

## Reviewing AI assistants

Each assistant connection shows its name, when it was connected and when it was last used. Owners see every member''s connections; members see their own.

:::steps
1. Open Settings, then Integrations, and find AI Assistants (MCP).
2. Check each connection: do you recognise it, and is it still used?
3. Choose Disconnect on any you don''t need. Access stops immediately.
:::

The assistant loses access to that workspace at once. You can connect it again later, choosing permissions afresh.

## Changing an assistant''s permissions

Permissions are chosen when you connect. To change them, for example to switch on reveals, disconnect and connect again, then tick the permissions you want on UAEGTM''s consent page.

## Your Google connection

Disconnecting Google removes UAEGTM''s access to your Google account. Spreadsheets already exported stay in your Drive. You can also remove UAEGTM in your Google account''s own security settings.

## Slack

Only the owner can connect, change or disconnect Slack. Slack receives short alerts, never records or contact details.

## When someone leaves

Removing a member from the workspace ends their access, including any assistant they connected to that workspace: every request checks that the person is still a member.

> [!TIP] Make reviewing connections part of offboarding. When someone leaves, remove them from Team, then check Integrations for anything they set up.

## Next step

Manage your own account in [Managing Your Account Profile](/help/articles/managing-your-account-profile).
', 'UAEGTM team', 'published', 0, 0, 74, '["connected apps","permissions","revoke","mcp","google","slack"]', '["understanding-mcp-tools-and-permissions","managing-and-troubleshooting-integrations","understanding-account-and-data-security"]', 'Managing Connected Application Permissions | UAEGTM', 'Review and revoke the apps connected to UAEGTM: AI assistants through MCP, your Google Sheets connection and Slack, and what each one can access.', 'managing connected application permissions review and remove the apps connected to your uaegtm account ai assistants google sheets and slack and what each one can access connected apps permissions revoke mcp google slack privacy data security connected applications are outside tools you''ve allowed to work with uaegtm ai assistants your google account for sheets exports and the workspace''s slack channel review them regularly and remove what you don''t use where to find them all of them are in settings integrations connection whose it is what it can access ai assistants mcp yours per workspace the permissions you granted within your role in one workspace google sheets yours per workspace spreadsheets uaegtm creates or you pick and your google email slack the workspace''s set by the owner posting alert messages to one channel reviewing ai assistants each assistant connection shows its name when it was connected and when it was last used owners see every member''s connections members see their own open settings then integrations and find ai assistants mcp check each connection do you recognise it and is it still used choose disconnect on any you don''t need access stops immediately the assistant loses access to that workspace at once you can connect it again later choosing permissions afresh changing an assistant''s permissions permissions are chosen when you connect to change them for example to switch on reveals disconnect and connect again then tick the permissions you want on uaegtm''s consent page your google connection disconnecting google removes uaegtm''s access to your google account spreadsheets already exported stay in your drive you can also remove uaegtm in your google account''s own security settings slack only the owner can connect change or disconnect slack slack receives short alerts never records or contact details when someone leaves removing a member from the workspace ends their access including any assistant they connected to that workspace every request checks that the person is still a member make reviewing connections part of offboarding when someone leaves remove them from team then check integrations for anything they set up next step manage your own account in managing your account profile', 318, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-connected-application-permissions', 'ha_managing-connected-application-permissions', 'Managing Connected Application Permissions', 'Review and remove the apps connected to your UAEGTM account: AI assistants, Google Sheets and Slack, and what each one can access.', 'Connected applications are outside tools you''ve allowed to work with UAEGTM: AI assistants, your Google account for Sheets exports and the workspace''s Slack channel. Review them regularly and remove what you don''t use.

## Where to find them

All of them are in **Settings → Integrations**.

| Connection | Whose it is | What it can access |
|---|---|---|
| AI assistants (MCP) | Yours, per workspace | The permissions you granted, within your role, in one workspace |
| Google Sheets | Yours, per workspace | Spreadsheets UAEGTM creates or you pick, and your Google email |
| Slack | The workspace''s, set by the owner | Posting alert messages to one channel |

## Reviewing AI assistants

Each assistant connection shows its name, when it was connected and when it was last used. Owners see every member''s connections; members see their own.

:::steps
1. Open Settings, then Integrations, and find AI Assistants (MCP).
2. Check each connection: do you recognise it, and is it still used?
3. Choose Disconnect on any you don''t need. Access stops immediately.
:::

The assistant loses access to that workspace at once. You can connect it again later, choosing permissions afresh.

## Changing an assistant''s permissions

Permissions are chosen when you connect. To change them, for example to switch on reveals, disconnect and connect again, then tick the permissions you want on UAEGTM''s consent page.

## Your Google connection

Disconnecting Google removes UAEGTM''s access to your Google account. Spreadsheets already exported stay in your Drive. You can also remove UAEGTM in your Google account''s own security settings.

## Slack

Only the owner can connect, change or disconnect Slack. Slack receives short alerts, never records or contact details.

## When someone leaves

Removing a member from the workspace ends their access, including any assistant they connected to that workspace: every request checks that the person is still a member.

> [!TIP] Make reviewing connections part of offboarding. When someone leaves, remove them from Team, then check Integrations for anything they set up.

## Next step

Manage your own account in [Managing Your Account Profile](/help/articles/managing-your-account-profile).
', '{"slug":"managing-connected-application-permissions","categoryId":"hc_privacy-data-and-security","tags":["connected apps","permissions","revoke","mcp","google","slack"],"related":["understanding-mcp-tools-and-permissions","managing-and-troubleshooting-integrations","understanding-account-and-data-security"],"seoTitle":"Managing Connected Application Permissions | UAEGTM","metaDescription":"Review and revoke the apps connected to UAEGTM: AI assistants through MCP, your Google Sheets connection and Slack, and what each one can access."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-your-account-profile', 'managing-your-account-profile', 'hc_account-and-troubleshooting', 'Managing Your Account Profile', 'Change your name, job title, phone and photo, set your preferences and notifications, and understand what''s yours versus the workspace''s.', 'Your account is yours, across every workspace you belong to. Your profile is how teammates see you, and your preferences shape how UAEGTM works for you.

## Profile

Open **Settings → Profile**, or your name in the top bar.

| Field | Notes |
|---|---|
| Name | How you appear to people in your workspaces |
| Job title | Optional |
| Phone | Optional, in international format such as +971 50 123 4567. Only you see it |
| Photo | PNG, JPEG or WebP, up to 1 MB. Without one, people see your initial |
| Email | Your sign-in address. It can''t be changed here |

To use a different email address, sign up with that address and ask a workspace owner or admin to invite it.

## Preferences

**Settings → Preferences** holds:

- Search defaults, such as rows per page.
- Your target markets and business preferences, which shape suggestions.
- Your time zone and date format for dates across the app.

Preferences never hide records from a search.

## Notifications

**Settings → Notifications** lets you choose the emails you receive:

| Email | When |
|---|---|
| Low credit balance | Once a day while the workspace''s credits are below its alert level |
| Team changes | When someone joins, leaves or is removed, a role changes or ownership moves |
| Credit purchases | When a purchase is paid and the credits are added |
| Spending limits | When the workspace, or your own allowance, reaches 80% or 100% of a monthly limit |

Most of these go to owners and admins; spending-limit emails also reach the member whose allowance it is. Sign-in links and invitations are always sent.

## Login & security

**Settings → Login & security** shows how you sign in and the devices signed in to your account, with options to sign out other devices or everywhere. See [Understanding Account and Data Security](/help/articles/understanding-account-and-data-security).

## Yours versus the workspace''s

Your profile, preferences and notification choices follow you into every workspace. The workspace''s name, members, credits and policies belong to the workspace and are managed by its owner and admins.

> [!TIP] Add a profile photo and job title. In shared lists and the Pipeline, teammates can see at a glance who owns which leads.

## Next step

Having trouble getting in? See [Resetting Your Password and Account Access](/help/articles/resetting-your-password-and-account-access).
', 'UAEGTM team', 'published', 0, 0, 75, '["profile","account","photo","preferences","notifications"]', '["managing-workspace-settings","resetting-your-password-and-account-access","understanding-account-and-data-security"]', 'Managing Your UAEGTM Account Profile | UAEGTM', 'How to manage your UAEGTM profile: name, job title, phone and photo, plus your search preferences, time zone, date format and notification emails.', 'managing your account profile change your name job title phone and photo set your preferences and notifications and understand what''s yours versus the workspace''s profile account photo preferences notifications account troubleshooting your account is yours across every workspace you belong to your profile is how teammates see you and your preferences shape how uaegtm works for you profile open settings profile or your name in the top bar field notes name how you appear to people in your workspaces job title optional phone optional in international format such as 971 50 123 4567 only you see it photo png jpeg or webp up to 1 mb without one people see your initial email your sign-in address it can''t be changed here to use a different email address sign up with that address and ask a workspace owner or admin to invite it preferences settings preferences holds search defaults such as rows per page your target markets and business preferences which shape suggestions your time zone and date format for dates across the app preferences never hide records from a search notifications settings notifications lets you choose the emails you receive email when low credit balance once a day while the workspace''s credits are below its alert level team changes when someone joins leaves or is removed a role changes or ownership moves credit purchases when a purchase is paid and the credits are added spending limits when the workspace or your own allowance reaches 80 or 100 of a monthly limit most of these go to owners and admins spending-limit emails also reach the member whose allowance it is sign-in links and invitations are always sent login security settings login security shows how you sign in and the devices signed in to your account with options to sign out other devices or everywhere see understanding account and data security yours versus the workspace''s your profile preferences and notification choices follow you into every workspace the workspace''s name members credits and policies belong to the workspace and are managed by its owner and admins add a profile photo and job title in shared lists and the pipeline teammates can see at a glance who owns which leads next step having trouble getting in see resetting your password and account access', 348, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-your-account-profile', 'ha_managing-your-account-profile', 'Managing Your Account Profile', 'Change your name, job title, phone and photo, set your preferences and notifications, and understand what''s yours versus the workspace''s.', 'Your account is yours, across every workspace you belong to. Your profile is how teammates see you, and your preferences shape how UAEGTM works for you.

## Profile

Open **Settings → Profile**, or your name in the top bar.

| Field | Notes |
|---|---|
| Name | How you appear to people in your workspaces |
| Job title | Optional |
| Phone | Optional, in international format such as +971 50 123 4567. Only you see it |
| Photo | PNG, JPEG or WebP, up to 1 MB. Without one, people see your initial |
| Email | Your sign-in address. It can''t be changed here |

To use a different email address, sign up with that address and ask a workspace owner or admin to invite it.

## Preferences

**Settings → Preferences** holds:

- Search defaults, such as rows per page.
- Your target markets and business preferences, which shape suggestions.
- Your time zone and date format for dates across the app.

Preferences never hide records from a search.

## Notifications

**Settings → Notifications** lets you choose the emails you receive:

| Email | When |
|---|---|
| Low credit balance | Once a day while the workspace''s credits are below its alert level |
| Team changes | When someone joins, leaves or is removed, a role changes or ownership moves |
| Credit purchases | When a purchase is paid and the credits are added |
| Spending limits | When the workspace, or your own allowance, reaches 80% or 100% of a monthly limit |

Most of these go to owners and admins; spending-limit emails also reach the member whose allowance it is. Sign-in links and invitations are always sent.

## Login & security

**Settings → Login & security** shows how you sign in and the devices signed in to your account, with options to sign out other devices or everywhere. See [Understanding Account and Data Security](/help/articles/understanding-account-and-data-security).

## Yours versus the workspace''s

Your profile, preferences and notification choices follow you into every workspace. The workspace''s name, members, credits and policies belong to the workspace and are managed by its owner and admins.

> [!TIP] Add a profile photo and job title. In shared lists and the Pipeline, teammates can see at a glance who owns which leads.

## Next step

Having trouble getting in? See [Resetting Your Password and Account Access](/help/articles/resetting-your-password-and-account-access).
', '{"slug":"managing-your-account-profile","categoryId":"hc_account-and-troubleshooting","tags":["profile","account","photo","preferences","notifications"],"related":["managing-workspace-settings","resetting-your-password-and-account-access","understanding-account-and-data-security"],"seoTitle":"Managing Your UAEGTM Account Profile | UAEGTM","metaDescription":"How to manage your UAEGTM profile: name, job title, phone and photo, plus your search preferences, time zone, date format and notification emails."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_resetting-your-password-and-account-access', 'resetting-your-password-and-account-access', 'hc_account-and-troubleshooting', 'Resetting Your Password and Account Access', 'UAEGTM has no passwords. How to get back into your account with a new sign-in link or Google, and what to do if you lost access to your email.', 'There''s no password to reset in UAEGTM. You sign in with a one-time link sent to your email, or with Google. If you''re locked out, you simply ask for a new link.

## Get a new sign-in link

:::steps
1. Open the sign-in page: choose Log in on uaegtm.com.
2. Enter your email: the address your account uses.
3. Choose Email me a sign-in link: and complete the quick bot check.
4. Open the newest email: the link works once and expires after 15 minutes.
:::

If you asked for several links, use the most recent one. Older links may already be used or expired.

## Use Google instead

If your account''s email is a Google account, choose **Continue with Google**. Google can only be used when Google has verified that email address. Both methods reach the same account.

## Signed out unexpectedly?

You stay signed in for up to 30 days without use. You might also have been signed out because:

- You, or someone with access to your account, chose **Sign out everywhere**.
- Your browser cleared its cookies.
- You''re using a different browser or device.

## Lost access to your email

Your sign-in address can''t be changed from inside the app, so access depends on your mailbox.

| Situation | What to do |
|---|---|
| You changed jobs | Sign up with your new address; ask the new workspace to invite it |
| Your company changed its email domain | Ask a workspace owner or admin to invite your new address, then contact support about the old account |
| Your mailbox is closed | Contact support from a working address and say which account and workspace |

> [!WARNING] UAEGTM will never ask you to send it a sign-in link or code. Never forward one to anyone, including someone claiming to be UAEGTM support.

## If you think someone else has access

Sign in, open **Settings → Login & security** and choose **Sign out everywhere**. Then secure your email account, because sign-in links go there. Tell support if you see activity you don''t recognise.

## Next step

See every sign-in message and its fix in [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues).
', 'UAEGTM team', 'published', 0, 0, 76, '["password","reset","account access","sign in link","google"]', '["troubleshooting-login-issues","creating-your-uaegtm-account","understanding-account-and-data-security"]', 'Resetting Your Password and Regaining Account Access | UAEGTM', 'UAEGTM doesn''t use passwords. Get back into your account with a new email sign-in link or Google, and what to do if you lost access to your work email.', 'resetting your password and account access uaegtm has no passwords how to get back into your account with a new sign-in link or google and what to do if you lost access to your email password reset account access sign in link google account troubleshooting there''s no password to reset in uaegtm you sign in with a one-time link sent to your email or with google if you''re locked out you simply ask for a new link get a new sign-in link open the sign-in page choose log in on uaegtm com enter your email the address your account uses choose email me a sign-in link and complete the quick bot check open the newest email the link works once and expires after 15 minutes if you asked for several links use the most recent one older links may already be used or expired use google instead if your account''s email is a google account choose continue with google google can only be used when google has verified that email address both methods reach the same account signed out unexpectedly you stay signed in for up to 30 days without use you might also have been signed out because you or someone with access to your account chose sign out everywhere your browser cleared its cookies you''re using a different browser or device lost access to your email your sign-in address can''t be changed from inside the app so access depends on your mailbox situation what to do you changed jobs sign up with your new address ask the new workspace to invite it your company changed its email domain ask a workspace owner or admin to invite your new address then contact support about the old account your mailbox is closed contact support from a working address and say which account and workspace uaegtm will never ask you to send it a sign-in link or code never forward one to anyone including someone claiming to be uaegtm support if you think someone else has access sign in open settings login security and choose sign out everywhere then secure your email account because sign-in links go there tell support if you see activity you don''t recognise next step see every sign-in message and its fix in troubleshooting login issues', 333, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_resetting-your-password-and-account-access', 'ha_resetting-your-password-and-account-access', 'Resetting Your Password and Account Access', 'UAEGTM has no passwords. How to get back into your account with a new sign-in link or Google, and what to do if you lost access to your email.', 'There''s no password to reset in UAEGTM. You sign in with a one-time link sent to your email, or with Google. If you''re locked out, you simply ask for a new link.

## Get a new sign-in link

:::steps
1. Open the sign-in page: choose Log in on uaegtm.com.
2. Enter your email: the address your account uses.
3. Choose Email me a sign-in link: and complete the quick bot check.
4. Open the newest email: the link works once and expires after 15 minutes.
:::

If you asked for several links, use the most recent one. Older links may already be used or expired.

## Use Google instead

If your account''s email is a Google account, choose **Continue with Google**. Google can only be used when Google has verified that email address. Both methods reach the same account.

## Signed out unexpectedly?

You stay signed in for up to 30 days without use. You might also have been signed out because:

- You, or someone with access to your account, chose **Sign out everywhere**.
- Your browser cleared its cookies.
- You''re using a different browser or device.

## Lost access to your email

Your sign-in address can''t be changed from inside the app, so access depends on your mailbox.

| Situation | What to do |
|---|---|
| You changed jobs | Sign up with your new address; ask the new workspace to invite it |
| Your company changed its email domain | Ask a workspace owner or admin to invite your new address, then contact support about the old account |
| Your mailbox is closed | Contact support from a working address and say which account and workspace |

> [!WARNING] UAEGTM will never ask you to send it a sign-in link or code. Never forward one to anyone, including someone claiming to be UAEGTM support.

## If you think someone else has access

Sign in, open **Settings → Login & security** and choose **Sign out everywhere**. Then secure your email account, because sign-in links go there. Tell support if you see activity you don''t recognise.

## Next step

See every sign-in message and its fix in [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues).
', '{"slug":"resetting-your-password-and-account-access","categoryId":"hc_account-and-troubleshooting","tags":["password","reset","account access","sign in link","google"],"related":["troubleshooting-login-issues","creating-your-uaegtm-account","understanding-account-and-data-security"],"seoTitle":"Resetting Your Password and Regaining Account Access | UAEGTM","metaDescription":"UAEGTM doesn''t use passwords. Get back into your account with a new email sign-in link or Google, and what to do if you lost access to your work email."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_troubleshooting-login-issues', 'troubleshooting-login-issues', 'hc_account-and-troubleshooting', 'Troubleshooting Login Issues', 'What each sign-in message means and how to fix it, from links that don''t arrive to expired links, bot checks, Google errors and closed sign-ups.', 'Most sign-in problems have a quick fix. Find the message you see below.

## The email didn''t arrive

- Check your spam or junk folder. Sign-in emails come from UAEGTM''s sending address.
- Check the address you typed.
- Wait a minute, then send a new link.
- Some company mail filters hold new senders: ask your IT team to allow UAEGTM''s emails.

## Messages and fixes

| Message | What it means | Fix |
|---|---|---|
| That sign-in link has expired or was already used | Links last 15 minutes and work once | Enter your email for a new link |
| We couldn''t confirm you''re human | The bot check didn''t finish | Wait for the check under the form, then try again |
| Too many attempts | Sign-in is rate limited | Wait a few minutes before trying again |
| Google hasn''t verified this email address | Google can''t vouch for the address | Use an email link instead |
| That sign-in method isn''t available right now | A method is switched off | Use the other method |
| Sign-in didn''t finish | The flow was interrupted | Start again from the sign-in page |
| This account can''t sign in right now | Access is limited for this account | If you were invited, use the invited address |
| Customer sign-in isn''t open yet | UAEGTM is preparing to launch | Wait for launch, or use an invitation if you have one |
| UAEGTM is down for maintenance | A short planned pause | Try again shortly |

## Invitation problems

- **The link doesn''t work**: invitations are valid for 7 days and work once. Ask for a new one.
- **"Use the address the invitation was sent to"**: sign in with exactly that email, not a personal Google account.

## The bot check keeps failing

The check runs in your browser. Try:

:::steps
1. Turn off extensions that block scripts for the page.
2. Allow cookies for UAEGTM.
3. Try a private window or another browser.
4. Switch networks if you''re on a strict company VPN.
:::

## You''re signed in but see an error

If you can sign in but a page says you can''t use the app, your workspace may be restricted, or access may be limited while UAEGTM launches. The message explains which.

> [!TIP] If you sign in often on one computer, Google sign-in is the fastest route: one click, no email to open.

## Still stuck?

Email {{contact|the contact address shown on uaegtm.com}} with the address you''re using, the time and the exact message. Never include a sign-in link.
', 'UAEGTM team', 'published', 0, 0, 77, '["login","sign in","link expired","google","troubleshooting"]', '["resetting-your-password-and-account-access","creating-your-uaegtm-account","contacting-uaegtm-support"]', 'Troubleshooting UAEGTM Login Issues | UAEGTM', 'Fix UAEGTM sign-in problems: links that don''t arrive, expired links, bot checks, Google sign-in errors, too many attempts and closed sign-ups.', 'troubleshooting login issues what each sign-in message means and how to fix it from links that don''t arrive to expired links bot checks google errors and closed sign-ups login sign in link expired google troubleshooting account troubleshooting most sign-in problems have a quick fix find the message you see below the email didn''t arrive check your spam or junk folder sign-in emails come from uaegtm''s sending address check the address you typed wait a minute then send a new link some company mail filters hold new senders ask your it team to allow uaegtm''s emails messages and fixes message what it means fix that sign-in link has expired or was already used links last 15 minutes and work once enter your email for a new link we couldn''t confirm you''re human the bot check didn''t finish wait for the check under the form then try again too many attempts sign-in is rate limited wait a few minutes before trying again google hasn''t verified this email address google can''t vouch for the address use an email link instead that sign-in method isn''t available right now a method is switched off use the other method sign-in didn''t finish the flow was interrupted start again from the sign-in page this account can''t sign in right now access is limited for this account if you were invited use the invited address customer sign-in isn''t open yet uaegtm is preparing to launch wait for launch or use an invitation if you have one uaegtm is down for maintenance a short planned pause try again shortly invitation problems the link doesn''t work invitations are valid for 7 days and work once ask for a new one use the address the invitation was sent to sign in with exactly that email not a personal google account the bot check keeps failing the check runs in your browser try turn off extensions that block scripts for the page allow cookies for uaegtm try a private window or another browser switch networks if you''re on a strict company vpn you''re signed in but see an error if you can sign in but a page says you can''t use the app your workspace may be restricted or access may be limited while uaegtm launches the message explains which if you sign in often on one computer google sign-in is the fastest route one click no email to open still stuck email hello uaegtm com with the address you''re using the time and the exact message never include a sign-in link', 382, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_troubleshooting-login-issues', 'ha_troubleshooting-login-issues', 'Troubleshooting Login Issues', 'What each sign-in message means and how to fix it, from links that don''t arrive to expired links, bot checks, Google errors and closed sign-ups.', 'Most sign-in problems have a quick fix. Find the message you see below.

## The email didn''t arrive

- Check your spam or junk folder. Sign-in emails come from UAEGTM''s sending address.
- Check the address you typed.
- Wait a minute, then send a new link.
- Some company mail filters hold new senders: ask your IT team to allow UAEGTM''s emails.

## Messages and fixes

| Message | What it means | Fix |
|---|---|---|
| That sign-in link has expired or was already used | Links last 15 minutes and work once | Enter your email for a new link |
| We couldn''t confirm you''re human | The bot check didn''t finish | Wait for the check under the form, then try again |
| Too many attempts | Sign-in is rate limited | Wait a few minutes before trying again |
| Google hasn''t verified this email address | Google can''t vouch for the address | Use an email link instead |
| That sign-in method isn''t available right now | A method is switched off | Use the other method |
| Sign-in didn''t finish | The flow was interrupted | Start again from the sign-in page |
| This account can''t sign in right now | Access is limited for this account | If you were invited, use the invited address |
| Customer sign-in isn''t open yet | UAEGTM is preparing to launch | Wait for launch, or use an invitation if you have one |
| UAEGTM is down for maintenance | A short planned pause | Try again shortly |

## Invitation problems

- **The link doesn''t work**: invitations are valid for 7 days and work once. Ask for a new one.
- **"Use the address the invitation was sent to"**: sign in with exactly that email, not a personal Google account.

## The bot check keeps failing

The check runs in your browser. Try:

:::steps
1. Turn off extensions that block scripts for the page.
2. Allow cookies for UAEGTM.
3. Try a private window or another browser.
4. Switch networks if you''re on a strict company VPN.
:::

## You''re signed in but see an error

If you can sign in but a page says you can''t use the app, your workspace may be restricted, or access may be limited while UAEGTM launches. The message explains which.

> [!TIP] If you sign in often on one computer, Google sign-in is the fastest route: one click, no email to open.

## Still stuck?

Email {{contact|the contact address shown on uaegtm.com}} with the address you''re using, the time and the exact message. Never include a sign-in link.
', '{"slug":"troubleshooting-login-issues","categoryId":"hc_account-and-troubleshooting","tags":["login","sign in","link expired","google","troubleshooting"],"related":["resetting-your-password-and-account-access","creating-your-uaegtm-account","contacting-uaegtm-support"],"seoTitle":"Troubleshooting UAEGTM Login Issues | UAEGTM","metaDescription":"Fix UAEGTM sign-in problems: links that don''t arrive, expired links, bot checks, Google sign-in errors, too many attempts and closed sign-ups."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_troubleshooting-search-problems', 'troubleshooting-search-problems', 'hc_account-and-troubleshooting', 'Troubleshooting Search Problems', 'Fix searches that return nothing, too much or the wrong records: typed filters, ranges, counts, sorting limits and missing records.', 'When a search doesn''t return what you expect, the cause is almost always a filter behaving exactly as designed. Work through the case that matches.

## No results

| Likely cause | Fix |
|---|---|
| A typed filter didn''t match a known value | In People, Industry, Location and Technologies must match UAEGTM''s values exactly. Pick from the suggestions |
| A range filter excluded records without the figure | Remove Employees, Revenue, Founded or Rating & reviews and compare |
| Too many Has channels | Remove channels one at a time |
| Has and Doesn''t have together exclude everything | Loosen one side |
| An area is too narrow | Search the emirate instead; some businesses are placed only at emirate level |

> [!TIP] Check the counts beside each filter value. They show how many records each choice leaves, so you can see which filter empties the result.

## Too many results

Add the filters that describe your target: category or industry, emirate, size, and Has for the channels you''ll use. Broad searches show an "about" count; narrower ones are counted exactly.

## The count says "about" or "at least"

That''s deliberate. "About" is an estimate from a sample; "at least" is a lower bound. Add filters for an exact count.

## "Sorting … works when a search has … results or fewer"

Some sorts are only available for smaller results. Add filters, or sort by name.

## A record I expected is missing

- It''s in a different category, industry or place than you chose.
- A range filter excluded it because the figure isn''t on file.
- It was removed for privacy or isn''t published.

## Fewer rows than the count

Occasionally a page shows fewer rows than expected because a record removed for privacy was withheld after the search ran. It''s never charged and doesn''t affect other records.

## Habibi set the wrong filters

Read the applied filters and anything listed as **Not applied**, then adjust them in the filter panel. Habibi can only use values UAEGTM has.

## The search is slow or shows an error

:::steps
1. Wait a moment and try again: searches have a short rate limit per workspace.
2. Reduce very broad keyword searches.
3. Refresh the page.
4. If it continues, contact support with the search''s address from your browser.
:::

## Next step

For credits and payments, see [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
', 'UAEGTM team', 'published', 0, 0, 78, '["search problems","no results","filters","counts","troubleshooting"]', '["how-uaegtm-search-works","using-business-information-filters","understanding-data-availability-and-limitations"]', 'Troubleshooting UAEGTM Search Problems | UAEGTM', 'Fix UAEGTM searches that return no results, too many results or unexpected records: typed filters, range filters, labelled counts and sorting limits.', 'troubleshooting search problems fix searches that return nothing too much or the wrong records typed filters ranges counts sorting limits and missing records search problems no results filters counts troubleshooting account troubleshooting when a search doesn''t return what you expect the cause is almost always a filter behaving exactly as designed work through the case that matches no results likely cause fix a typed filter didn''t match a known value in people industry location and technologies must match uaegtm''s values exactly pick from the suggestions a range filter excluded records without the figure remove employees revenue founded or rating reviews and compare too many has channels remove channels one at a time has and doesn''t have together exclude everything loosen one side an area is too narrow search the emirate instead some businesses are placed only at emirate level check the counts beside each filter value they show how many records each choice leaves so you can see which filter empties the result too many results add the filters that describe your target category or industry emirate size and has for the channels you''ll use broad searches show an about count narrower ones are counted exactly the count says about or at least that''s deliberate about is an estimate from a sample at least is a lower bound add filters for an exact count sorting works when a search has results or fewer some sorts are only available for smaller results add filters or sort by name a record i expected is missing it''s in a different category industry or place than you chose a range filter excluded it because the figure isn''t on file it was removed for privacy or isn''t published fewer rows than the count occasionally a page shows fewer rows than expected because a record removed for privacy was withheld after the search ran it''s never charged and doesn''t affect other records habibi set the wrong filters read the applied filters and anything listed as not applied then adjust them in the filter panel habibi can only use values uaegtm has the search is slow or shows an error wait a moment and try again searches have a short rate limit per workspace reduce very broad keyword searches refresh the page if it continues contact support with the search''s address from your browser next step for credits and payments see troubleshooting credit and payment issues', 367, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_troubleshooting-search-problems', 'ha_troubleshooting-search-problems', 'Troubleshooting Search Problems', 'Fix searches that return nothing, too much or the wrong records: typed filters, ranges, counts, sorting limits and missing records.', 'When a search doesn''t return what you expect, the cause is almost always a filter behaving exactly as designed. Work through the case that matches.

## No results

| Likely cause | Fix |
|---|---|
| A typed filter didn''t match a known value | In People, Industry, Location and Technologies must match UAEGTM''s values exactly. Pick from the suggestions |
| A range filter excluded records without the figure | Remove Employees, Revenue, Founded or Rating & reviews and compare |
| Too many Has channels | Remove channels one at a time |
| Has and Doesn''t have together exclude everything | Loosen one side |
| An area is too narrow | Search the emirate instead; some businesses are placed only at emirate level |

> [!TIP] Check the counts beside each filter value. They show how many records each choice leaves, so you can see which filter empties the result.

## Too many results

Add the filters that describe your target: category or industry, emirate, size, and Has for the channels you''ll use. Broad searches show an "about" count; narrower ones are counted exactly.

## The count says "about" or "at least"

That''s deliberate. "About" is an estimate from a sample; "at least" is a lower bound. Add filters for an exact count.

## "Sorting … works when a search has … results or fewer"

Some sorts are only available for smaller results. Add filters, or sort by name.

## A record I expected is missing

- It''s in a different category, industry or place than you chose.
- A range filter excluded it because the figure isn''t on file.
- It was removed for privacy or isn''t published.

## Fewer rows than the count

Occasionally a page shows fewer rows than expected because a record removed for privacy was withheld after the search ran. It''s never charged and doesn''t affect other records.

## Habibi set the wrong filters

Read the applied filters and anything listed as **Not applied**, then adjust them in the filter panel. Habibi can only use values UAEGTM has.

## The search is slow or shows an error

:::steps
1. Wait a moment and try again: searches have a short rate limit per workspace.
2. Reduce very broad keyword searches.
3. Refresh the page.
4. If it continues, contact support with the search''s address from your browser.
:::

## Next step

For credits and payments, see [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
', '{"slug":"troubleshooting-search-problems","categoryId":"hc_account-and-troubleshooting","tags":["search problems","no results","filters","counts","troubleshooting"],"related":["how-uaegtm-search-works","using-business-information-filters","understanding-data-availability-and-limitations"],"seoTitle":"Troubleshooting UAEGTM Search Problems | UAEGTM","metaDescription":"Fix UAEGTM searches that return no results, too many results or unexpected records: typed filters, range filters, labelled counts and sorting limits."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_troubleshooting-credit-and-payment-issues', 'troubleshooting-credit-and-payment-issues', 'hc_account-and-troubleshooting', 'Troubleshooting Credit and Payment Issues', 'Fix refused reveals and exports, missing credits, pending payments and unexpected balances, with the reason behind each message.', 'When a reveal, export or purchase doesn''t go as expected, UAEGTM shows a message explaining why. Nothing is charged for a refused action.

## A reveal or export was refused

| Reason | Fix |
|---|---|
| Not enough credits | Ask the owner to buy a package |
| The workspace monthly limit is reached | The owner can raise it, or wait for the next UAE month |
| Your own allowance is reached or paused | Ask the owner to change it in Spending limits |
| Only owners and admins can reveal or export | A security policy; ask an owner or admin |
| The quote changed | A price or the records changed; review the new quote and confirm |
| The workspace is restricted | Reveals, exports and purchases are paused; the owner sees why |
| The email didn''t pass the check | Not revealed and not charged |

## The balance looks wrong

:::steps
1. Check the workspace: credits belong to the workspace you''re in.
2. Check reserved credits: a running export holds credits until it finishes.
3. Check expiry: Credits & usage lists credits that expired or expire soon.
4. Check Team usage: every charge is listed with who made it.
:::

## I was charged twice

Revealing an unlocked detail, re-downloading an export within 7 days and retrying a confirmed action are all free, so a true double charge is very unlikely. Check Team usage''s credit activity; if you see two charges for one action, contact support with the times.

## Credits from a purchase are missing

- The payment may still be awaiting confirmation. Refresh Billing after a minute.
- You may be in a different workspace from the one that bought them.
- If Billing shows the purchase as paid and the credits are missing, contact support straight away. Don''t pay again.

## A payment failed

Nothing was charged. Try again on the checkout page, or try another payment method. If your bank declined it, ask them why.

## Trial credits disappeared

Trial credits expire when the trial ends. Anything you revealed during the trial stays revealed.

> [!NOTE] While UAEGTM prepares to launch, payments run in test mode and no real card is charged.

## Still stuck?

Open a support request with the **Credits or billing** topic, including the time and the message you saw. See [Contacting UAEGTM Support](/help/articles/contacting-uaegtm-support).
', 'UAEGTM team', 'published', 0, 0, 79, '["credits","payment","refused","balance","troubleshooting"]', '["payment-refunds-and-billing-questions","understanding-workspace-spending-limits","what-are-uaegtm-credits"]', 'Troubleshooting UAEGTM Credit and Payment Issues | UAEGTM', 'Fix UAEGTM credit and payment problems: refused reveals, spending limits, quote changes, missing credits, pending payments and unexpected balances.', 'troubleshooting credit and payment issues fix refused reveals and exports missing credits pending payments and unexpected balances with the reason behind each message credits payment refused balance troubleshooting account troubleshooting when a reveal export or purchase doesn''t go as expected uaegtm shows a message explaining why nothing is charged for a refused action a reveal or export was refused reason fix not enough credits ask the owner to buy a package the workspace monthly limit is reached the owner can raise it or wait for the next uae month your own allowance is reached or paused ask the owner to change it in spending limits only owners and admins can reveal or export a security policy ask an owner or admin the quote changed a price or the records changed review the new quote and confirm the workspace is restricted reveals exports and purchases are paused the owner sees why the email didn''t pass the check not revealed and not charged the balance looks wrong check the workspace credits belong to the workspace you''re in check reserved credits a running export holds credits until it finishes check expiry credits usage lists credits that expired or expire soon check team usage every charge is listed with who made it i was charged twice revealing an unlocked detail re-downloading an export within 7 days and retrying a confirmed action are all free so a true double charge is very unlikely check team usage''s credit activity if you see two charges for one action contact support with the times credits from a purchase are missing the payment may still be awaiting confirmation refresh billing after a minute you may be in a different workspace from the one that bought them if billing shows the purchase as paid and the credits are missing contact support straight away don''t pay again a payment failed nothing was charged try again on the checkout page or try another payment method if your bank declined it ask them why trial credits disappeared trial credits expire when the trial ends anything you revealed during the trial stays revealed while uaegtm prepares to launch payments run in test mode and no real card is charged still stuck open a support request with the credits or billing topic including the time and the message you saw see contacting uaegtm support', 359, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_troubleshooting-credit-and-payment-issues', 'ha_troubleshooting-credit-and-payment-issues', 'Troubleshooting Credit and Payment Issues', 'Fix refused reveals and exports, missing credits, pending payments and unexpected balances, with the reason behind each message.', 'When a reveal, export or purchase doesn''t go as expected, UAEGTM shows a message explaining why. Nothing is charged for a refused action.

## A reveal or export was refused

| Reason | Fix |
|---|---|
| Not enough credits | Ask the owner to buy a package |
| The workspace monthly limit is reached | The owner can raise it, or wait for the next UAE month |
| Your own allowance is reached or paused | Ask the owner to change it in Spending limits |
| Only owners and admins can reveal or export | A security policy; ask an owner or admin |
| The quote changed | A price or the records changed; review the new quote and confirm |
| The workspace is restricted | Reveals, exports and purchases are paused; the owner sees why |
| The email didn''t pass the check | Not revealed and not charged |

## The balance looks wrong

:::steps
1. Check the workspace: credits belong to the workspace you''re in.
2. Check reserved credits: a running export holds credits until it finishes.
3. Check expiry: Credits & usage lists credits that expired or expire soon.
4. Check Team usage: every charge is listed with who made it.
:::

## I was charged twice

Revealing an unlocked detail, re-downloading an export within 7 days and retrying a confirmed action are all free, so a true double charge is very unlikely. Check Team usage''s credit activity; if you see two charges for one action, contact support with the times.

## Credits from a purchase are missing

- The payment may still be awaiting confirmation. Refresh Billing after a minute.
- You may be in a different workspace from the one that bought them.
- If Billing shows the purchase as paid and the credits are missing, contact support straight away. Don''t pay again.

## A payment failed

Nothing was charged. Try again on the checkout page, or try another payment method. If your bank declined it, ask them why.

## Trial credits disappeared

Trial credits expire when the trial ends. Anything you revealed during the trial stays revealed.

> [!NOTE] While UAEGTM prepares to launch, payments run in test mode and no real card is charged.

## Still stuck?

Open a support request with the **Credits or billing** topic, including the time and the message you saw. See [Contacting UAEGTM Support](/help/articles/contacting-uaegtm-support).
', '{"slug":"troubleshooting-credit-and-payment-issues","categoryId":"hc_account-and-troubleshooting","tags":["credits","payment","refused","balance","troubleshooting"],"related":["payment-refunds-and-billing-questions","understanding-workspace-spending-limits","what-are-uaegtm-credits"],"seoTitle":"Troubleshooting UAEGTM Credit and Payment Issues | UAEGTM","metaDescription":"Fix UAEGTM credit and payment problems: refused reveals, spending limits, quote changes, missing credits, pending payments and unexpected balances."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_contacting-uaegtm-support', 'contacting-uaegtm-support', 'hc_account-and-troubleshooting', 'Contacting UAEGTM Support', 'How to open a support request in the app, what to include, how replies work, attachments, and how to reach the team by email.', 'When the Help Center doesn''t answer your question, the UAEGTM team will. There are two ways to reach us.

## Open a support request in the app

Best for anything about your workspace, because it''s linked to your account.

:::steps
1. Open Support in the sidebar.
2. Choose a topic: General question, Data or search results, Credits or billing, Something isn''t working, Account or team, Privacy or data removal, or Something else.
3. Describe the problem: what you did, what you expected and what happened.
4. Attach files if they help: up to 5 files, each up to 10 MB, such as a screenshot.
5. Send: the request appears in your list with its status.
:::

## What to include

| Include | Why |
|---|---|
| The page or search | So we can reproduce it |
| The exact message | It tells us which rule applied |
| The time it happened | So we can find it in the logs |
| What you expected | So we know what "fixed" means |

> [!WARNING] Never send contact details you revealed, sign-in links or payment card numbers in a request. We don''t need them, and they don''t belong in a message.

## How replies work

We reply in the request. You get an email with a link when there''s an answer; the email itself doesn''t contain the message. A request''s status shows where it is:

| Status | Meaning |
|---|---|
| Open | With the UAEGTM team |
| Waiting on customer | We need something from you |
| Resolved | Done; reply to reopen it |

## Who sees your requests

You see your own requests. Owners and admins can see every request in the workspace. Internal notes the team makes are never shown to customers.

## Email

If you can''t sign in, or you''re not a customer, email {{contact|the contact address shown on uaegtm.com}}. The same address handles privacy and data removal requests.

## Before you write

Many answers are already here:

- Sign-in: [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues).
- Searches: [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems).
- Credits and payments: [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
- Removal: [How to Request Data Removal](/help/articles/how-to-request-data-removal).
', 'UAEGTM team', 'published', 1, 0, 80, '["support","contact","help","request","email"]', '["troubleshooting-login-issues","troubleshooting-search-problems","how-to-request-data-removal"]', 'Contacting UAEGTM Support: Requests and Email | UAEGTM', 'How to contact UAEGTM support: open a request in the app, choose a topic, attach files, follow replies, or email the team for sign-in and privacy questions.', 'contacting uaegtm support how to open a support request in the app what to include how replies work attachments and how to reach the team by email support contact help request email account troubleshooting when the help center doesn''t answer your question the uaegtm team will there are two ways to reach us open a support request in the app best for anything about your workspace because it''s linked to your account open support in the sidebar choose a topic general question data or search results credits or billing something isn''t working account or team privacy or data removal or something else describe the problem what you did what you expected and what happened attach files if they help up to 5 files each up to 10 mb such as a screenshot send the request appears in your list with its status what to include include why the page or search so we can reproduce it the exact message it tells us which rule applied the time it happened so we can find it in the logs what you expected so we know what fixed means never send contact details you revealed sign-in links or payment card numbers in a request we don''t need them and they don''t belong in a message how replies work we reply in the request you get an email with a link when there''s an answer the email itself doesn''t contain the message a request''s status shows where it is status meaning open with the uaegtm team waiting on customer we need something from you resolved done reply to reopen it who sees your requests you see your own requests owners and admins can see every request in the workspace internal notes the team makes are never shown to customers email if you can''t sign in or you''re not a customer email hello uaegtm com the same address handles privacy and data removal requests before you write many answers are already here sign-in troubleshooting login issues searches troubleshooting search problems credits and payments troubleshooting credit and payment issues removal how to request data removal', 314, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_contacting-uaegtm-support', 'ha_contacting-uaegtm-support', 'Contacting UAEGTM Support', 'How to open a support request in the app, what to include, how replies work, attachments, and how to reach the team by email.', 'When the Help Center doesn''t answer your question, the UAEGTM team will. There are two ways to reach us.

## Open a support request in the app

Best for anything about your workspace, because it''s linked to your account.

:::steps
1. Open Support in the sidebar.
2. Choose a topic: General question, Data or search results, Credits or billing, Something isn''t working, Account or team, Privacy or data removal, or Something else.
3. Describe the problem: what you did, what you expected and what happened.
4. Attach files if they help: up to 5 files, each up to 10 MB, such as a screenshot.
5. Send: the request appears in your list with its status.
:::

## What to include

| Include | Why |
|---|---|
| The page or search | So we can reproduce it |
| The exact message | It tells us which rule applied |
| The time it happened | So we can find it in the logs |
| What you expected | So we know what "fixed" means |

> [!WARNING] Never send contact details you revealed, sign-in links or payment card numbers in a request. We don''t need them, and they don''t belong in a message.

## How replies work

We reply in the request. You get an email with a link when there''s an answer; the email itself doesn''t contain the message. A request''s status shows where it is:

| Status | Meaning |
|---|---|
| Open | With the UAEGTM team |
| Waiting on customer | We need something from you |
| Resolved | Done; reply to reopen it |

## Who sees your requests

You see your own requests. Owners and admins can see every request in the workspace. Internal notes the team makes are never shown to customers.

## Email

If you can''t sign in, or you''re not a customer, email {{contact|the contact address shown on uaegtm.com}}. The same address handles privacy and data removal requests.

## Before you write

Many answers are already here:

- Sign-in: [Troubleshooting Login Issues](/help/articles/troubleshooting-login-issues).
- Searches: [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems).
- Credits and payments: [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
- Removal: [How to Request Data Removal](/help/articles/how-to-request-data-removal).
', '{"slug":"contacting-uaegtm-support","categoryId":"hc_account-and-troubleshooting","tags":["support","contact","help","request","email"],"related":["troubleshooting-login-issues","troubleshooting-search-problems","how-to-request-data-removal"],"seoTitle":"Contacting UAEGTM Support: Requests and Email | UAEGTM","metaDescription":"How to contact UAEGTM support: open a request in the app, choose a topic, attach files, follow replies, or email the team for sign-in and privacy questions."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');
