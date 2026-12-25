-- Help Center starter articles 41-60 (founder brief, 2026-12-25). GENERATED from content/help by
-- scripts/help/seed-sql.ts; content.test.ts checks it still matches. Later edits happen in Admin → Help Center.
-- Rollback: DELETE FROM help_revisions/help_articles WHERE id LIKE 'hr_%'/'ha_%' for these slugs.

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-credit-expiry', 'understanding-credit-expiry', 'hc_pricing-credits-and-payments', 'Understanding Credit Expiry', 'When purchased, trial and promotional credits expire, how to see what''s expiring, the spending order, and what happens to expired credits.', 'Every batch of credits your workspace receives carries its own expiry rule. UAEGTM keeps track of each batch separately, so a new purchase never shortens the life of credits you already have.

## The rules by source

| Credits from | Expiry |
|---|---|
| A package you buy | Purchased credits {{validity|follow the expiry rule shown on the Pricing page}} |
| The free trial | When the trial ends |
| A promotion | The date set for that promotion |

The [Pricing page](/pricing) always shows the current rule for purchased credits.

## Seeing what''s expiring

Open **Credits & usage**. It shows:

- The available balance and any credits held for running jobs.
- **Credits that expire in the next 60 days**, with dates.
- Each batch you''ve received, with its expiry date.

Owners and admins can also choose to receive low-balance notifications by email, and the owner can post them to Slack.

## The spending order

When you reveal or export, UAEGTM spends credits that expire soonest first, then credits with no expiry, then the oldest. You never have to choose, and you lose as little as possible to expiry.

## What happens at expiry

Unused credits in a batch that reaches its expiry date are removed from the balance. Nothing else changes:

- Details you revealed stay revealed for your workspace.
- Lists, saved searches, exports and research stay.
- Other batches keep their own dates.

## Expiry and spending limits

Spending limits count credits spent in a month; they don''t change expiry. If your owner''s monthly limit stops you spending, credits nearing expiry can still expire. Owners can check the 60-day view and adjust limits if needed.

## Planning ahead

:::steps
1. Check the 60-day view on Credits & usage once a month.
2. Prioritise reveals for lists you''ll work soon.
3. Buy in packages that match your real usage over the validity period.
:::

## Questions about a specific batch

If a date looks wrong, contact support with the purchase date. The UAEGTM team can see the batch history and explain it.

## Next step

See [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works) for how purchases are billed.
', 'UAEGTM team', 'published', 0, 0, 41, '["credit expiry","validity","trial","promotional credits","balance"]', '["what-are-uaegtm-credits","how-the-free-trial-works","purchasing-credit-packages"]', 'Understanding UAEGTM Credit Expiry and Validity | UAEGTM', 'When UAEGTM credits expire: purchased, trial and promotional credits, how to see what''s expiring soon, the spending order and what expiry does.', 'understanding credit expiry when purchased trial and promotional credits expire how to see what''s expiring the spending order and what happens to expired credits credit expiry validity trial promotional credits balance pricing credits payments every batch of credits your workspace receives carries its own expiry rule uaegtm keeps track of each batch separately so a new purchase never shortens the life of credits you already have the rules by source credits from expiry a package you buy purchased credits expire 12 months after purchase the free trial when the trial ends a promotion the date set for that promotion the pricing page always shows the current rule for purchased credits seeing what''s expiring open credits usage it shows the available balance and any credits held for running jobs credits that expire in the next 60 days with dates each batch you''ve received with its expiry date owners and admins can also choose to receive low-balance notifications by email and the owner can post them to slack the spending order when you reveal or export uaegtm spends credits that expire soonest first then credits with no expiry then the oldest you never have to choose and you lose as little as possible to expiry what happens at expiry unused credits in a batch that reaches its expiry date are removed from the balance nothing else changes details you revealed stay revealed for your workspace lists saved searches exports and research stay other batches keep their own dates expiry and spending limits spending limits count credits spent in a month they don''t change expiry if your owner''s monthly limit stops you spending credits nearing expiry can still expire owners can check the 60-day view and adjust limits if needed planning ahead check the 60-day view on credits usage once a month prioritise reveals for lists you''ll work soon buy in packages that match your real usage over the validity period questions about a specific batch if a date looks wrong contact support with the purchase date the uaegtm team can see the batch history and explain it next step see how pay-as-you-go billing works for how purchases are billed', 323, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-credit-expiry', 'ha_understanding-credit-expiry', 'Understanding Credit Expiry', 'When purchased, trial and promotional credits expire, how to see what''s expiring, the spending order, and what happens to expired credits.', 'Every batch of credits your workspace receives carries its own expiry rule. UAEGTM keeps track of each batch separately, so a new purchase never shortens the life of credits you already have.

## The rules by source

| Credits from | Expiry |
|---|---|
| A package you buy | Purchased credits {{validity|follow the expiry rule shown on the Pricing page}} |
| The free trial | When the trial ends |
| A promotion | The date set for that promotion |

The [Pricing page](/pricing) always shows the current rule for purchased credits.

## Seeing what''s expiring

Open **Credits & usage**. It shows:

- The available balance and any credits held for running jobs.
- **Credits that expire in the next 60 days**, with dates.
- Each batch you''ve received, with its expiry date.

Owners and admins can also choose to receive low-balance notifications by email, and the owner can post them to Slack.

## The spending order

When you reveal or export, UAEGTM spends credits that expire soonest first, then credits with no expiry, then the oldest. You never have to choose, and you lose as little as possible to expiry.

## What happens at expiry

Unused credits in a batch that reaches its expiry date are removed from the balance. Nothing else changes:

- Details you revealed stay revealed for your workspace.
- Lists, saved searches, exports and research stay.
- Other batches keep their own dates.

## Expiry and spending limits

Spending limits count credits spent in a month; they don''t change expiry. If your owner''s monthly limit stops you spending, credits nearing expiry can still expire. Owners can check the 60-day view and adjust limits if needed.

## Planning ahead

:::steps
1. Check the 60-day view on Credits & usage once a month.
2. Prioritise reveals for lists you''ll work soon.
3. Buy in packages that match your real usage over the validity period.
:::

## Questions about a specific batch

If a date looks wrong, contact support with the purchase date. The UAEGTM team can see the batch history and explain it.

## Next step

See [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works) for how purchases are billed.
', '{"slug":"understanding-credit-expiry","categoryId":"hc_pricing-credits-and-payments","tags":["credit expiry","validity","trial","promotional credits","balance"],"related":["what-are-uaegtm-credits","how-the-free-trial-works","purchasing-credit-packages"],"seoTitle":"Understanding UAEGTM Credit Expiry and Validity | UAEGTM","metaDescription":"When UAEGTM credits expire: purchased, trial and promotional credits, how to see what''s expiring soon, the spending order and what expiry does."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-pay-as-you-go-billing-works', 'how-pay-as-you-go-billing-works', 'hc_pricing-credits-and-payments', 'How Pay-As-You-Go Billing Works', 'UAEGTM bills one-time credit purchases only: no subscription, no renewal, no card on file for automatic charges. Here''s how it works end to end.', 'UAEGTM is pay as you go. You buy credits when you need them, in one-time packages, and nothing renews on its own.

## The model in one table

| | UAEGTM |
|---|---|
| Subscription | None |
| Recurring charges | None |
| What you pay for | Credit packages, once each time you buy |
| What credits pay for | Revealing and exporting contact details |
| What''s free | Searching, profiles, lists, Habibi, re-downloads within 7 days |
| Who pays | The workspace owner |

## How a purchase is billed

:::steps
1. The owner chooses a package: on the Pricing page or in Settings, then Billing.
2. Payment happens on the provider''s page: UAEGTM''s payment provider handles the card details on its secure checkout. UAEGTM never sees or stores them.
3. The payment is confirmed: UAEGTM adds the credits to the workspace once the provider confirms the payment.
4. A receipt is emailed: receipts come from the payment provider.
:::

Each purchase is recorded once. A repeated or refreshed checkout is recognised as the same order, so credits are never granted twice and you''re never charged twice for one order.

## Nothing to cancel

Because there''s no subscription, there''s nothing to cancel. If you stop buying, your workspace keeps working: you can search, use lists and see what you''ve already revealed. You just can''t reveal or export new contact details once the balance runs out.

## The balance is shared

All credits go to the workspace, and members spend from the same balance. The owner can set a monthly limit for the workspace and limits for each member, so spending stays predictable. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Prices

Packages and the cost of each reveal are set by UAEGTM and shown on the [Pricing page](/pricing). The current packages:

{{packs|The current packages and prices are on the Pricing page.}}

> [!NOTE] While UAEGTM prepares to launch, payments run in test mode: test prices only, and no real card is charged.

## Purchase history

**Settings → Billing** lists every purchase for the workspace with its status. A purchase shows as awaiting payment until the provider confirms it.

## Next step

Questions about receipts or refunds? See [Payment, Refunds and Billing Questions](/help/articles/payment-refunds-and-billing-questions).
', 'UAEGTM team', 'published', 1, 0, 42, '["pay as you go","billing","one-time payment","no subscription","receipts"]', '["purchasing-credit-packages","understanding-uaegtm-pricing","payment-refunds-and-billing-questions"]', 'How Pay-As-You-Go Billing Works at UAEGTM | UAEGTM', 'UAEGTM bills one-time credit purchases only: no subscription, no automatic renewal and no recurring charges. How purchases, receipts and balances work.', 'how pay-as-you-go billing works uaegtm bills one-time credit purchases only no subscription no renewal no card on file for automatic charges here''s how it works end to end pay as you go billing one-time payment no subscription receipts pricing credits payments uaegtm is pay as you go you buy credits when you need them in one-time packages and nothing renews on its own the model in one table uaegtm subscription none recurring charges none what you pay for credit packages once each time you buy what credits pay for revealing and exporting contact details what''s free searching profiles lists habibi re-downloads within 7 days who pays the workspace owner how a purchase is billed the owner chooses a package on the pricing page or in settings then billing payment happens on the provider''s page uaegtm''s payment provider handles the card details on its secure checkout uaegtm never sees or stores them the payment is confirmed uaegtm adds the credits to the workspace once the provider confirms the payment a receipt is emailed receipts come from the payment provider each purchase is recorded once a repeated or refreshed checkout is recognised as the same order so credits are never granted twice and you''re never charged twice for one order nothing to cancel because there''s no subscription there''s nothing to cancel if you stop buying your workspace keeps working you can search use lists and see what you''ve already revealed you just can''t reveal or export new contact details once the balance runs out the balance is shared all credits go to the workspace and members spend from the same balance the owner can set a monthly limit for the workspace and limits for each member so spending stays predictable see understanding workspace spending limits prices packages and the cost of each reveal are set by uaegtm and shown on the pricing page the current packages package credits price per 1 000 credits starter 2 000 aed 99 aed 49 50 while uaegtm prepares to launch payments run in test mode test prices only and no real card is charged purchase history settings billing lists every purchase for the workspace with its status a purchase shows as awaiting payment until the provider confirms it next step questions about receipts or refunds see payment refunds and billing questions', 341, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-pay-as-you-go-billing-works', 'ha_how-pay-as-you-go-billing-works', 'How Pay-As-You-Go Billing Works', 'UAEGTM bills one-time credit purchases only: no subscription, no renewal, no card on file for automatic charges. Here''s how it works end to end.', 'UAEGTM is pay as you go. You buy credits when you need them, in one-time packages, and nothing renews on its own.

## The model in one table

| | UAEGTM |
|---|---|
| Subscription | None |
| Recurring charges | None |
| What you pay for | Credit packages, once each time you buy |
| What credits pay for | Revealing and exporting contact details |
| What''s free | Searching, profiles, lists, Habibi, re-downloads within 7 days |
| Who pays | The workspace owner |

## How a purchase is billed

:::steps
1. The owner chooses a package: on the Pricing page or in Settings, then Billing.
2. Payment happens on the provider''s page: UAEGTM''s payment provider handles the card details on its secure checkout. UAEGTM never sees or stores them.
3. The payment is confirmed: UAEGTM adds the credits to the workspace once the provider confirms the payment.
4. A receipt is emailed: receipts come from the payment provider.
:::

Each purchase is recorded once. A repeated or refreshed checkout is recognised as the same order, so credits are never granted twice and you''re never charged twice for one order.

## Nothing to cancel

Because there''s no subscription, there''s nothing to cancel. If you stop buying, your workspace keeps working: you can search, use lists and see what you''ve already revealed. You just can''t reveal or export new contact details once the balance runs out.

## The balance is shared

All credits go to the workspace, and members spend from the same balance. The owner can set a monthly limit for the workspace and limits for each member, so spending stays predictable. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Prices

Packages and the cost of each reveal are set by UAEGTM and shown on the [Pricing page](/pricing). The current packages:

{{packs|The current packages and prices are on the Pricing page.}}

> [!NOTE] While UAEGTM prepares to launch, payments run in test mode: test prices only, and no real card is charged.

## Purchase history

**Settings → Billing** lists every purchase for the workspace with its status. A purchase shows as awaiting payment until the provider confirms it.

## Next step

Questions about receipts or refunds? See [Payment, Refunds and Billing Questions](/help/articles/payment-refunds-and-billing-questions).
', '{"slug":"how-pay-as-you-go-billing-works","categoryId":"hc_pricing-credits-and-payments","tags":["pay as you go","billing","one-time payment","no subscription","receipts"],"related":["purchasing-credit-packages","understanding-uaegtm-pricing","payment-refunds-and-billing-questions"],"seoTitle":"How Pay-As-You-Go Billing Works at UAEGTM | UAEGTM","metaDescription":"UAEGTM bills one-time credit purchases only: no subscription, no automatic renewal and no recurring charges. How purchases, receipts and balances work."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_payment-refunds-and-billing-questions', 'payment-refunds-and-billing-questions', 'hc_pricing-credits-and-payments', 'Payment, Refunds and Billing Questions', 'Answers about paying for credits, receipts and invoices, failed or pending payments, and how to ask about a refund.', 'This article answers the billing questions we hear most. For anything not covered, contact support from the app or email {{contact|the support address in the app}}.

## How do I pay?

The workspace owner pays on UAEGTM''s payment provider''s secure checkout page. Card details are entered there and never reach UAEGTM. The checkout page shows the payment methods available to you.

## Where''s my receipt?

Receipts come from the payment provider by email, to the address used at checkout. Your purchase also appears under **Settings → Billing → Purchase history**.

## Can I get an invoice with my company details?

For an invoice question, contact support with the purchase date and the details you need. The UAEGTM team will tell you what''s possible for that purchase.

## My payment shows as awaiting payment

The provider hasn''t confirmed it yet. This usually clears within moments. Don''t pay again: refresh Billing after a minute. If it doesn''t change, contact support with the time of the purchase.

## My payment failed

Nothing was charged and no credits were added. Try again, or use a different payment method on the checkout page. If it keeps failing, your bank may have declined it; check with them.

## Can I get a refund?

Contact support with the purchase and the reason. Refund requests are reviewed by the UAEGTM team, who look at the purchase and how many of its credits were used. UAEGTM doesn''t promise a refund in every case, and refunds go back through the payment provider to the original payment method.

> [!NOTE] Only the workspace owner can buy credits, so refund requests should come from the owner or include the owner in the request.

## I was charged but don''t see credits

Check that you''re looking at the right workspace: credits go to the workspace that bought them. If the purchase is in that workspace''s Billing as paid but the credits are missing, contact support straight away.

## Do prices include tax?

The checkout page shows the total you''ll pay before you confirm. For a tax question about a specific purchase, contact support.

## Is there a subscription to cancel?

No. UAEGTM sells one-time packages only, with nothing that renews. See [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works).

## Who can buy and see credits?

Buying credits is for the workspace owner. Everyone in the workspace can see the shared balance on Credits & usage.

## Next step

For problems with credits or charges, see [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
', 'UAEGTM team', 'published', 0, 0, 43, '["payment","refunds","receipts","invoices","billing questions"]', '["how-pay-as-you-go-billing-works","troubleshooting-credit-and-payment-issues","contacting-uaegtm-support"]', 'UAEGTM Payment, Refunds and Billing Questions | UAEGTM', 'Answers to UAEGTM billing questions: how payment works, where receipts come from, pending or failed payments, and how to ask about a refund or invoice.', 'payment refunds and billing questions answers about paying for credits receipts and invoices failed or pending payments and how to ask about a refund payment refunds receipts invoices billing questions pricing credits payments this article answers the billing questions we hear most for anything not covered contact support from the app or email hello uaegtm com how do i pay the workspace owner pays on uaegtm''s payment provider''s secure checkout page card details are entered there and never reach uaegtm the checkout page shows the payment methods available to you where''s my receipt receipts come from the payment provider by email to the address used at checkout your purchase also appears under settings billing purchase history can i get an invoice with my company details for an invoice question contact support with the purchase date and the details you need the uaegtm team will tell you what''s possible for that purchase my payment shows as awaiting payment the provider hasn''t confirmed it yet this usually clears within moments don''t pay again refresh billing after a minute if it doesn''t change contact support with the time of the purchase my payment failed nothing was charged and no credits were added try again or use a different payment method on the checkout page if it keeps failing your bank may have declined it check with them can i get a refund contact support with the purchase and the reason refund requests are reviewed by the uaegtm team who look at the purchase and how many of its credits were used uaegtm doesn''t promise a refund in every case and refunds go back through the payment provider to the original payment method only the workspace owner can buy credits so refund requests should come from the owner or include the owner in the request i was charged but don''t see credits check that you''re looking at the right workspace credits go to the workspace that bought them if the purchase is in that workspace''s billing as paid but the credits are missing contact support straight away do prices include tax the checkout page shows the total you''ll pay before you confirm for a tax question about a specific purchase contact support is there a subscription to cancel no uaegtm sells one-time packages only with nothing that renews see how pay-as-you-go billing works who can buy and see credits buying credits is for the workspace owner everyone in the workspace can see the shared balance on credits usage next step for problems with credits or charges see troubleshooting credit and payment issues', 394, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_payment-refunds-and-billing-questions', 'ha_payment-refunds-and-billing-questions', 'Payment, Refunds and Billing Questions', 'Answers about paying for credits, receipts and invoices, failed or pending payments, and how to ask about a refund.', 'This article answers the billing questions we hear most. For anything not covered, contact support from the app or email {{contact|the support address in the app}}.

## How do I pay?

The workspace owner pays on UAEGTM''s payment provider''s secure checkout page. Card details are entered there and never reach UAEGTM. The checkout page shows the payment methods available to you.

## Where''s my receipt?

Receipts come from the payment provider by email, to the address used at checkout. Your purchase also appears under **Settings → Billing → Purchase history**.

## Can I get an invoice with my company details?

For an invoice question, contact support with the purchase date and the details you need. The UAEGTM team will tell you what''s possible for that purchase.

## My payment shows as awaiting payment

The provider hasn''t confirmed it yet. This usually clears within moments. Don''t pay again: refresh Billing after a minute. If it doesn''t change, contact support with the time of the purchase.

## My payment failed

Nothing was charged and no credits were added. Try again, or use a different payment method on the checkout page. If it keeps failing, your bank may have declined it; check with them.

## Can I get a refund?

Contact support with the purchase and the reason. Refund requests are reviewed by the UAEGTM team, who look at the purchase and how many of its credits were used. UAEGTM doesn''t promise a refund in every case, and refunds go back through the payment provider to the original payment method.

> [!NOTE] Only the workspace owner can buy credits, so refund requests should come from the owner or include the owner in the request.

## I was charged but don''t see credits

Check that you''re looking at the right workspace: credits go to the workspace that bought them. If the purchase is in that workspace''s Billing as paid but the credits are missing, contact support straight away.

## Do prices include tax?

The checkout page shows the total you''ll pay before you confirm. For a tax question about a specific purchase, contact support.

## Is there a subscription to cancel?

No. UAEGTM sells one-time packages only, with nothing that renews. See [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works).

## Who can buy and see credits?

Buying credits is for the workspace owner. Everyone in the workspace can see the shared balance on Credits & usage.

## Next step

For problems with credits or charges, see [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).
', '{"slug":"payment-refunds-and-billing-questions","categoryId":"hc_pricing-credits-and-payments","tags":["payment","refunds","receipts","invoices","billing questions"],"related":["how-pay-as-you-go-billing-works","troubleshooting-credit-and-payment-issues","contacting-uaegtm-support"],"seoTitle":"UAEGTM Payment, Refunds and Billing Questions | UAEGTM","metaDescription":"Answers to UAEGTM billing questions: how payment works, where receipts come from, pending or failed payments, and how to ask about a refund or invoice."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-workspaces', 'understanding-workspaces', 'hc_workspace-and-team-management', 'Understanding Workspaces', 'What a workspace holds, how members share it, belonging to several workspaces, and what stays separate between them.', 'A workspace is your team''s shared space in UAEGTM. It holds everything the team builds and spends, so work doesn''t belong to one person''s account.

## What a workspace holds

| In the workspace | Notes |
|---|---|
| Members | Each with a role: owner, admin or member |
| Credits | One shared balance, with optional monthly limits |
| Revealed details | Revealed once, visible to the whole team |
| Lists and the Pipeline | Shared lists for everyone; private lists for their creator |
| Saved searches | Shared or private |
| Exports | With their 7-day re-download |
| Settings | Name, preferences, security policies, integrations and billing |

Your **account** is separate: your name, sign-in, notification choices and personal preferences belong to you, whichever workspace you''re in.

## One team, one workspace

Most teams need a single workspace. Everyone reveals from the same balance, and a detail one person reveals is free for everyone else. Splitting a team across workspaces means paying twice for the same contacts.

## Several workspaces

You can belong to more than one workspace, for example as an agency working for several clients. Switch between them from the workspace menu. Each workspace has its own:

- Credits and spending limits.
- Revealed details: revealing a contact in one workspace doesn''t unlock it in another.
- Lists, searches, exports and research.
- Members and settings.

To create another, use **New workspace** from the workspace menu. Free trials are limited to one per person, so a second workspace doesn''t receive another trial.

## Who owns it

The person who creates a workspace is its **owner**. The owner controls billing, security policies, integrations and spending limits, and can transfer ownership to another member. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Workspace status

A workspace can be restricted by UAEGTM, for example while an account question is resolved. While restricted, reveals, exports, credit purchases and invitations are paused; searching and lists still work. The owner is told why and what to do.

> [!NOTE] Workspaces are kept strictly apart. Every request is checked on the server against your membership, so nobody can see another workspace''s lists, credits or activity. See [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).

## Next step

Bring your team in with [Inviting Team Members](/help/articles/inviting-team-members).
', 'UAEGTM team', 'published', 0, 0, 44, '["workspace","team","members","credits","lists"]', '["setting-up-your-workspace","understanding-workspace-roles","how-workspace-data-isolation-works"]', 'Understanding Workspaces in UAEGTM | UAEGTM', 'What a UAEGTM workspace holds: members, credits, lists, saved searches, exports and settings, how teams share it and what stays separate between workspaces.', 'understanding workspaces what a workspace holds how members share it belonging to several workspaces and what stays separate between them workspace team members credits lists workspace team management a workspace is your team''s shared space in uaegtm it holds everything the team builds and spends so work doesn''t belong to one person''s account what a workspace holds in the workspace notes members each with a role owner admin or member credits one shared balance with optional monthly limits revealed details revealed once visible to the whole team lists and the pipeline shared lists for everyone private lists for their creator saved searches shared or private exports with their 7-day re-download settings name preferences security policies integrations and billing your account is separate your name sign-in notification choices and personal preferences belong to you whichever workspace you''re in one team one workspace most teams need a single workspace everyone reveals from the same balance and a detail one person reveals is free for everyone else splitting a team across workspaces means paying twice for the same contacts several workspaces you can belong to more than one workspace for example as an agency working for several clients switch between them from the workspace menu each workspace has its own credits and spending limits revealed details revealing a contact in one workspace doesn''t unlock it in another lists searches exports and research members and settings to create another use new workspace from the workspace menu free trials are limited to one per person so a second workspace doesn''t receive another trial who owns it the person who creates a workspace is its owner the owner controls billing security policies integrations and spending limits and can transfer ownership to another member see understanding workspace roles workspace status a workspace can be restricted by uaegtm for example while an account question is resolved while restricted reveals exports credit purchases and invitations are paused searching and lists still work the owner is told why and what to do workspaces are kept strictly apart every request is checked on the server against your membership so nobody can see another workspace''s lists credits or activity see how workspace data isolation works next step bring your team in with inviting team members', 345, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-workspaces', 'ha_understanding-workspaces', 'Understanding Workspaces', 'What a workspace holds, how members share it, belonging to several workspaces, and what stays separate between them.', 'A workspace is your team''s shared space in UAEGTM. It holds everything the team builds and spends, so work doesn''t belong to one person''s account.

## What a workspace holds

| In the workspace | Notes |
|---|---|
| Members | Each with a role: owner, admin or member |
| Credits | One shared balance, with optional monthly limits |
| Revealed details | Revealed once, visible to the whole team |
| Lists and the Pipeline | Shared lists for everyone; private lists for their creator |
| Saved searches | Shared or private |
| Exports | With their 7-day re-download |
| Settings | Name, preferences, security policies, integrations and billing |

Your **account** is separate: your name, sign-in, notification choices and personal preferences belong to you, whichever workspace you''re in.

## One team, one workspace

Most teams need a single workspace. Everyone reveals from the same balance, and a detail one person reveals is free for everyone else. Splitting a team across workspaces means paying twice for the same contacts.

## Several workspaces

You can belong to more than one workspace, for example as an agency working for several clients. Switch between them from the workspace menu. Each workspace has its own:

- Credits and spending limits.
- Revealed details: revealing a contact in one workspace doesn''t unlock it in another.
- Lists, searches, exports and research.
- Members and settings.

To create another, use **New workspace** from the workspace menu. Free trials are limited to one per person, so a second workspace doesn''t receive another trial.

## Who owns it

The person who creates a workspace is its **owner**. The owner controls billing, security policies, integrations and spending limits, and can transfer ownership to another member. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Workspace status

A workspace can be restricted by UAEGTM, for example while an account question is resolved. While restricted, reveals, exports, credit purchases and invitations are paused; searching and lists still work. The owner is told why and what to do.

> [!NOTE] Workspaces are kept strictly apart. Every request is checked on the server against your membership, so nobody can see another workspace''s lists, credits or activity. See [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).

## Next step

Bring your team in with [Inviting Team Members](/help/articles/inviting-team-members).
', '{"slug":"understanding-workspaces","categoryId":"hc_workspace-and-team-management","tags":["workspace","team","members","credits","lists"],"related":["setting-up-your-workspace","understanding-workspace-roles","how-workspace-data-isolation-works"],"seoTitle":"Understanding Workspaces in UAEGTM | UAEGTM","metaDescription":"What a UAEGTM workspace holds: members, credits, lists, saved searches, exports and settings, how teams share it and what stays separate between workspaces."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_inviting-team-members', 'inviting-team-members', 'hc_workspace-and-team-management', 'Inviting Team Members', 'How owners and admins invite colleagues, choose their role, limit invitations to company domains, and what the invited person needs to do.', 'Invite colleagues so they can search, reveal and work from the same lists and credit balance. Owners and admins can invite.

## Send an invitation

:::steps
1. Open Team: in the sidebar under Workspace, or Settings, then Team & permissions.
2. Choose Invite: enter your colleague''s work email.
3. Pick a role: member or admin. You can invite only to roles at or below your own.
4. Send: they receive an email with a link to join.
:::

## How invitations work

| Rule | Detail |
|---|---|
| For one address | Only the invited email can accept it |
| Single use | It works once |
| Valid for 7 days | After that, send a new one |
| Visible on Team | Pending invitations are listed until accepted or withdrawn |

You can withdraw a pending invitation from the Team page.

## What the invited person does

They open the link, sign in or create an account with the invited email, and land in your workspace. If they already have a UAEGTM account with that email, they simply join. They don''t need to create a workspace of their own.

> [!WARNING] The invitation only works for the address it was sent to. If your colleague signs in with a different email, for example a personal Google account, the invitation won''t apply. They should use the invited address.

## Limiting invitations to your company

The owner can allow invitations only to your company''s email domains. Set it in **Settings → Security policies → Who can be invited**, for example company.ae. Invitations to any other domain are refused on the server.

## Invitations and launch controls

While UAEGTM prepares to launch, access can be limited to invited teams. An invitation never overrides those controls: if sign-in isn''t open for your account type, the invited person sees a message explaining that.

## Invitations to a restricted workspace

A restricted workspace can''t send new invitations until the restriction is lifted.

## After they join

New members start with the role you chose. They spend from the workspace balance within any limits the owner has set, and see shared lists and searches straight away. Owners can set a monthly allowance for them in **Spending limits**.

## Next step

Decide who can do what in [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).
', 'UAEGTM team', 'published', 0, 0, 45, '["invite","team","members","invitation","domains"]', '["understanding-workspace-roles","managing-team-permissions","understanding-workspaces"]', 'Inviting Team Members to a UAEGTM Workspace | UAEGTM', 'How UAEGTM owners and admins invite colleagues, pick a role, restrict invitations to company email domains, and what invited people need to do.', 'inviting team members how owners and admins invite colleagues choose their role limit invitations to company domains and what the invited person needs to do invite team members invitation domains workspace team management invite colleagues so they can search reveal and work from the same lists and credit balance owners and admins can invite send an invitation open team in the sidebar under workspace or settings then team permissions choose invite enter your colleague''s work email pick a role member or admin you can invite only to roles at or below your own send they receive an email with a link to join how invitations work rule detail for one address only the invited email can accept it single use it works once valid for 7 days after that send a new one visible on team pending invitations are listed until accepted or withdrawn you can withdraw a pending invitation from the team page what the invited person does they open the link sign in or create an account with the invited email and land in your workspace if they already have a uaegtm account with that email they simply join they don''t need to create a workspace of their own the invitation only works for the address it was sent to if your colleague signs in with a different email for example a personal google account the invitation won''t apply they should use the invited address limiting invitations to your company the owner can allow invitations only to your company''s email domains set it in settings security policies who can be invited for example company ae invitations to any other domain are refused on the server invitations and launch controls while uaegtm prepares to launch access can be limited to invited teams an invitation never overrides those controls if sign-in isn''t open for your account type the invited person sees a message explaining that invitations to a restricted workspace a restricted workspace can''t send new invitations until the restriction is lifted after they join new members start with the role you chose they spend from the workspace balance within any limits the owner has set and see shared lists and searches straight away owners can set a monthly allowance for them in spending limits next step decide who can do what in understanding workspace roles', 352, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_inviting-team-members', 'ha_inviting-team-members', 'Inviting Team Members', 'How owners and admins invite colleagues, choose their role, limit invitations to company domains, and what the invited person needs to do.', 'Invite colleagues so they can search, reveal and work from the same lists and credit balance. Owners and admins can invite.

## Send an invitation

:::steps
1. Open Team: in the sidebar under Workspace, or Settings, then Team & permissions.
2. Choose Invite: enter your colleague''s work email.
3. Pick a role: member or admin. You can invite only to roles at or below your own.
4. Send: they receive an email with a link to join.
:::

## How invitations work

| Rule | Detail |
|---|---|
| For one address | Only the invited email can accept it |
| Single use | It works once |
| Valid for 7 days | After that, send a new one |
| Visible on Team | Pending invitations are listed until accepted or withdrawn |

You can withdraw a pending invitation from the Team page.

## What the invited person does

They open the link, sign in or create an account with the invited email, and land in your workspace. If they already have a UAEGTM account with that email, they simply join. They don''t need to create a workspace of their own.

> [!WARNING] The invitation only works for the address it was sent to. If your colleague signs in with a different email, for example a personal Google account, the invitation won''t apply. They should use the invited address.

## Limiting invitations to your company

The owner can allow invitations only to your company''s email domains. Set it in **Settings → Security policies → Who can be invited**, for example company.ae. Invitations to any other domain are refused on the server.

## Invitations and launch controls

While UAEGTM prepares to launch, access can be limited to invited teams. An invitation never overrides those controls: if sign-in isn''t open for your account type, the invited person sees a message explaining that.

## Invitations to a restricted workspace

A restricted workspace can''t send new invitations until the restriction is lifted.

## After they join

New members start with the role you chose. They spend from the workspace balance within any limits the owner has set, and see shared lists and searches straight away. Owners can set a monthly allowance for them in **Spending limits**.

## Next step

Decide who can do what in [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).
', '{"slug":"inviting-team-members","categoryId":"hc_workspace-and-team-management","tags":["invite","team","members","invitation","domains"],"related":["understanding-workspace-roles","managing-team-permissions","understanding-workspaces"],"seoTitle":"Inviting Team Members to a UAEGTM Workspace | UAEGTM","metaDescription":"How UAEGTM owners and admins invite colleagues, pick a role, restrict invitations to company email domains, and what invited people need to do."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-workspace-roles', 'understanding-workspace-roles', 'hc_workspace-and-team-management', 'Understanding Workspace Roles', 'What owners, admins and members can each do in a UAEGTM workspace, from searching and revealing to billing, policies and ownership.', 'Every member of a workspace has one of three roles. Roles decide what each person can do, and UAEGTM checks them on the server for every action, not just by hiding buttons.

## The three roles

| Can… | Member | Admin | Owner |
|---|---|---|---|
| Search, open profiles, use Habibi | Yes | Yes | Yes |
| Save to lists, use the Pipeline | Yes | Yes | Yes |
| Reveal contact details and export | Yes, unless limited | Yes | Yes |
| See the shared balance and their own usage | Yes | Yes | Yes |
| See every member''s usage and download the report | | Yes | Yes |
| Invite, remove and change members'' roles | | Yes | Yes |
| Edit workspace details | | Yes | Yes |
| See all of the workspace''s support requests | | Yes | Yes |
| Buy credits | | | Yes |
| Spending limits | | | Yes |
| Security policies and integrations such as Slack | | | Yes |
| Transfer ownership, delete the workspace | | | Yes |

## Authority goes down, not up

You can only act on, or grant, roles at or below your own. An admin can invite members and admins and change a member to admin, but can''t change the owner. Only the owner can transfer ownership.

## Limiting reveals and exports

The owner can make reveals, exports or both available only to owners and admins, in **Settings → Security policies**. Members can still search, save lists and see details already unlocked. See [Managing Team Permissions](/help/articles/managing-team-permissions).

## Lists and roles

- Shared lists are visible to everyone in the workspace, and any member can add or remove records.
- Renaming or deleting a shared list needs its creator, an admin or the owner.
- Private lists belong to their creator alone.

## Choosing roles

| Person | Suggested role |
|---|---|
| Founder or budget holder | Owner |
| Sales or marketing manager | Admin |
| SDR, researcher, agency staff | Member |

> [!TIP] Keep the number of admins small. Admins can invite people and change roles, so treat the role like a key to the office.

## Changing a role

Owners and admins change roles on the Team page. The change applies at once, including on the server for the next action.

## Next step

Set the limits that go with roles in [Managing Team Permissions](/help/articles/managing-team-permissions).
', 'UAEGTM team', 'published', 0, 0, 46, '["roles","owner","admin","member","permissions"]', '["managing-team-permissions","inviting-team-members","understanding-workspaces"]', 'Understanding Workspace Roles: Owner, Admin, Member | UAEGTM', 'What UAEGTM owners, admins and members can each do: search, reveal and export, manage people and usage, billing, security policies and ownership.', 'understanding workspace roles what owners admins and members can each do in a uaegtm workspace from searching and revealing to billing policies and ownership roles owner admin member permissions workspace team management every member of a workspace has one of three roles roles decide what each person can do and uaegtm checks them on the server for every action not just by hiding buttons the three roles can member admin owner search open profiles use habibi yes yes yes save to lists use the pipeline yes yes yes reveal contact details and export yes unless limited yes yes see the shared balance and their own usage yes yes yes see every member''s usage and download the report yes yes invite remove and change members'' roles yes yes edit workspace details yes yes see all of the workspace''s support requests yes yes buy credits yes spending limits yes security policies and integrations such as slack yes transfer ownership delete the workspace yes authority goes down not up you can only act on or grant roles at or below your own an admin can invite members and admins and change a member to admin but can''t change the owner only the owner can transfer ownership limiting reveals and exports the owner can make reveals exports or both available only to owners and admins in settings security policies members can still search save lists and see details already unlocked see managing team permissions lists and roles shared lists are visible to everyone in the workspace and any member can add or remove records renaming or deleting a shared list needs its creator an admin or the owner private lists belong to their creator alone choosing roles person suggested role founder or budget holder owner sales or marketing manager admin sdr researcher agency staff member keep the number of admins small admins can invite people and change roles so treat the role like a key to the office changing a role owners and admins change roles on the team page the change applies at once including on the server for the next action next step set the limits that go with roles in managing team permissions', 330, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-workspace-roles', 'ha_understanding-workspace-roles', 'Understanding Workspace Roles', 'What owners, admins and members can each do in a UAEGTM workspace, from searching and revealing to billing, policies and ownership.', 'Every member of a workspace has one of three roles. Roles decide what each person can do, and UAEGTM checks them on the server for every action, not just by hiding buttons.

## The three roles

| Can… | Member | Admin | Owner |
|---|---|---|---|
| Search, open profiles, use Habibi | Yes | Yes | Yes |
| Save to lists, use the Pipeline | Yes | Yes | Yes |
| Reveal contact details and export | Yes, unless limited | Yes | Yes |
| See the shared balance and their own usage | Yes | Yes | Yes |
| See every member''s usage and download the report | | Yes | Yes |
| Invite, remove and change members'' roles | | Yes | Yes |
| Edit workspace details | | Yes | Yes |
| See all of the workspace''s support requests | | Yes | Yes |
| Buy credits | | | Yes |
| Spending limits | | | Yes |
| Security policies and integrations such as Slack | | | Yes |
| Transfer ownership, delete the workspace | | | Yes |

## Authority goes down, not up

You can only act on, or grant, roles at or below your own. An admin can invite members and admins and change a member to admin, but can''t change the owner. Only the owner can transfer ownership.

## Limiting reveals and exports

The owner can make reveals, exports or both available only to owners and admins, in **Settings → Security policies**. Members can still search, save lists and see details already unlocked. See [Managing Team Permissions](/help/articles/managing-team-permissions).

## Lists and roles

- Shared lists are visible to everyone in the workspace, and any member can add or remove records.
- Renaming or deleting a shared list needs its creator, an admin or the owner.
- Private lists belong to their creator alone.

## Choosing roles

| Person | Suggested role |
|---|---|
| Founder or budget holder | Owner |
| Sales or marketing manager | Admin |
| SDR, researcher, agency staff | Member |

> [!TIP] Keep the number of admins small. Admins can invite people and change roles, so treat the role like a key to the office.

## Changing a role

Owners and admins change roles on the Team page. The change applies at once, including on the server for the next action.

## Next step

Set the limits that go with roles in [Managing Team Permissions](/help/articles/managing-team-permissions).
', '{"slug":"understanding-workspace-roles","categoryId":"hc_workspace-and-team-management","tags":["roles","owner","admin","member","permissions"],"related":["managing-team-permissions","inviting-team-members","understanding-workspaces"],"seoTitle":"Understanding Workspace Roles: Owner, Admin, Member | UAEGTM","metaDescription":"What UAEGTM owners, admins and members can each do: search, reveal and export, manage people and usage, billing, security policies and ownership."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-team-permissions', 'managing-team-permissions', 'hc_workspace-and-team-management', 'Managing Team Permissions', 'The controls that shape what your team can do: roles, security policies for reveals, exports and invitations, and per-member spending.', 'Permissions in UAEGTM come from three layers: each person''s role, the workspace''s security policies and the owner''s spending limits. Together they decide who can reveal, export, invite and spend.

## Layer 1: roles

Roles set the baseline: members work with data, admins manage people, the owner manages money and policies. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Layer 2: security policies

Owners set these in **Settings → Security policies**. They apply to everyone in the workspace and are checked on the server for every invitation, export and reveal.

| Policy | Effect |
|---|---|
| Only owners and admins can reveal contact details | Members can''t reveal; they still search and see details already unlocked |
| Only owners and admins can export | Members can''t create exports or download them |
| Who can be invited | Invitations only to the email domains you list |

## Layer 3: spending

In **Settings → Spending limits**, the owner can:

- Set a monthly limit for the whole workspace.
- Set a monthly allowance for each member.
- Pause a member''s spending entirely.

Both the workspace limit and the member''s own allowance must allow a charge. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Common setups

| Team | Setup |
|---|---|
| Small team, shared budget | Everyone can reveal; workspace monthly limit only |
| Agency with junior researchers | Researchers are members; reveals limited to owners and admins |
| Large SDR team | Member allowances per person; exports limited to owners and admins |

## How members see limits

When a policy or limit blocks an action, the member sees a clear message saying why, for example that only owners and admins can export. They''re never charged for a blocked action.

> [!NOTE] Policies never hide data that''s already unlocked. A member who can''t reveal still sees every detail the workspace has revealed.

## Checking what happened

The **Activity log** in Settings shows workspace events such as role changes and policy changes. **Team usage** shows who spent what.

## Next step

Track spending by person in [Understanding Team Usage Reports](/help/articles/understanding-team-usage-reports).
', 'UAEGTM team', 'published', 0, 0, 47, '["permissions","security policies","reveals","exports","invitations"]', '["understanding-workspace-roles","understanding-workspace-spending-limits","inviting-team-members"]', 'Managing Team Permissions and Security Policies | UAEGTM', 'How to manage team permissions in UAEGTM: roles, security policies for reveals, exports and invites, plus member spending limits and pauses.', 'managing team permissions the controls that shape what your team can do roles security policies for reveals exports and invitations and per-member spending permissions security policies reveals exports invitations workspace team management permissions in uaegtm come from three layers each person''s role the workspace''s security policies and the owner''s spending limits together they decide who can reveal export invite and spend layer 1 roles roles set the baseline members work with data admins manage people the owner manages money and policies see understanding workspace roles layer 2 security policies owners set these in settings security policies they apply to everyone in the workspace and are checked on the server for every invitation export and reveal policy effect only owners and admins can reveal contact details members can''t reveal they still search and see details already unlocked only owners and admins can export members can''t create exports or download them who can be invited invitations only to the email domains you list layer 3 spending in settings spending limits the owner can set a monthly limit for the whole workspace set a monthly allowance for each member pause a member''s spending entirely both the workspace limit and the member''s own allowance must allow a charge see understanding workspace spending limits common setups team setup small team shared budget everyone can reveal workspace monthly limit only agency with junior researchers researchers are members reveals limited to owners and admins large sdr team member allowances per person exports limited to owners and admins how members see limits when a policy or limit blocks an action the member sees a clear message saying why for example that only owners and admins can export they''re never charged for a blocked action policies never hide data that''s already unlocked a member who can''t reveal still sees every detail the workspace has revealed checking what happened the activity log in settings shows workspace events such as role changes and policy changes team usage shows who spent what next step track spending by person in understanding team usage reports', 309, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-team-permissions', 'ha_managing-team-permissions', 'Managing Team Permissions', 'The controls that shape what your team can do: roles, security policies for reveals, exports and invitations, and per-member spending.', 'Permissions in UAEGTM come from three layers: each person''s role, the workspace''s security policies and the owner''s spending limits. Together they decide who can reveal, export, invite and spend.

## Layer 1: roles

Roles set the baseline: members work with data, admins manage people, the owner manages money and policies. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Layer 2: security policies

Owners set these in **Settings → Security policies**. They apply to everyone in the workspace and are checked on the server for every invitation, export and reveal.

| Policy | Effect |
|---|---|
| Only owners and admins can reveal contact details | Members can''t reveal; they still search and see details already unlocked |
| Only owners and admins can export | Members can''t create exports or download them |
| Who can be invited | Invitations only to the email domains you list |

## Layer 3: spending

In **Settings → Spending limits**, the owner can:

- Set a monthly limit for the whole workspace.
- Set a monthly allowance for each member.
- Pause a member''s spending entirely.

Both the workspace limit and the member''s own allowance must allow a charge. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Common setups

| Team | Setup |
|---|---|
| Small team, shared budget | Everyone can reveal; workspace monthly limit only |
| Agency with junior researchers | Researchers are members; reveals limited to owners and admins |
| Large SDR team | Member allowances per person; exports limited to owners and admins |

## How members see limits

When a policy or limit blocks an action, the member sees a clear message saying why, for example that only owners and admins can export. They''re never charged for a blocked action.

> [!NOTE] Policies never hide data that''s already unlocked. A member who can''t reveal still sees every detail the workspace has revealed.

## Checking what happened

The **Activity log** in Settings shows workspace events such as role changes and policy changes. **Team usage** shows who spent what.

## Next step

Track spending by person in [Understanding Team Usage Reports](/help/articles/understanding-team-usage-reports).
', '{"slug":"managing-team-permissions","categoryId":"hc_workspace-and-team-management","tags":["permissions","security policies","reveals","exports","invitations"],"related":["understanding-workspace-roles","understanding-workspace-spending-limits","inviting-team-members"],"seoTitle":"Managing Team Permissions and Security Policies | UAEGTM","metaDescription":"How to manage team permissions in UAEGTM: roles, security policies for reveals, exports and invites, plus member spending limits and pauses."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-team-usage-reports', 'understanding-team-usage-reports', 'hc_workspace-and-team-management', 'Understanding Team Usage Reports', 'How Team usage shows credits consumed by period, product and member, straight from the credit ledger, and how to download it as a CSV.', '**Team usage**, in Settings, shows where your workspace''s credits went. Every figure comes from the workspace''s credit ledger, the same record every charge is written to, so the report always reconciles with the balance.

## Who sees what

| Role | Sees |
|---|---|
| Owner and admins | Every member''s usage, and can download the CSV |
| Members | Their own usage only |

## What''s in the report

- **Credit balance**: available, and reserved for running exports.
- **Consumed in period** and **consumed, all time**.
- **Credits consumed per period**: a chart by day, week or month.
- **Usage per member**: credits consumed by each person.
- **Usage by product**: People, Companies, Local businesses and so on.
- **Credit activity**: every credit-consuming entry for your filters, newest first, with a ledger reference. Contact values are never shown.

## Choosing the period

The report starts with the last 30 days. Choose your own dates to compare months or report on a campaign. Dates are UAE calendar dates.

## How charges are counted

- A reveal or export counts on the day it was charged, for the person who made it.
- Reserved credits for a running export aren''t consumed unless the export completes.
- Refunds are subtracted on the day they were made, from the member the original charge belonged to.

So the report shows what was actually consumed, not what was attempted.

## Download as CSV

Owners and admins can choose **Download CSV** for the filters on screen. The file holds dates, members, actions, products and credits. It never holds contact values.

> [!TIP] Run the report at the end of each month alongside Spending limits. Together they show whether allowances match how people actually work.

## People who left

A member who has left the workspace still appears in past usage, marked as no longer in the workspace, so totals stay complete.

## Next step

Look at one person in detail with [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).
', 'UAEGTM team', 'published', 0, 0, 48, '["team usage","report","credits","csv","members"]', '["monitoring-individual-member-credit-usage","understanding-workspace-spending-limits","what-are-uaegtm-credits"]', 'Understanding Team Usage Reports in UAEGTM | UAEGTM', 'How UAEGTM''s Team usage report shows credits consumed by period, product and member, read from the credit ledger, and how to download it as a CSV.', 'understanding team usage reports how team usage shows credits consumed by period product and member straight from the credit ledger and how to download it as a csv team usage report credits csv members workspace team management team usage in settings shows where your workspace''s credits went every figure comes from the workspace''s credit ledger the same record every charge is written to so the report always reconciles with the balance who sees what role sees owner and admins every member''s usage and can download the csv members their own usage only what''s in the report credit balance available and reserved for running exports consumed in period and consumed all time credits consumed per period a chart by day week or month usage per member credits consumed by each person usage by product people companies local businesses and so on credit activity every credit-consuming entry for your filters newest first with a ledger reference contact values are never shown choosing the period the report starts with the last 30 days choose your own dates to compare months or report on a campaign dates are uae calendar dates how charges are counted a reveal or export counts on the day it was charged for the person who made it reserved credits for a running export aren''t consumed unless the export completes refunds are subtracted on the day they were made from the member the original charge belonged to so the report shows what was actually consumed not what was attempted download as csv owners and admins can choose download csv for the filters on screen the file holds dates members actions products and credits it never holds contact values run the report at the end of each month alongside spending limits together they show whether allowances match how people actually work people who left a member who has left the workspace still appears in past usage marked as no longer in the workspace so totals stay complete next step look at one person in detail with monitoring individual member credit usage', 303, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-team-usage-reports', 'ha_understanding-team-usage-reports', 'Understanding Team Usage Reports', 'How Team usage shows credits consumed by period, product and member, straight from the credit ledger, and how to download it as a CSV.', '**Team usage**, in Settings, shows where your workspace''s credits went. Every figure comes from the workspace''s credit ledger, the same record every charge is written to, so the report always reconciles with the balance.

## Who sees what

| Role | Sees |
|---|---|
| Owner and admins | Every member''s usage, and can download the CSV |
| Members | Their own usage only |

## What''s in the report

- **Credit balance**: available, and reserved for running exports.
- **Consumed in period** and **consumed, all time**.
- **Credits consumed per period**: a chart by day, week or month.
- **Usage per member**: credits consumed by each person.
- **Usage by product**: People, Companies, Local businesses and so on.
- **Credit activity**: every credit-consuming entry for your filters, newest first, with a ledger reference. Contact values are never shown.

## Choosing the period

The report starts with the last 30 days. Choose your own dates to compare months or report on a campaign. Dates are UAE calendar dates.

## How charges are counted

- A reveal or export counts on the day it was charged, for the person who made it.
- Reserved credits for a running export aren''t consumed unless the export completes.
- Refunds are subtracted on the day they were made, from the member the original charge belonged to.

So the report shows what was actually consumed, not what was attempted.

## Download as CSV

Owners and admins can choose **Download CSV** for the filters on screen. The file holds dates, members, actions, products and credits. It never holds contact values.

> [!TIP] Run the report at the end of each month alongside Spending limits. Together they show whether allowances match how people actually work.

## People who left

A member who has left the workspace still appears in past usage, marked as no longer in the workspace, so totals stay complete.

## Next step

Look at one person in detail with [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).
', '{"slug":"understanding-team-usage-reports","categoryId":"hc_workspace-and-team-management","tags":["team usage","report","credits","csv","members"],"related":["monitoring-individual-member-credit-usage","understanding-workspace-spending-limits","what-are-uaegtm-credits"],"seoTitle":"Understanding Team Usage Reports in UAEGTM | UAEGTM","metaDescription":"How UAEGTM''s Team usage report shows credits consumed by period, product and member, read from the credit ledger, and how to download it as a CSV."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-workspace-spending-limits', 'understanding-workspace-spending-limits', 'hc_workspace-and-team-management', 'Understanding Workspace Spending Limits', 'How the owner''s monthly workspace limit and member allowances work, what happens when a limit is reached, and the 80% and 100% alerts.', 'Spending limits keep credit use predictable. They decide how many credits the workspace and each member may use per calendar month. Limits don''t buy credits or change the balance; they only cap how fast it''s spent.

## Two kinds of limit

| Limit | Set by | Applies to |
|---|---|---|
| Workspace monthly limit | The owner | Everyone''s spending combined |
| Member allowance | The owner | One person''s spending |

A charge goes through only if both the workspace limit and the member''s own allowance allow it. UAEGTM may also apply its own cap to a workspace; when there are two workspace limits, the lower one applies.

## Setting the workspace limit

:::steps
1. Open Settings, then Spending limits. Only the owner can change it.
2. Enter a monthly limit in credits, or leave it empty for no limit.
3. Save. The page shows how much has been used this month and what remains.
:::

Lowering the limit below what''s already been used this month stops further spending until the next month.

## Member allowances

In the same page, the owner can give each member a monthly allowance, or pause their spending. A paused member can still search, save lists and see details already unlocked.

## When a limit is reached

Reveals and exports are paused until the limit is raised or the month ends. The person sees a message explaining which limit stopped them. Nothing is charged for the refused action.

## Months

Limits count by UAE calendar month. Each month starts again at zero; past months stay in the history.

## Alerts

Owners and admins get an email when the workspace reaches 80% and 100% of a limit, once per month for each level. A member also gets one when their own allowance reaches those levels. Each person can turn these emails off in **Settings → Notifications**.

## History

Every change to the workspace limit and to member allowances is kept, newest first, with who made it and when. History can''t be edited.

> [!NOTE] Limits are enforced by the database itself, at the moment of the charge. Two people revealing at once can''t push the workspace past its limit.

## Next step

See per-person usage in [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).
', 'UAEGTM team', 'published', 0, 0, 49, '["spending limits","monthly limit","allowance","alerts","budget"]', '["monitoring-individual-member-credit-usage","understanding-team-usage-reports","managing-team-permissions"]', 'Understanding Workspace Spending Limits in UAEGTM | UAEGTM', 'How UAEGTM spending limits work: the owner''s monthly workspace limit, member allowances and pauses, what happens at the limit, and 80% and 100% alerts.', 'understanding workspace spending limits how the owner''s monthly workspace limit and member allowances work what happens when a limit is reached and the 80 and 100 alerts spending limits monthly limit allowance alerts budget workspace team management spending limits keep credit use predictable they decide how many credits the workspace and each member may use per calendar month limits don''t buy credits or change the balance they only cap how fast it''s spent two kinds of limit limit set by applies to workspace monthly limit the owner everyone''s spending combined member allowance the owner one person''s spending a charge goes through only if both the workspace limit and the member''s own allowance allow it uaegtm may also apply its own cap to a workspace when there are two workspace limits the lower one applies setting the workspace limit open settings then spending limits only the owner can change it enter a monthly limit in credits or leave it empty for no limit save the page shows how much has been used this month and what remains lowering the limit below what''s already been used this month stops further spending until the next month member allowances in the same page the owner can give each member a monthly allowance or pause their spending a paused member can still search save lists and see details already unlocked when a limit is reached reveals and exports are paused until the limit is raised or the month ends the person sees a message explaining which limit stopped them nothing is charged for the refused action months limits count by uae calendar month each month starts again at zero past months stay in the history alerts owners and admins get an email when the workspace reaches 80 and 100 of a limit once per month for each level a member also gets one when their own allowance reaches those levels each person can turn these emails off in settings notifications history every change to the workspace limit and to member allowances is kept newest first with who made it and when history can''t be edited limits are enforced by the database itself at the moment of the charge two people revealing at once can''t push the workspace past its limit next step see per-person usage in monitoring individual member credit usage', 349, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-workspace-spending-limits', 'ha_understanding-workspace-spending-limits', 'Understanding Workspace Spending Limits', 'How the owner''s monthly workspace limit and member allowances work, what happens when a limit is reached, and the 80% and 100% alerts.', 'Spending limits keep credit use predictable. They decide how many credits the workspace and each member may use per calendar month. Limits don''t buy credits or change the balance; they only cap how fast it''s spent.

## Two kinds of limit

| Limit | Set by | Applies to |
|---|---|---|
| Workspace monthly limit | The owner | Everyone''s spending combined |
| Member allowance | The owner | One person''s spending |

A charge goes through only if both the workspace limit and the member''s own allowance allow it. UAEGTM may also apply its own cap to a workspace; when there are two workspace limits, the lower one applies.

## Setting the workspace limit

:::steps
1. Open Settings, then Spending limits. Only the owner can change it.
2. Enter a monthly limit in credits, or leave it empty for no limit.
3. Save. The page shows how much has been used this month and what remains.
:::

Lowering the limit below what''s already been used this month stops further spending until the next month.

## Member allowances

In the same page, the owner can give each member a monthly allowance, or pause their spending. A paused member can still search, save lists and see details already unlocked.

## When a limit is reached

Reveals and exports are paused until the limit is raised or the month ends. The person sees a message explaining which limit stopped them. Nothing is charged for the refused action.

## Months

Limits count by UAE calendar month. Each month starts again at zero; past months stay in the history.

## Alerts

Owners and admins get an email when the workspace reaches 80% and 100% of a limit, once per month for each level. A member also gets one when their own allowance reaches those levels. Each person can turn these emails off in **Settings → Notifications**.

## History

Every change to the workspace limit and to member allowances is kept, newest first, with who made it and when. History can''t be edited.

> [!NOTE] Limits are enforced by the database itself, at the moment of the charge. Two people revealing at once can''t push the workspace past its limit.

## Next step

See per-person usage in [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).
', '{"slug":"understanding-workspace-spending-limits","categoryId":"hc_workspace-and-team-management","tags":["spending limits","monthly limit","allowance","alerts","budget"],"related":["monitoring-individual-member-credit-usage","understanding-team-usage-reports","managing-team-permissions"],"seoTitle":"Understanding Workspace Spending Limits in UAEGTM | UAEGTM","metaDescription":"How UAEGTM spending limits work: the owner''s monthly workspace limit, member allowances and pauses, what happens at the limit, and 80% and 100% alerts."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_monitoring-individual-member-credit-usage', 'monitoring-individual-member-credit-usage', 'hc_workspace-and-team-management', 'Monitoring Individual Member Credit Usage', 'See how many credits one person has used, how close they are to their allowance, and what they spent them on, and adjust their limit.', 'Sometimes you need to know about one person: how much have they used this month, what did they spend it on, and should their allowance change? UAEGTM answers all three from the same ledger as the rest of your reports.

## Where to look

| Question | Page |
|---|---|
| How much has this person used? | Team usage, Usage per member |
| What did they spend it on? | Team usage, Credit activity, filtered to the person |
| How close are they to their allowance? | Spending limits |
| How has their allowance changed? | Spending limits, Limit changes |

## Check a member''s usage

:::steps
1. Open Settings, then Team usage. Owners and admins see everyone.
2. Pick the period: the last 30 days by default, or your own dates.
3. Find the person in Usage per member: their credits consumed in the period.
4. Filter Credit activity to them: every charge, newest first, with the action and product.
:::

Contact values never appear in usage reports; you see the action, the product and the credits.

## Check their allowance

On **Spending limits**, each member shows their monthly allowance, how much they''ve used this month and the remaining allowance. A member over 80% of their allowance is marked.

## Adjust or pause

The owner can:

- Raise or lower the member''s monthly allowance.
- Remove the allowance, so only the workspace limit applies.
- Pause their spending entirely.

Changes apply immediately and are kept in the limit history.

## What members see themselves

Members see their own usage on Team usage and their own allowance, so nobody is surprised by a limit. They don''t see other people''s usage.

> [!TIP] If one person''s usage jumps, check Credit activity before changing anything. A large export or a bulk reveal from a big list explains most spikes.

## Usage after someone leaves

Past usage stays in the report under their name, marked as no longer in the workspace. Their allowance no longer applies once they''ve left.

## Next step

Review the rest of the workspace''s controls in [Managing Workspace Settings](/help/articles/managing-workspace-settings).
', 'UAEGTM team', 'published', 0, 0, 50, '["member usage","allowance","credits","monitoring","team"]', '["understanding-team-usage-reports","understanding-workspace-spending-limits","understanding-workspace-roles"]', 'Monitoring Individual Member Credit Usage in UAEGTM | UAEGTM', 'How owners and admins monitor one member''s UAEGTM credit usage, their remaining allowance and activity, and how owners adjust or pause their spending.', 'monitoring individual member credit usage see how many credits one person has used how close they are to their allowance and what they spent them on and adjust their limit member usage allowance credits monitoring team workspace team management sometimes you need to know about one person how much have they used this month what did they spend it on and should their allowance change uaegtm answers all three from the same ledger as the rest of your reports where to look question page how much has this person used team usage usage per member what did they spend it on team usage credit activity filtered to the person how close are they to their allowance spending limits how has their allowance changed spending limits limit changes check a member''s usage open settings then team usage owners and admins see everyone pick the period the last 30 days by default or your own dates find the person in usage per member their credits consumed in the period filter credit activity to them every charge newest first with the action and product contact values never appear in usage reports you see the action the product and the credits check their allowance on spending limits each member shows their monthly allowance how much they''ve used this month and the remaining allowance a member over 80 of their allowance is marked adjust or pause the owner can raise or lower the member''s monthly allowance remove the allowance so only the workspace limit applies pause their spending entirely changes apply immediately and are kept in the limit history what members see themselves members see their own usage on team usage and their own allowance so nobody is surprised by a limit they don''t see other people''s usage if one person''s usage jumps check credit activity before changing anything a large export or a bulk reveal from a big list explains most spikes usage after someone leaves past usage stays in the report under their name marked as no longer in the workspace their allowance no longer applies once they''ve left next step review the rest of the workspace''s controls in managing workspace settings', 320, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_monitoring-individual-member-credit-usage', 'ha_monitoring-individual-member-credit-usage', 'Monitoring Individual Member Credit Usage', 'See how many credits one person has used, how close they are to their allowance, and what they spent them on, and adjust their limit.', 'Sometimes you need to know about one person: how much have they used this month, what did they spend it on, and should their allowance change? UAEGTM answers all three from the same ledger as the rest of your reports.

## Where to look

| Question | Page |
|---|---|
| How much has this person used? | Team usage, Usage per member |
| What did they spend it on? | Team usage, Credit activity, filtered to the person |
| How close are they to their allowance? | Spending limits |
| How has their allowance changed? | Spending limits, Limit changes |

## Check a member''s usage

:::steps
1. Open Settings, then Team usage. Owners and admins see everyone.
2. Pick the period: the last 30 days by default, or your own dates.
3. Find the person in Usage per member: their credits consumed in the period.
4. Filter Credit activity to them: every charge, newest first, with the action and product.
:::

Contact values never appear in usage reports; you see the action, the product and the credits.

## Check their allowance

On **Spending limits**, each member shows their monthly allowance, how much they''ve used this month and the remaining allowance. A member over 80% of their allowance is marked.

## Adjust or pause

The owner can:

- Raise or lower the member''s monthly allowance.
- Remove the allowance, so only the workspace limit applies.
- Pause their spending entirely.

Changes apply immediately and are kept in the limit history.

## What members see themselves

Members see their own usage on Team usage and their own allowance, so nobody is surprised by a limit. They don''t see other people''s usage.

> [!TIP] If one person''s usage jumps, check Credit activity before changing anything. A large export or a bulk reveal from a big list explains most spikes.

## Usage after someone leaves

Past usage stays in the report under their name, marked as no longer in the workspace. Their allowance no longer applies once they''ve left.

## Next step

Review the rest of the workspace''s controls in [Managing Workspace Settings](/help/articles/managing-workspace-settings).
', '{"slug":"monitoring-individual-member-credit-usage","categoryId":"hc_workspace-and-team-management","tags":["member usage","allowance","credits","monitoring","team"],"related":["understanding-team-usage-reports","understanding-workspace-spending-limits","understanding-workspace-roles"],"seoTitle":"Monitoring Individual Member Credit Usage in UAEGTM | UAEGTM","metaDescription":"How owners and admins monitor one member''s UAEGTM credit usage, their remaining allowance and activity, and how owners adjust or pause their spending."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-workspace-settings', 'managing-workspace-settings', 'hc_workspace-and-team-management', 'Managing Workspace Settings', 'A tour of every workspace setting: general details, team, credits, spending limits, data and resources, integrations, security policies, billing and activity.', 'Settings has two halves: what''s yours alone, and what belongs to the workspace. This article covers the workspace half. What you can change depends on your role.

## The workspace settings

| Setting | What it holds | Who can change it |
|---|---|---|
| General | Workspace name, website and details | Owner, admins |
| Team & permissions | Members, roles, invitations | Owner, admins |
| Credits | Balance, credits received and expiry | View: everyone |
| Spending limits | Workspace limit, member allowances | Owner |
| Team usage | Credits consumed by period and member | Owner, admins (members see their own) |
| Data & resources | Lists and saved searches, shared and your private ones | Depends on the item |
| Integrations | Slack, Google Sheets, AI assistants | Owner for Slack; each member for their own Google and assistant connections |
| Security policies | Who can reveal, export and be invited | Owner |
| Billing | Buying credits, purchase history | Owner |
| Activity log | Workspace events | Owner, admins |

## Your own settings

| Setting | What it holds |
|---|---|
| Profile | Your name, job title, phone and photo |
| Login & security | How you sign in and the devices signed in to your account |
| Preferences | Search defaults, target markets, time zone and date format |
| Notifications | Which emails you receive |

These follow you into every workspace you belong to.

## The activity log

The activity log records workspace events, such as members joining, role changes, policy changes and limit changes, with who did it and when. It shows ids and names, never contact values.

## Workspace preferences and your preferences

Target markets and business preferences set during setup shape suggestions, such as Habibi research''s emirates. They never hide records from a search.

## Transferring ownership

The owner can transfer ownership to another member. The new owner takes over billing, policies and limits, and the previous owner becomes an admin.

> [!WARNING] Deleting a workspace closes it for every member and withdraws its pending invitations. Only the owner can do it, by typing the workspace name, and UAEGTM may ask you to sign in again first.

## Next step

See how integrations fit in with [Understanding UAEGTM Integrations](/help/articles/understanding-uaegtm-integrations).
', 'UAEGTM team', 'published', 0, 0, 51, '["settings","workspace settings","preferences","activity log","billing"]', '["how-to-navigate-the-platform","managing-team-permissions","managing-your-account-profile"]', 'Managing Workspace Settings in UAEGTM | UAEGTM', 'A tour of UAEGTM workspace settings: general details, team, credits, spending limits, data and resources, integrations, security policies and billing.', 'managing workspace settings a tour of every workspace setting general details team credits spending limits data and resources integrations security policies billing and activity settings workspace settings preferences activity log billing workspace team management settings has two halves what''s yours alone and what belongs to the workspace this article covers the workspace half what you can change depends on your role the workspace settings setting what it holds who can change it general workspace name website and details owner admins team permissions members roles invitations owner admins credits balance credits received and expiry view everyone spending limits workspace limit member allowances owner team usage credits consumed by period and member owner admins members see their own data resources lists and saved searches shared and your private ones depends on the item integrations slack google sheets ai assistants owner for slack each member for their own google and assistant connections security policies who can reveal export and be invited owner billing buying credits purchase history owner activity log workspace events owner admins your own settings setting what it holds profile your name job title phone and photo login security how you sign in and the devices signed in to your account preferences search defaults target markets time zone and date format notifications which emails you receive these follow you into every workspace you belong to the activity log the activity log records workspace events such as members joining role changes policy changes and limit changes with who did it and when it shows ids and names never contact values workspace preferences and your preferences target markets and business preferences set during setup shape suggestions such as habibi research''s emirates they never hide records from a search transferring ownership the owner can transfer ownership to another member the new owner takes over billing policies and limits and the previous owner becomes an admin deleting a workspace closes it for every member and withdraws its pending invitations only the owner can do it by typing the workspace name and uaegtm may ask you to sign in again first next step see how integrations fit in with understanding uaegtm integrations', 322, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-workspace-settings', 'ha_managing-workspace-settings', 'Managing Workspace Settings', 'A tour of every workspace setting: general details, team, credits, spending limits, data and resources, integrations, security policies, billing and activity.', 'Settings has two halves: what''s yours alone, and what belongs to the workspace. This article covers the workspace half. What you can change depends on your role.

## The workspace settings

| Setting | What it holds | Who can change it |
|---|---|---|
| General | Workspace name, website and details | Owner, admins |
| Team & permissions | Members, roles, invitations | Owner, admins |
| Credits | Balance, credits received and expiry | View: everyone |
| Spending limits | Workspace limit, member allowances | Owner |
| Team usage | Credits consumed by period and member | Owner, admins (members see their own) |
| Data & resources | Lists and saved searches, shared and your private ones | Depends on the item |
| Integrations | Slack, Google Sheets, AI assistants | Owner for Slack; each member for their own Google and assistant connections |
| Security policies | Who can reveal, export and be invited | Owner |
| Billing | Buying credits, purchase history | Owner |
| Activity log | Workspace events | Owner, admins |

## Your own settings

| Setting | What it holds |
|---|---|
| Profile | Your name, job title, phone and photo |
| Login & security | How you sign in and the devices signed in to your account |
| Preferences | Search defaults, target markets, time zone and date format |
| Notifications | Which emails you receive |

These follow you into every workspace you belong to.

## The activity log

The activity log records workspace events, such as members joining, role changes, policy changes and limit changes, with who did it and when. It shows ids and names, never contact values.

## Workspace preferences and your preferences

Target markets and business preferences set during setup shape suggestions, such as Habibi research''s emirates. They never hide records from a search.

## Transferring ownership

The owner can transfer ownership to another member. The new owner takes over billing, policies and limits, and the previous owner becomes an admin.

> [!WARNING] Deleting a workspace closes it for every member and withdraws its pending invitations. Only the owner can do it, by typing the workspace name, and UAEGTM may ask you to sign in again first.

## Next step

See how integrations fit in with [Understanding UAEGTM Integrations](/help/articles/understanding-uaegtm-integrations).
', '{"slug":"managing-workspace-settings","categoryId":"hc_workspace-and-team-management","tags":["settings","workspace settings","preferences","activity log","billing"],"related":["how-to-navigate-the-platform","managing-team-permissions","managing-your-account-profile"],"seoTitle":"Managing Workspace Settings in UAEGTM | UAEGTM","metaDescription":"A tour of UAEGTM workspace settings: general details, team, credits, spending limits, data and resources, integrations, security policies and billing."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-uaegtm-integrations', 'understanding-uaegtm-integrations', 'hc_integrations-and-mcp', 'Understanding UAEGTM Integrations', 'Every way UAEGTM connects to your tools, its current status, who sets it up, and what each one can and can''t access.', 'Integrations take UAEGTM''s records and alerts to the tools your team already uses. Each one has a real status, and the app only offers what''s switched on for your account.

## The integrations

| Integration | What it does | Status | Set up by |
|---|---|---|---|
| CSV export | Download any export as a file | Built in | Anyone who can export |
| Slack | Post workspace alerts to a channel | Available | The workspace owner |
| Google Sheets | Send an export straight to your Google Drive | At launch | Each member, for their own Google account |
| Claude | Search UAEGTM from a Claude chat, through MCP | At launch | Each member |
| ChatGPT | Search UAEGTM from a ChatGPT chat, through MCP | At launch | Each member |

"At launch" means the integration is built and tested, and opens with customer accounts. Until then, **Settings → Integrations** shows it as not available for your account.

## Where to manage them

All integrations live in **Settings → Integrations**:

- **Workspace notifications**: Slack, managed by the owner.
- **Export to Google Sheets**: your own Google connection.
- **AI Assistants (MCP)**: your own assistant connections, with when each was last used.

## What each one can access

| Integration | Can access | Can''t access |
|---|---|---|
| Slack | Short alert messages: low balance, team changes, purchases | Records or contact details |
| Google Sheets | Spreadsheets UAEGTM creates or you pick | The rest of your Drive |
| AI assistants | What your role can see in the workspace you choose | Other workspaces; contact values unless UAEGTM allows it |

## CRMs

Exports are plain CSV files, ready to import into HubSpot, Salesforce, Zoho, Pipedrive and most other CRMs. Direct CRM connections aren''t available yet.

> [!NOTE] Integrations don''t change what things cost. An export to Google Sheets costs exactly what the same CSV export costs, and an assistant''s reveal or export asks you to confirm the same credit cost.

## Disconnecting

You can disconnect any integration at any time from Settings → Integrations. Owners can also disconnect other members'' assistant connections. See [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).

## Next step

Read about Google Sheets in [Connecting Google Sheets](/help/articles/connecting-google-sheets), or AI assistants in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration). The [Integrations page](/integrations) gives an overview too.
', 'UAEGTM team', 'published', 1, 0, 52, '["integrations","slack","google sheets","mcp","csv"]', '["connecting-google-sheets","understanding-the-uaegtm-mcp-integration","managing-and-troubleshooting-integrations"]', 'Understanding UAEGTM Integrations and Their Status | UAEGTM', 'Every UAEGTM integration with its real status: CSV export, Slack alerts, Google Sheets exports and Claude or ChatGPT through MCP, and what each can access.', 'understanding uaegtm integrations every way uaegtm connects to your tools its current status who sets it up and what each one can and can''t access integrations slack google sheets mcp csv integrations mcp integrations take uaegtm''s records and alerts to the tools your team already uses each one has a real status and the app only offers what''s switched on for your account the integrations integration what it does status set up by csv export download any export as a file built in anyone who can export slack post workspace alerts to a channel available the workspace owner google sheets send an export straight to your google drive at launch each member for their own google account claude search uaegtm from a claude chat through mcp at launch each member chatgpt search uaegtm from a chatgpt chat through mcp at launch each member at launch means the integration is built and tested and opens with customer accounts until then settings integrations shows it as not available for your account where to manage them all integrations live in settings integrations workspace notifications slack managed by the owner export to google sheets your own google connection ai assistants mcp your own assistant connections with when each was last used what each one can access integration can access can''t access slack short alert messages low balance team changes purchases records or contact details google sheets spreadsheets uaegtm creates or you pick the rest of your drive ai assistants what your role can see in the workspace you choose other workspaces contact values unless uaegtm allows it crms exports are plain csv files ready to import into hubspot salesforce zoho pipedrive and most other crms direct crm connections aren''t available yet integrations don''t change what things cost an export to google sheets costs exactly what the same csv export costs and an assistant''s reveal or export asks you to confirm the same credit cost disconnecting you can disconnect any integration at any time from settings integrations owners can also disconnect other members'' assistant connections see managing and troubleshooting integrations next step read about google sheets in connecting google sheets or ai assistants in understanding the uaegtm mcp integration the integrations page gives an overview too', 338, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-uaegtm-integrations', 'ha_understanding-uaegtm-integrations', 'Understanding UAEGTM Integrations', 'Every way UAEGTM connects to your tools, its current status, who sets it up, and what each one can and can''t access.', 'Integrations take UAEGTM''s records and alerts to the tools your team already uses. Each one has a real status, and the app only offers what''s switched on for your account.

## The integrations

| Integration | What it does | Status | Set up by |
|---|---|---|---|
| CSV export | Download any export as a file | Built in | Anyone who can export |
| Slack | Post workspace alerts to a channel | Available | The workspace owner |
| Google Sheets | Send an export straight to your Google Drive | At launch | Each member, for their own Google account |
| Claude | Search UAEGTM from a Claude chat, through MCP | At launch | Each member |
| ChatGPT | Search UAEGTM from a ChatGPT chat, through MCP | At launch | Each member |

"At launch" means the integration is built and tested, and opens with customer accounts. Until then, **Settings → Integrations** shows it as not available for your account.

## Where to manage them

All integrations live in **Settings → Integrations**:

- **Workspace notifications**: Slack, managed by the owner.
- **Export to Google Sheets**: your own Google connection.
- **AI Assistants (MCP)**: your own assistant connections, with when each was last used.

## What each one can access

| Integration | Can access | Can''t access |
|---|---|---|
| Slack | Short alert messages: low balance, team changes, purchases | Records or contact details |
| Google Sheets | Spreadsheets UAEGTM creates or you pick | The rest of your Drive |
| AI assistants | What your role can see in the workspace you choose | Other workspaces; contact values unless UAEGTM allows it |

## CRMs

Exports are plain CSV files, ready to import into HubSpot, Salesforce, Zoho, Pipedrive and most other CRMs. Direct CRM connections aren''t available yet.

> [!NOTE] Integrations don''t change what things cost. An export to Google Sheets costs exactly what the same CSV export costs, and an assistant''s reveal or export asks you to confirm the same credit cost.

## Disconnecting

You can disconnect any integration at any time from Settings → Integrations. Owners can also disconnect other members'' assistant connections. See [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).

## Next step

Read about Google Sheets in [Connecting Google Sheets](/help/articles/connecting-google-sheets), or AI assistants in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration). The [Integrations page](/integrations) gives an overview too.
', '{"slug":"understanding-uaegtm-integrations","categoryId":"hc_integrations-and-mcp","tags":["integrations","slack","google sheets","mcp","csv"],"related":["connecting-google-sheets","understanding-the-uaegtm-mcp-integration","managing-and-troubleshooting-integrations"],"seoTitle":"Understanding UAEGTM Integrations and Their Status | UAEGTM","metaDescription":"Every UAEGTM integration with its real status: CSV export, Slack alerts, Google Sheets exports and Claude or ChatGPT through MCP, and what each can access."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_connecting-google-sheets', 'connecting-google-sheets', 'hc_integrations-and-mcp', 'Connecting Google Sheets', 'How to connect your own Google account for Sheets exports, what UAEGTM can access, and how reconnecting and disconnecting work.', 'Google Sheets lets you send a UAEGTM export straight into a spreadsheet in your own Google Drive. Before your first Sheets export, you connect your Google account once.

> [!NOTE] Google Sheets exports open with customer accounts at launch. Until then, Settings → Integrations shows "Google Sheets isn''t available for your account right now."

## Connect your Google account

:::steps
1. Open Settings, then Integrations, and find Export to Google Sheets.
2. Choose Connect Google Sheets.
3. Sign in with Google and review the permissions on Google''s page.
4. Allow access: you return to UAEGTM, which shows "Google Sheets is connected."
:::

## What UAEGTM asks for

UAEGTM asks Google for the smallest access that works:

| Permission | Why |
|---|---|
| Files UAEGTM creates or you pick | To create a spreadsheet for an export, or add to one you choose |
| Your email address | To show which Google account is connected |

UAEGTM can''t see the rest of your Drive, read your other files or send email. All Google calls happen on UAEGTM''s servers; your Google sign-in is stored encrypted and is never sent to the browser.

## Your connection is yours

Each member connects their own Google account, in each workspace. A teammate''s connection never sends spreadsheets to your Drive, and yours never reaches theirs.

## If Google says permission is missing

If you untick the spreadsheet permission on Google''s page, UAEGTM says it needs permission to create and edit the spreadsheets it makes. Choose **Reconnect Google Sheets** and allow it.

## If you cancel

If you close Google''s page or choose Cancel, nothing is connected. UAEGTM shows that you cancelled, and you can try again.

## Disconnecting

Choose **Disconnect** under Export to Google Sheets. UAEGTM loses access to your Google account. Spreadsheets already exported stay in your Drive. Exports still being sent to Google Sheets stop; you can download them as CSV from the Exports page.

## Removing access from Google''s side

You can also remove UAEGTM''s access in your Google account''s security settings. UAEGTM then shows **Reconnect needed** the next time it tries to deliver.

## Next step

Send your first export with [Exporting Business Data to Google Sheets](/help/articles/exporting-business-data-to-google-sheets).
', 'UAEGTM team', 'published', 0, 0, 53, '["google sheets","google drive","connect","permissions","oauth"]', '["exporting-business-data-to-google-sheets","understanding-uaegtm-integrations","managing-and-troubleshooting-integrations"]', 'Connecting Google Sheets to UAEGTM | UAEGTM', 'Connect your Google account to UAEGTM for Sheets exports: the permissions it asks for, what UAEGTM can and can''t see in your Drive, and how to disconnect.', 'connecting google sheets how to connect your own google account for sheets exports what uaegtm can access and how reconnecting and disconnecting work google sheets google drive connect permissions oauth integrations mcp google sheets lets you send a uaegtm export straight into a spreadsheet in your own google drive before your first sheets export you connect your google account once google sheets exports open with customer accounts at launch until then settings integrations shows google sheets isn''t available for your account right now connect your google account open settings then integrations and find export to google sheets choose connect google sheets sign in with google and review the permissions on google''s page allow access you return to uaegtm which shows google sheets is connected what uaegtm asks for uaegtm asks google for the smallest access that works permission why files uaegtm creates or you pick to create a spreadsheet for an export or add to one you choose your email address to show which google account is connected uaegtm can''t see the rest of your drive read your other files or send email all google calls happen on uaegtm''s servers your google sign-in is stored encrypted and is never sent to the browser your connection is yours each member connects their own google account in each workspace a teammate''s connection never sends spreadsheets to your drive and yours never reaches theirs if google says permission is missing if you untick the spreadsheet permission on google''s page uaegtm says it needs permission to create and edit the spreadsheets it makes choose reconnect google sheets and allow it if you cancel if you close google''s page or choose cancel nothing is connected uaegtm shows that you cancelled and you can try again disconnecting choose disconnect under export to google sheets uaegtm loses access to your google account spreadsheets already exported stay in your drive exports still being sent to google sheets stop you can download them as csv from the exports page removing access from google''s side you can also remove uaegtm''s access in your google account''s security settings uaegtm then shows reconnect needed the next time it tries to deliver next step send your first export with exporting business data to google sheets', 340, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_connecting-google-sheets', 'ha_connecting-google-sheets', 'Connecting Google Sheets', 'How to connect your own Google account for Sheets exports, what UAEGTM can access, and how reconnecting and disconnecting work.', 'Google Sheets lets you send a UAEGTM export straight into a spreadsheet in your own Google Drive. Before your first Sheets export, you connect your Google account once.

> [!NOTE] Google Sheets exports open with customer accounts at launch. Until then, Settings → Integrations shows "Google Sheets isn''t available for your account right now."

## Connect your Google account

:::steps
1. Open Settings, then Integrations, and find Export to Google Sheets.
2. Choose Connect Google Sheets.
3. Sign in with Google and review the permissions on Google''s page.
4. Allow access: you return to UAEGTM, which shows "Google Sheets is connected."
:::

## What UAEGTM asks for

UAEGTM asks Google for the smallest access that works:

| Permission | Why |
|---|---|
| Files UAEGTM creates or you pick | To create a spreadsheet for an export, or add to one you choose |
| Your email address | To show which Google account is connected |

UAEGTM can''t see the rest of your Drive, read your other files or send email. All Google calls happen on UAEGTM''s servers; your Google sign-in is stored encrypted and is never sent to the browser.

## Your connection is yours

Each member connects their own Google account, in each workspace. A teammate''s connection never sends spreadsheets to your Drive, and yours never reaches theirs.

## If Google says permission is missing

If you untick the spreadsheet permission on Google''s page, UAEGTM says it needs permission to create and edit the spreadsheets it makes. Choose **Reconnect Google Sheets** and allow it.

## If you cancel

If you close Google''s page or choose Cancel, nothing is connected. UAEGTM shows that you cancelled, and you can try again.

## Disconnecting

Choose **Disconnect** under Export to Google Sheets. UAEGTM loses access to your Google account. Spreadsheets already exported stay in your Drive. Exports still being sent to Google Sheets stop; you can download them as CSV from the Exports page.

## Removing access from Google''s side

You can also remove UAEGTM''s access in your Google account''s security settings. UAEGTM then shows **Reconnect needed** the next time it tries to deliver.

## Next step

Send your first export with [Exporting Business Data to Google Sheets](/help/articles/exporting-business-data-to-google-sheets).
', '{"slug":"connecting-google-sheets","categoryId":"hc_integrations-and-mcp","tags":["google sheets","google drive","connect","permissions","oauth"],"related":["exporting-business-data-to-google-sheets","understanding-uaegtm-integrations","managing-and-troubleshooting-integrations"],"seoTitle":"Connecting Google Sheets to UAEGTM | UAEGTM","metaDescription":"Connect your Google account to UAEGTM for Sheets exports: the permissions it asks for, what UAEGTM can and can''t see in your Drive, and how to disconnect."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_exporting-business-data-to-google-sheets', 'exporting-business-data-to-google-sheets', 'hc_integrations-and-mcp', 'Exporting Business Data to Google Sheets', 'How to send an export to a new or existing Google spreadsheet, how delivery works, what it costs, and what happens if delivery fails.', 'A Google Sheets export is the same export as a CSV download, with a different destination. You choose the same records and fields, see the same quote and pay the same credits. Only where the rows go changes.

## Before you start

- Google Sheets must be available for your account, which happens at launch.
- You need your own Google connection. See [Connecting Google Sheets](/help/articles/connecting-google-sheets).
- You need permission to export in your workspace.

## Send an export

:::steps
1. Choose the records: in People, Companies, Local businesses or a list, select records or use the export options beside the count.
2. Choose Export, then Google Sheets as the destination.
3. Pick the spreadsheet: a new one, or an existing one you choose.
4. For an existing spreadsheet, choose how: add a new sheet, add below its rows, or replace a sheet after you confirm.
5. Pick the fields and review the quote: fields your workspace already unlocked are free.
6. Confirm: UAEGTM checks it can write to the spreadsheet first, then charges and starts the delivery.
:::

## How delivery works

Rows are delivered in the background, in batches, as plain values. Follow progress on the **Exports** page and open the spreadsheet from there. Before each batch, UAEGTM checks again for records removed for privacy and leaves them out.

> [!NOTE] UAEGTM never keeps a copy of the spreadsheet''s contents. It writes the rows and keeps only the export''s record: which records and fields, the destination and the status.

## What it costs

Exactly what the same CSV export costs: credits for contact fields not yet unlocked in your workspace, shown in the quote before you confirm. Nothing is charged twice. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## If delivery fails

Delivery can stop if your Google connection is removed, the spreadsheet is deleted or Google is unavailable.

- Retry from the **Exports** page.
- Or download the same export as a CSV, free, within 7 days.

Either way, you aren''t charged again.

## Formulas are neutralised

Values that could run as spreadsheet formulas are written as plain text, so a cell can''t run code when the sheet is opened.

## Sharing the sheet

The spreadsheet lives in your Drive, under your Google account. Share it with Google''s own sharing settings. Anyone you share it with sees the values in it, so share contact details only with people who should have them.

## Next step

See every export option in [How CSV Exports Work](/help/articles/how-csv-exports-work).
', 'UAEGTM team', 'published', 0, 0, 54, '["google sheets","export","spreadsheet","delivery","csv"]', '["connecting-google-sheets","how-csv-exports-work","understanding-export-credit-costs"]', 'Exporting UAEGTM Business Data to Google Sheets | UAEGTM', 'Send a UAEGTM export to a new or existing Google spreadsheet: choosing the destination, the credit quote, background delivery and what to do if it fails.', 'exporting business data to google sheets how to send an export to a new or existing google spreadsheet how delivery works what it costs and what happens if delivery fails google sheets export spreadsheet delivery csv integrations mcp a google sheets export is the same export as a csv download with a different destination you choose the same records and fields see the same quote and pay the same credits only where the rows go changes before you start google sheets must be available for your account which happens at launch you need your own google connection see connecting google sheets you need permission to export in your workspace send an export choose the records in people companies local businesses or a list select records or use the export options beside the count choose export then google sheets as the destination pick the spreadsheet a new one or an existing one you choose for an existing spreadsheet choose how add a new sheet add below its rows or replace a sheet after you confirm pick the fields and review the quote fields your workspace already unlocked are free confirm uaegtm checks it can write to the spreadsheet first then charges and starts the delivery how delivery works rows are delivered in the background in batches as plain values follow progress on the exports page and open the spreadsheet from there before each batch uaegtm checks again for records removed for privacy and leaves them out uaegtm never keeps a copy of the spreadsheet''s contents it writes the rows and keeps only the export''s record which records and fields the destination and the status what it costs exactly what the same csv export costs credits for contact fields not yet unlocked in your workspace shown in the quote before you confirm nothing is charged twice see understanding export credit costs if delivery fails delivery can stop if your google connection is removed the spreadsheet is deleted or google is unavailable retry from the exports page or download the same export as a csv free within 7 days either way you aren''t charged again formulas are neutralised values that could run as spreadsheet formulas are written as plain text so a cell can''t run code when the sheet is opened sharing the sheet the spreadsheet lives in your drive under your google account share it with google''s own sharing settings anyone you share it with sees the values in it so share contact details only with people who should have them next step see every export option in how csv exports work', 392, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_exporting-business-data-to-google-sheets', 'ha_exporting-business-data-to-google-sheets', 'Exporting Business Data to Google Sheets', 'How to send an export to a new or existing Google spreadsheet, how delivery works, what it costs, and what happens if delivery fails.', 'A Google Sheets export is the same export as a CSV download, with a different destination. You choose the same records and fields, see the same quote and pay the same credits. Only where the rows go changes.

## Before you start

- Google Sheets must be available for your account, which happens at launch.
- You need your own Google connection. See [Connecting Google Sheets](/help/articles/connecting-google-sheets).
- You need permission to export in your workspace.

## Send an export

:::steps
1. Choose the records: in People, Companies, Local businesses or a list, select records or use the export options beside the count.
2. Choose Export, then Google Sheets as the destination.
3. Pick the spreadsheet: a new one, or an existing one you choose.
4. For an existing spreadsheet, choose how: add a new sheet, add below its rows, or replace a sheet after you confirm.
5. Pick the fields and review the quote: fields your workspace already unlocked are free.
6. Confirm: UAEGTM checks it can write to the spreadsheet first, then charges and starts the delivery.
:::

## How delivery works

Rows are delivered in the background, in batches, as plain values. Follow progress on the **Exports** page and open the spreadsheet from there. Before each batch, UAEGTM checks again for records removed for privacy and leaves them out.

> [!NOTE] UAEGTM never keeps a copy of the spreadsheet''s contents. It writes the rows and keeps only the export''s record: which records and fields, the destination and the status.

## What it costs

Exactly what the same CSV export costs: credits for contact fields not yet unlocked in your workspace, shown in the quote before you confirm. Nothing is charged twice. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## If delivery fails

Delivery can stop if your Google connection is removed, the spreadsheet is deleted or Google is unavailable.

- Retry from the **Exports** page.
- Or download the same export as a CSV, free, within 7 days.

Either way, you aren''t charged again.

## Formulas are neutralised

Values that could run as spreadsheet formulas are written as plain text, so a cell can''t run code when the sheet is opened.

## Sharing the sheet

The spreadsheet lives in your Drive, under your Google account. Share it with Google''s own sharing settings. Anyone you share it with sees the values in it, so share contact details only with people who should have them.

## Next step

See every export option in [How CSV Exports Work](/help/articles/how-csv-exports-work).
', '{"slug":"exporting-business-data-to-google-sheets","categoryId":"hc_integrations-and-mcp","tags":["google sheets","export","spreadsheet","delivery","csv"],"related":["connecting-google-sheets","how-csv-exports-work","understanding-export-credit-costs"],"seoTitle":"Exporting UAEGTM Business Data to Google Sheets | UAEGTM","metaDescription":"Send a UAEGTM export to a new or existing Google spreadsheet: choosing the destination, the credit quote, background delivery and what to do if it fails."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-the-uaegtm-mcp-integration', 'understanding-the-uaegtm-mcp-integration', 'hc_integrations-and-mcp', 'Understanding the UAEGTM MCP Integration', 'What UAEGTM''s MCP server lets an AI assistant do, how a connection is scoped to one workspace, and how paid actions are confirmed.', 'UAEGTM runs an MCP server: a connection point that lets AI assistants such as Claude and ChatGPT use UAEGTM''s searches on your behalf. You stay signed in to your own account, inside one workspace, and you confirm every paid step.

> [!NOTE] AI assistant connections open with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn''t available for your account yet.

## What an assistant can do

| Group | Examples |
|---|---|
| Search | People, companies and local businesses, with UAEGTM''s own filters |
| Read | Person, company and local business profiles; your saved lists; list analysis |
| Credits | Your workspace balance, prices and usage |
| Lists | Create a list and add records, if you allow it |
| Reveal | An email or phone, after you confirm the cost, if you allow it |
| Export | Prepare a CSV export of a list, after you confirm the cost, if you allow it |

## One workspace, your permissions

When you connect, you sign in to UAEGTM and choose one workspace. The assistant then works only there, and only with what your role can see. If you leave the workspace, or your role changes, the next request follows the new rules.

## Paid steps are always confirmed

Reveals and exports always take two steps:

:::steps
1. The assistant asks UAEGTM for a quote. Nothing is charged.
2. The assistant tells you the cost and asks you to agree.
3. Only after you agree does it confirm, and UAEGTM charges the workspace through the normal credit system.
:::

Retrying the same confirmation never charges twice.

## What the assistant receives

- Search results and profiles, without email or phone values. It sees which channels are on file.
- For a confirmed reveal: the field is unlocked for your workspace inside UAEGTM. Whether the value is also sent to the assistant is a UAEGTM setting, which is off for now.
- For an export: a reference to the export. You download the file in UAEGTM; its contents are never sent to the assistant.

## What stays private

UAEGTM records which tools were called, when and with what outcome. It never logs the arguments, contact values or sign-in tokens.

## Status and control

Every connection appears in **Settings → Integrations → AI Assistants (MCP)** with when it was last used. Disconnecting takes effect immediately.

## Next step

Learn the basics in [What Is Model Context Protocol (MCP)?](/help/articles/what-is-model-context-protocol-mcp), or read the overview on the [MCP page](/integrations/mcp).
', 'UAEGTM team', 'published', 1, 0, 55, '["mcp","ai assistant","claude","chatgpt","connection"]', '["what-is-model-context-protocol-mcp","understanding-mcp-tools-and-permissions","connecting-uaegtm-with-claude"]', 'Understanding the UAEGTM MCP Integration | UAEGTM', 'What UAEGTM''s MCP integration lets Claude or ChatGPT do: search and read inside one workspace, build lists and request confirmed reveals and exports.', 'understanding the uaegtm mcp integration what uaegtm''s mcp server lets an ai assistant do how a connection is scoped to one workspace and how paid actions are confirmed mcp ai assistant claude chatgpt connection integrations mcp uaegtm runs an mcp server a connection point that lets ai assistants such as claude and chatgpt use uaegtm''s searches on your behalf you stay signed in to your own account inside one workspace and you confirm every paid step ai assistant connections open with customer accounts at launch until then settings integrations says connecting ai assistants isn''t available for your account yet what an assistant can do group examples search people companies and local businesses with uaegtm''s own filters read person company and local business profiles your saved lists list analysis credits your workspace balance prices and usage lists create a list and add records if you allow it reveal an email or phone after you confirm the cost if you allow it export prepare a csv export of a list after you confirm the cost if you allow it one workspace your permissions when you connect you sign in to uaegtm and choose one workspace the assistant then works only there and only with what your role can see if you leave the workspace or your role changes the next request follows the new rules paid steps are always confirmed reveals and exports always take two steps the assistant asks uaegtm for a quote nothing is charged the assistant tells you the cost and asks you to agree only after you agree does it confirm and uaegtm charges the workspace through the normal credit system retrying the same confirmation never charges twice what the assistant receives search results and profiles without email or phone values it sees which channels are on file for a confirmed reveal the field is unlocked for your workspace inside uaegtm whether the value is also sent to the assistant is a uaegtm setting which is off for now for an export a reference to the export you download the file in uaegtm its contents are never sent to the assistant what stays private uaegtm records which tools were called when and with what outcome it never logs the arguments contact values or sign-in tokens status and control every connection appears in settings integrations ai assistants mcp with when it was last used disconnecting takes effect immediately next step learn the basics in what is model context protocol mcp or read the overview on the mcp page', 383, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-the-uaegtm-mcp-integration', 'ha_understanding-the-uaegtm-mcp-integration', 'Understanding the UAEGTM MCP Integration', 'What UAEGTM''s MCP server lets an AI assistant do, how a connection is scoped to one workspace, and how paid actions are confirmed.', 'UAEGTM runs an MCP server: a connection point that lets AI assistants such as Claude and ChatGPT use UAEGTM''s searches on your behalf. You stay signed in to your own account, inside one workspace, and you confirm every paid step.

> [!NOTE] AI assistant connections open with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn''t available for your account yet.

## What an assistant can do

| Group | Examples |
|---|---|
| Search | People, companies and local businesses, with UAEGTM''s own filters |
| Read | Person, company and local business profiles; your saved lists; list analysis |
| Credits | Your workspace balance, prices and usage |
| Lists | Create a list and add records, if you allow it |
| Reveal | An email or phone, after you confirm the cost, if you allow it |
| Export | Prepare a CSV export of a list, after you confirm the cost, if you allow it |

## One workspace, your permissions

When you connect, you sign in to UAEGTM and choose one workspace. The assistant then works only there, and only with what your role can see. If you leave the workspace, or your role changes, the next request follows the new rules.

## Paid steps are always confirmed

Reveals and exports always take two steps:

:::steps
1. The assistant asks UAEGTM for a quote. Nothing is charged.
2. The assistant tells you the cost and asks you to agree.
3. Only after you agree does it confirm, and UAEGTM charges the workspace through the normal credit system.
:::

Retrying the same confirmation never charges twice.

## What the assistant receives

- Search results and profiles, without email or phone values. It sees which channels are on file.
- For a confirmed reveal: the field is unlocked for your workspace inside UAEGTM. Whether the value is also sent to the assistant is a UAEGTM setting, which is off for now.
- For an export: a reference to the export. You download the file in UAEGTM; its contents are never sent to the assistant.

## What stays private

UAEGTM records which tools were called, when and with what outcome. It never logs the arguments, contact values or sign-in tokens.

## Status and control

Every connection appears in **Settings → Integrations → AI Assistants (MCP)** with when it was last used. Disconnecting takes effect immediately.

## Next step

Learn the basics in [What Is Model Context Protocol (MCP)?](/help/articles/what-is-model-context-protocol-mcp), or read the overview on the [MCP page](/integrations/mcp).
', '{"slug":"understanding-the-uaegtm-mcp-integration","categoryId":"hc_integrations-and-mcp","tags":["mcp","ai assistant","claude","chatgpt","connection"],"related":["what-is-model-context-protocol-mcp","understanding-mcp-tools-and-permissions","connecting-uaegtm-with-claude"],"seoTitle":"Understanding the UAEGTM MCP Integration | UAEGTM","metaDescription":"What UAEGTM''s MCP integration lets Claude or ChatGPT do: search and read inside one workspace, build lists and request confirmed reveals and exports."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-is-model-context-protocol-mcp', 'what-is-model-context-protocol-mcp', 'hc_integrations-and-mcp', 'What Is Model Context Protocol (MCP)?', 'A plain-language explanation of MCP, how assistants use it to connect to services, how sign-in and permissions work, and why it''s safer than sharing keys.', 'Model Context Protocol, or MCP, is an open standard for connecting AI assistants to outside tools and data. Instead of each assistant building its own connection to each service, a service publishes an MCP server and any assistant that supports MCP can use it.

## An everyday comparison

Think of MCP as a standard plug. UAEGTM provides the socket, its MCP server. Claude, ChatGPT and other assistants that support MCP have the plug. Once connected, the assistant can see which **tools** UAEGTM offers, such as "search companies", and use them when your conversation needs them.

## The parts

| Part | In UAEGTM''s case |
|---|---|
| MCP server | UAEGTM''s connection point for assistants |
| Client | The assistant app you use, such as Claude or ChatGPT |
| Tools | Named actions, such as searching people or preparing an export |
| Sign-in | OAuth: you sign in to UAEGTM itself, never inside the assistant |
| Scopes | The permissions you grant, such as building lists or revealing contacts |

## How signing in works

MCP connections to UAEGTM use OAuth, the same kind of sign-in as "Sign in with Google":

:::steps
1. You add UAEGTM to your assistant.
2. The assistant sends you to UAEGTM''s own sign-in and consent page.
3. You sign in, choose a workspace and choose what the assistant may do.
4. UAEGTM gives the assistant a short-lived access token for that choice only.
:::

You never paste a password or an API key into the assistant. Tokens are short-lived, renewed securely and can be revoked by you at any time.

## Why it''s safer than sharing keys

- The assistant gets only the permissions you ticked.
- Every request is checked by UAEGTM, as if you''d made it in the app.
- Disconnecting stops access at once, without changing your sign-in.

## What MCP doesn''t change

MCP doesn''t give an assistant extra powers. It can''t do anything in UAEGTM that your role can''t, it can''t see other workspaces, and paid actions still need your confirmation.

## Assistants that support MCP

Claude and ChatGPT both support MCP connections. Other clients that support MCP with OAuth 2.1 and PKCE can connect too.

> [!TIP] An assistant decides when to use a tool based on your conversation. Being specific, such as "use UAEGTM to find logistics companies in Dubai", helps it pick the right tool.

## Next step

See how UAEGTM uses MCP in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration).
', 'UAEGTM team', 'published', 0, 0, 56, '["mcp","model context protocol","ai","oauth","explained"]', '["understanding-the-uaegtm-mcp-integration","understanding-mcp-tools-and-permissions","connecting-uaegtm-with-chatgpt"]', 'What Is Model Context Protocol (MCP)? Plain Guide | UAEGTM', 'Model Context Protocol (MCP) explained: how AI assistants connect to services like UAEGTM, how sign-in and permissions work and what you stay in control of.', 'what is model context protocol mcp a plain-language explanation of mcp how assistants use it to connect to services how sign-in and permissions work and why it''s safer than sharing keys mcp model context protocol ai oauth explained integrations mcp model context protocol or mcp is an open standard for connecting ai assistants to outside tools and data instead of each assistant building its own connection to each service a service publishes an mcp server and any assistant that supports mcp can use it an everyday comparison think of mcp as a standard plug uaegtm provides the socket its mcp server claude chatgpt and other assistants that support mcp have the plug once connected the assistant can see which tools uaegtm offers such as search companies and use them when your conversation needs them the parts part in uaegtm''s case mcp server uaegtm''s connection point for assistants client the assistant app you use such as claude or chatgpt tools named actions such as searching people or preparing an export sign-in oauth you sign in to uaegtm itself never inside the assistant scopes the permissions you grant such as building lists or revealing contacts how signing in works mcp connections to uaegtm use oauth the same kind of sign-in as sign in with google you add uaegtm to your assistant the assistant sends you to uaegtm''s own sign-in and consent page you sign in choose a workspace and choose what the assistant may do uaegtm gives the assistant a short-lived access token for that choice only you never paste a password or an api key into the assistant tokens are short-lived renewed securely and can be revoked by you at any time why it''s safer than sharing keys the assistant gets only the permissions you ticked every request is checked by uaegtm as if you''d made it in the app disconnecting stops access at once without changing your sign-in what mcp doesn''t change mcp doesn''t give an assistant extra powers it can''t do anything in uaegtm that your role can''t it can''t see other workspaces and paid actions still need your confirmation assistants that support mcp claude and chatgpt both support mcp connections other clients that support mcp with oauth 2 1 and pkce can connect too an assistant decides when to use a tool based on your conversation being specific such as use uaegtm to find logistics companies in dubai helps it pick the right tool next step see how uaegtm uses mcp in understanding the uaegtm mcp integration', 378, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-is-model-context-protocol-mcp', 'ha_what-is-model-context-protocol-mcp', 'What Is Model Context Protocol (MCP)?', 'A plain-language explanation of MCP, how assistants use it to connect to services, how sign-in and permissions work, and why it''s safer than sharing keys.', 'Model Context Protocol, or MCP, is an open standard for connecting AI assistants to outside tools and data. Instead of each assistant building its own connection to each service, a service publishes an MCP server and any assistant that supports MCP can use it.

## An everyday comparison

Think of MCP as a standard plug. UAEGTM provides the socket, its MCP server. Claude, ChatGPT and other assistants that support MCP have the plug. Once connected, the assistant can see which **tools** UAEGTM offers, such as "search companies", and use them when your conversation needs them.

## The parts

| Part | In UAEGTM''s case |
|---|---|
| MCP server | UAEGTM''s connection point for assistants |
| Client | The assistant app you use, such as Claude or ChatGPT |
| Tools | Named actions, such as searching people or preparing an export |
| Sign-in | OAuth: you sign in to UAEGTM itself, never inside the assistant |
| Scopes | The permissions you grant, such as building lists or revealing contacts |

## How signing in works

MCP connections to UAEGTM use OAuth, the same kind of sign-in as "Sign in with Google":

:::steps
1. You add UAEGTM to your assistant.
2. The assistant sends you to UAEGTM''s own sign-in and consent page.
3. You sign in, choose a workspace and choose what the assistant may do.
4. UAEGTM gives the assistant a short-lived access token for that choice only.
:::

You never paste a password or an API key into the assistant. Tokens are short-lived, renewed securely and can be revoked by you at any time.

## Why it''s safer than sharing keys

- The assistant gets only the permissions you ticked.
- Every request is checked by UAEGTM, as if you''d made it in the app.
- Disconnecting stops access at once, without changing your sign-in.

## What MCP doesn''t change

MCP doesn''t give an assistant extra powers. It can''t do anything in UAEGTM that your role can''t, it can''t see other workspaces, and paid actions still need your confirmation.

## Assistants that support MCP

Claude and ChatGPT both support MCP connections. Other clients that support MCP with OAuth 2.1 and PKCE can connect too.

> [!TIP] An assistant decides when to use a tool based on your conversation. Being specific, such as "use UAEGTM to find logistics companies in Dubai", helps it pick the right tool.

## Next step

See how UAEGTM uses MCP in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration).
', '{"slug":"what-is-model-context-protocol-mcp","categoryId":"hc_integrations-and-mcp","tags":["mcp","model context protocol","ai","oauth","explained"],"related":["understanding-the-uaegtm-mcp-integration","understanding-mcp-tools-and-permissions","connecting-uaegtm-with-chatgpt"],"seoTitle":"What Is Model Context Protocol (MCP)? Plain Guide | UAEGTM","metaDescription":"Model Context Protocol (MCP) explained: how AI assistants connect to services like UAEGTM, how sign-in and permissions work and what you stay in control of."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_connecting-uaegtm-with-chatgpt', 'connecting-uaegtm-with-chatgpt', 'hc_integrations-and-mcp', 'Connecting UAEGTM With ChatGPT', 'How the ChatGPT connection works: adding UAEGTM as an MCP connector, signing in, choosing a workspace and permissions, and using it in a chat.', 'ChatGPT can use UAEGTM as an MCP connector, so you can ask for UAE companies, people and local businesses inside a ChatGPT conversation.

> [!NOTE] The ChatGPT connection has been connected and tested, and opens with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn''t available for your account yet, and the server address isn''t shown.

## What you''ll need

- A UAEGTM account and a workspace where you''re a member.
- A ChatGPT plan that lets you add custom MCP connectors. Check OpenAI''s current documentation for which plans and settings allow it.
- UAEGTM''s server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In ChatGPT: add a custom connector and paste UAEGTM''s server address from Settings → Integrations.
2. Sign in: ChatGPT opens UAEGTM''s sign-in page. Sign in with your UAEGTM account.
3. Choose a workspace: the connection works in one workspace.
4. Choose permissions: search and read is always on, list building is on by default, reveals and exports start off.
5. Approve: you return to ChatGPT, and UAEGTM''s tools are available in your chats.
:::

## Using it

Ask in plain language and mention UAEGTM if ChatGPT doesn''t pick the tool on its own:

- "Use UAEGTM to find restaurants in Dubai Marina with WhatsApp but no website."
- "How many logistics companies in Sharjah have 51-200 employees?"
- "Save these to a UAEGTM list called Q1 Sharjah logistics."

## Paid actions

If you allowed reveals or exports, ChatGPT first gets a quote and tells you the cost. Nothing is charged until you agree in the chat. Exports are downloaded in UAEGTM, not in ChatGPT.

## What ChatGPT sees

Only what your role can see in the chosen workspace. Results don''t include email or phone values; ChatGPT sees which channels are on file.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**. ChatGPT''s next request is refused. You can also remove the connector inside ChatGPT.

## Next step

Using Claude instead? See [Connecting UAEGTM With Claude](/help/articles/connecting-uaegtm-with-claude).
', 'UAEGTM team', 'published', 0, 0, 57, '["chatgpt","openai","mcp","connector","ai assistant"]', '["connecting-uaegtm-with-claude","understanding-mcp-tools-and-permissions","managing-and-troubleshooting-integrations"]', 'Connecting UAEGTM With ChatGPT Through MCP | UAEGTM', 'How to connect UAEGTM to ChatGPT as an MCP connector: sign in, choose a workspace and permissions, and use UAEGTM searches safely in your chats.', 'connecting uaegtm with chatgpt how the chatgpt connection works adding uaegtm as an mcp connector signing in choosing a workspace and permissions and using it in a chat chatgpt openai mcp connector ai assistant integrations mcp chatgpt can use uaegtm as an mcp connector so you can ask for uae companies people and local businesses inside a chatgpt conversation the chatgpt connection has been connected and tested and opens with customer accounts at launch until then settings integrations says connecting ai assistants isn''t available for your account yet and the server address isn''t shown what you''ll need a uaegtm account and a workspace where you''re a member a chatgpt plan that lets you add custom mcp connectors check openai''s current documentation for which plans and settings allow it uaegtm''s server address shown in settings integrations ai assistants mcp once connections are available connecting in chatgpt add a custom connector and paste uaegtm''s server address from settings integrations sign in chatgpt opens uaegtm''s sign-in page sign in with your uaegtm account choose a workspace the connection works in one workspace choose permissions search and read is always on list building is on by default reveals and exports start off approve you return to chatgpt and uaegtm''s tools are available in your chats using it ask in plain language and mention uaegtm if chatgpt doesn''t pick the tool on its own use uaegtm to find restaurants in dubai marina with whatsapp but no website how many logistics companies in sharjah have 51-200 employees save these to a uaegtm list called q1 sharjah logistics paid actions if you allowed reveals or exports chatgpt first gets a quote and tells you the cost nothing is charged until you agree in the chat exports are downloaded in uaegtm not in chatgpt what chatgpt sees only what your role can see in the chosen workspace results don''t include email or phone values chatgpt sees which channels are on file disconnecting disconnect in settings integrations ai assistants mcp chatgpt''s next request is refused you can also remove the connector inside chatgpt next step using claude instead see connecting uaegtm with claude', 318, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_connecting-uaegtm-with-chatgpt', 'ha_connecting-uaegtm-with-chatgpt', 'Connecting UAEGTM With ChatGPT', 'How the ChatGPT connection works: adding UAEGTM as an MCP connector, signing in, choosing a workspace and permissions, and using it in a chat.', 'ChatGPT can use UAEGTM as an MCP connector, so you can ask for UAE companies, people and local businesses inside a ChatGPT conversation.

> [!NOTE] The ChatGPT connection has been connected and tested, and opens with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn''t available for your account yet, and the server address isn''t shown.

## What you''ll need

- A UAEGTM account and a workspace where you''re a member.
- A ChatGPT plan that lets you add custom MCP connectors. Check OpenAI''s current documentation for which plans and settings allow it.
- UAEGTM''s server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In ChatGPT: add a custom connector and paste UAEGTM''s server address from Settings → Integrations.
2. Sign in: ChatGPT opens UAEGTM''s sign-in page. Sign in with your UAEGTM account.
3. Choose a workspace: the connection works in one workspace.
4. Choose permissions: search and read is always on, list building is on by default, reveals and exports start off.
5. Approve: you return to ChatGPT, and UAEGTM''s tools are available in your chats.
:::

## Using it

Ask in plain language and mention UAEGTM if ChatGPT doesn''t pick the tool on its own:

- "Use UAEGTM to find restaurants in Dubai Marina with WhatsApp but no website."
- "How many logistics companies in Sharjah have 51-200 employees?"
- "Save these to a UAEGTM list called Q1 Sharjah logistics."

## Paid actions

If you allowed reveals or exports, ChatGPT first gets a quote and tells you the cost. Nothing is charged until you agree in the chat. Exports are downloaded in UAEGTM, not in ChatGPT.

## What ChatGPT sees

Only what your role can see in the chosen workspace. Results don''t include email or phone values; ChatGPT sees which channels are on file.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**. ChatGPT''s next request is refused. You can also remove the connector inside ChatGPT.

## Next step

Using Claude instead? See [Connecting UAEGTM With Claude](/help/articles/connecting-uaegtm-with-claude).
', '{"slug":"connecting-uaegtm-with-chatgpt","categoryId":"hc_integrations-and-mcp","tags":["chatgpt","openai","mcp","connector","ai assistant"],"related":["connecting-uaegtm-with-claude","understanding-mcp-tools-and-permissions","managing-and-troubleshooting-integrations"],"seoTitle":"Connecting UAEGTM With ChatGPT Through MCP | UAEGTM","metaDescription":"How to connect UAEGTM to ChatGPT as an MCP connector: sign in, choose a workspace and permissions, and use UAEGTM searches safely in your chats."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_connecting-uaegtm-with-claude', 'connecting-uaegtm-with-claude', 'hc_integrations-and-mcp', 'Connecting UAEGTM With Claude', 'How the Claude connection works: adding UAEGTM as a custom connector, signing in, choosing a workspace and permissions, and confirming paid steps.', 'Claude can use UAEGTM as a custom connector through MCP. Once connected, you can ask Claude to search UAEGTM, read profiles, build lists and, if you allow it, request reveals and exports you confirm in the chat.

> [!NOTE] The Claude connection has been connected and tested end to end, including confirmed reveals and exports, and opens with customer accounts at launch. Until then, Settings → Integrations says it isn''t available for your account, and the server address isn''t shown.

## What you''ll need

- A UAEGTM account and a workspace where you''re a member.
- A Claude plan that supports custom connectors. Check Anthropic''s current documentation for availability.
- UAEGTM''s server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In Claude: add a custom connector and paste UAEGTM''s server address.
2. Sign in: Claude opens UAEGTM''s sign-in page in your browser.
3. Choose a workspace: the connection works in one workspace only.
4. Choose permissions: tick what Claude may do. Reveals and exports start switched off.
5. Approve: you return to Claude, and the UAEGTM connector is ready.
:::

## Using it

- "Find founders of tech companies in Dubai with 11-50 employees."
- "Analyse my UAEGTM list ''Abu Dhabi clinics'': how many have a phone on file?"
- "What''s my UAEGTM credit balance?"

Claude chooses UAEGTM''s tools when your request needs them. Naming UAEGTM helps.

## Confirmed reveals

If you allowed reveals, Claude asks UAEGTM for a quote first and tells you the cost. Only when you agree does it confirm. The detail is then unlocked for your workspace in UAEGTM. Whether the value is also shown in Claude depends on a UAEGTM setting that''s off for now, so you''ll see it in UAEGTM.

## Exports

Claude can prepare an export of a list after you confirm the cost. The file is never sent through Claude: you download it from the Exports page in UAEGTM, free to re-download for 7 days.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**, or remove the connector in Claude. UAEGTM refuses the next request immediately.

> [!TIP] Use one connection per workspace. If you work in several workspaces, connect each one separately so it''s always clear where a search runs and whose credits a reveal uses.

## Next step

See exactly what each permission covers in [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).
', 'UAEGTM team', 'published', 0, 0, 58, '["claude","anthropic","mcp","connector","ai assistant"]', '["connecting-uaegtm-with-chatgpt","understanding-mcp-tools-and-permissions","understanding-the-uaegtm-mcp-integration"]', 'Connecting UAEGTM With Claude Through MCP | UAEGTM', 'How to connect UAEGTM to Claude as a custom connector: sign in, pick a workspace and permissions, and use UAEGTM searches and confirmed reveals in Claude.', 'connecting uaegtm with claude how the claude connection works adding uaegtm as a custom connector signing in choosing a workspace and permissions and confirming paid steps claude anthropic mcp connector ai assistant integrations mcp claude can use uaegtm as a custom connector through mcp once connected you can ask claude to search uaegtm read profiles build lists and if you allow it request reveals and exports you confirm in the chat the claude connection has been connected and tested end to end including confirmed reveals and exports and opens with customer accounts at launch until then settings integrations says it isn''t available for your account and the server address isn''t shown what you''ll need a uaegtm account and a workspace where you''re a member a claude plan that supports custom connectors check anthropic''s current documentation for availability uaegtm''s server address shown in settings integrations ai assistants mcp once connections are available connecting in claude add a custom connector and paste uaegtm''s server address sign in claude opens uaegtm''s sign-in page in your browser choose a workspace the connection works in one workspace only choose permissions tick what claude may do reveals and exports start switched off approve you return to claude and the uaegtm connector is ready using it find founders of tech companies in dubai with 11-50 employees analyse my uaegtm list ''abu dhabi clinics'' how many have a phone on file what''s my uaegtm credit balance claude chooses uaegtm''s tools when your request needs them naming uaegtm helps confirmed reveals if you allowed reveals claude asks uaegtm for a quote first and tells you the cost only when you agree does it confirm the detail is then unlocked for your workspace in uaegtm whether the value is also shown in claude depends on a uaegtm setting that''s off for now so you''ll see it in uaegtm exports claude can prepare an export of a list after you confirm the cost the file is never sent through claude you download it from the exports page in uaegtm free to re-download for 7 days disconnecting disconnect in settings integrations ai assistants mcp or remove the connector in claude uaegtm refuses the next request immediately use one connection per workspace if you work in several workspaces connect each one separately so it''s always clear where a search runs and whose credits a reveal uses next step see exactly what each permission covers in understanding mcp tools and permissions', 373, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_connecting-uaegtm-with-claude', 'ha_connecting-uaegtm-with-claude', 'Connecting UAEGTM With Claude', 'How the Claude connection works: adding UAEGTM as a custom connector, signing in, choosing a workspace and permissions, and confirming paid steps.', 'Claude can use UAEGTM as a custom connector through MCP. Once connected, you can ask Claude to search UAEGTM, read profiles, build lists and, if you allow it, request reveals and exports you confirm in the chat.

> [!NOTE] The Claude connection has been connected and tested end to end, including confirmed reveals and exports, and opens with customer accounts at launch. Until then, Settings → Integrations says it isn''t available for your account, and the server address isn''t shown.

## What you''ll need

- A UAEGTM account and a workspace where you''re a member.
- A Claude plan that supports custom connectors. Check Anthropic''s current documentation for availability.
- UAEGTM''s server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In Claude: add a custom connector and paste UAEGTM''s server address.
2. Sign in: Claude opens UAEGTM''s sign-in page in your browser.
3. Choose a workspace: the connection works in one workspace only.
4. Choose permissions: tick what Claude may do. Reveals and exports start switched off.
5. Approve: you return to Claude, and the UAEGTM connector is ready.
:::

## Using it

- "Find founders of tech companies in Dubai with 11-50 employees."
- "Analyse my UAEGTM list ''Abu Dhabi clinics'': how many have a phone on file?"
- "What''s my UAEGTM credit balance?"

Claude chooses UAEGTM''s tools when your request needs them. Naming UAEGTM helps.

## Confirmed reveals

If you allowed reveals, Claude asks UAEGTM for a quote first and tells you the cost. Only when you agree does it confirm. The detail is then unlocked for your workspace in UAEGTM. Whether the value is also shown in Claude depends on a UAEGTM setting that''s off for now, so you''ll see it in UAEGTM.

## Exports

Claude can prepare an export of a list after you confirm the cost. The file is never sent through Claude: you download it from the Exports page in UAEGTM, free to re-download for 7 days.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**, or remove the connector in Claude. UAEGTM refuses the next request immediately.

> [!TIP] Use one connection per workspace. If you work in several workspaces, connect each one separately so it''s always clear where a search runs and whose credits a reveal uses.

## Next step

See exactly what each permission covers in [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).
', '{"slug":"connecting-uaegtm-with-claude","categoryId":"hc_integrations-and-mcp","tags":["claude","anthropic","mcp","connector","ai assistant"],"related":["connecting-uaegtm-with-chatgpt","understanding-mcp-tools-and-permissions","understanding-the-uaegtm-mcp-integration"],"seoTitle":"Connecting UAEGTM With Claude Through MCP | UAEGTM","metaDescription":"How to connect UAEGTM to Claude as a custom connector: sign in, pick a workspace and permissions, and use UAEGTM searches and confirmed reveals in Claude."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-mcp-tools-and-permissions', 'understanding-mcp-tools-and-permissions', 'hc_integrations-and-mcp', 'Understanding MCP Tools and Permissions', 'Every UAEGTM MCP tool, the permission each needs, which permissions are on by default, and the checks UAEGTM runs on every call.', 'When you connect an assistant, you choose permissions on UAEGTM''s consent page. Each permission unlocks a group of tools.

## Permissions and their tools

| Permission | Default | Tools |
|---|---|---|
| Search and read | Always on | search_people, search_companies, search_local_businesses, get_person_profile, get_company_profile, get_local_business_profile, list_saved_lists, get_list_records, analyze_list, get_credit_balance, get_credit_usage |
| Build lists | On | create_list, add_records_to_list |
| Reveal contacts | Off | reveal_person_email, reveal_person_phone |
| Export | Off | prepare_export |

## What the tools return

- **Searches** return records with which channels are on file, never email or phone values.
- **Profiles** return a record''s details. Contact values appear only if your workspace already unlocked them and UAEGTM allows returning them to assistants, which is off for now.
- **analyze_list** returns counts and breakdowns for a list, never values.
- **get_credit_balance** includes the current reveal prices, limits and whether spending is paused.
- **get_credit_usage** shows usage by product, and by member only for owners and admins.

## Paid tools

reveal_person_email, reveal_person_phone and prepare_export always take two calls. The first returns the cost and a confirmation token and charges nothing. The second, after you agree, confirms. Already-unlocked fields cost nothing. An email reveal is checked before charging, and an undeliverable email costs nothing.

## Checks on every call

Before any tool runs, UAEGTM checks that:

:::steps
1. MCP is switched on for UAEGTM.
2. Your connection is still active; disconnecting applies immediately.
3. The tool is allowed and you granted its permission.
4. Sign-in and launch controls allow you to use UAEGTM.
5. You''re still a member of the workspace, and it''s active.
6. The connection is within its rate limit.
:::

Then the tool uses the same services as the app, including your role''s permissions, the workspace''s security policies and spending limits.

> [!NOTE] Security policies apply to assistants too. If your owner limits reveals to owners and admins, a member''s assistant can''t reveal either.

## Changing permissions

To change what an assistant may do, disconnect it and connect again, choosing the permissions you want. See [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).

## Next step

Fix common connection problems in [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).
', 'UAEGTM team', 'published', 0, 0, 59, '["mcp tools","permissions","scopes","reveal","export"]', '["understanding-the-uaegtm-mcp-integration","managing-connected-application-permissions","connecting-uaegtm-with-claude"]', 'Understanding UAEGTM MCP Tools and Permissions | UAEGTM', 'Every UAEGTM MCP tool and the permission it needs: search and read, list building, confirmed reveals and exports, the defaults and checks on every call.', 'understanding mcp tools and permissions every uaegtm mcp tool the permission each needs which permissions are on by default and the checks uaegtm runs on every call mcp tools permissions scopes reveal export integrations mcp when you connect an assistant you choose permissions on uaegtm''s consent page each permission unlocks a group of tools permissions and their tools permission default tools search and read always on search people search companies search local businesses get person profile get company profile get local business profile list saved lists get list records analyze list get credit balance get credit usage build lists on create list add records to list reveal contacts off reveal person email reveal person phone export off prepare export what the tools return searches return records with which channels are on file never email or phone values profiles return a record''s details contact values appear only if your workspace already unlocked them and uaegtm allows returning them to assistants which is off for now analyze list returns counts and breakdowns for a list never values get credit balance includes the current reveal prices limits and whether spending is paused get credit usage shows usage by product and by member only for owners and admins paid tools reveal person email reveal person phone and prepare export always take two calls the first returns the cost and a confirmation token and charges nothing the second after you agree confirms already-unlocked fields cost nothing an email reveal is checked before charging and an undeliverable email costs nothing checks on every call before any tool runs uaegtm checks that mcp is switched on for uaegtm your connection is still active disconnecting applies immediately the tool is allowed and you granted its permission sign-in and launch controls allow you to use uaegtm you''re still a member of the workspace and it''s active the connection is within its rate limit then the tool uses the same services as the app including your role''s permissions the workspace''s security policies and spending limits security policies apply to assistants too if your owner limits reveals to owners and admins a member''s assistant can''t reveal either changing permissions to change what an assistant may do disconnect it and connect again choosing the permissions you want see managing connected application permissions next step fix common connection problems in managing and troubleshooting integrations', 356, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-mcp-tools-and-permissions', 'ha_understanding-mcp-tools-and-permissions', 'Understanding MCP Tools and Permissions', 'Every UAEGTM MCP tool, the permission each needs, which permissions are on by default, and the checks UAEGTM runs on every call.', 'When you connect an assistant, you choose permissions on UAEGTM''s consent page. Each permission unlocks a group of tools.

## Permissions and their tools

| Permission | Default | Tools |
|---|---|---|
| Search and read | Always on | search_people, search_companies, search_local_businesses, get_person_profile, get_company_profile, get_local_business_profile, list_saved_lists, get_list_records, analyze_list, get_credit_balance, get_credit_usage |
| Build lists | On | create_list, add_records_to_list |
| Reveal contacts | Off | reveal_person_email, reveal_person_phone |
| Export | Off | prepare_export |

## What the tools return

- **Searches** return records with which channels are on file, never email or phone values.
- **Profiles** return a record''s details. Contact values appear only if your workspace already unlocked them and UAEGTM allows returning them to assistants, which is off for now.
- **analyze_list** returns counts and breakdowns for a list, never values.
- **get_credit_balance** includes the current reveal prices, limits and whether spending is paused.
- **get_credit_usage** shows usage by product, and by member only for owners and admins.

## Paid tools

reveal_person_email, reveal_person_phone and prepare_export always take two calls. The first returns the cost and a confirmation token and charges nothing. The second, after you agree, confirms. Already-unlocked fields cost nothing. An email reveal is checked before charging, and an undeliverable email costs nothing.

## Checks on every call

Before any tool runs, UAEGTM checks that:

:::steps
1. MCP is switched on for UAEGTM.
2. Your connection is still active; disconnecting applies immediately.
3. The tool is allowed and you granted its permission.
4. Sign-in and launch controls allow you to use UAEGTM.
5. You''re still a member of the workspace, and it''s active.
6. The connection is within its rate limit.
:::

Then the tool uses the same services as the app, including your role''s permissions, the workspace''s security policies and spending limits.

> [!NOTE] Security policies apply to assistants too. If your owner limits reveals to owners and admins, a member''s assistant can''t reveal either.

## Changing permissions

To change what an assistant may do, disconnect it and connect again, choosing the permissions you want. See [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).

## Next step

Fix common connection problems in [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).
', '{"slug":"understanding-mcp-tools-and-permissions","categoryId":"hc_integrations-and-mcp","tags":["mcp tools","permissions","scopes","reveal","export"],"related":["understanding-the-uaegtm-mcp-integration","managing-connected-application-permissions","connecting-uaegtm-with-claude"],"seoTitle":"Understanding UAEGTM MCP Tools and Permissions | UAEGTM","metaDescription":"Every UAEGTM MCP tool and the permission it needs: search and read, list building, confirmed reveals and exports, the defaults and checks on every call."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_managing-and-troubleshooting-integrations', 'managing-and-troubleshooting-integrations', 'hc_integrations-and-mcp', 'Managing and Troubleshooting Integrations', 'Check, reconnect and disconnect Slack, Google Sheets and AI assistant connections, and fix the most common problems with each.', 'Every integration is managed in **Settings → Integrations**. This article covers checking each one and fixing the usual problems.

## Slack

**Setting it up** (owner only): in Slack, create an app with Incoming Webhooks turned on, add it to the channel you want and copy the webhook address, which starts with https://hooks.slack.com/services/. In UAEGTM, choose **Connect Slack**, paste the address and pick what to post about: low credit balance, team changes and credit purchases. The address is stored encrypted and never shown again.

| Problem | Fix |
|---|---|
| Nothing arrives | Choose **Send a test message**. If it fails, the error is shown under the card |
| Wrong channel | Paste a new webhook address for the right channel |
| Too many messages | Untick the events you don''t need |
| Webhook removed in Slack | Paste a new address, or disconnect Slack |

## Google Sheets

| Problem | Fix |
|---|---|
| "Reconnect needed" | Choose **Reconnect Google Sheets** and allow access again |
| "Needs permission to create and edit" | Reconnect and keep the spreadsheet permission ticked |
| "You cancelled on Google''s page" | Choose Connect again and complete Google''s steps |
| "That sign-in took too long or was already used" | Start connecting again |
| A delivery failed | Retry from the Exports page, or download the same export as CSV, free within 7 days |

Nothing is charged twice when you retry or download instead.

## AI assistants

| Problem | Fix |
|---|---|
| "Isn''t available for your account yet" | Assistant connections open at launch |
| The assistant says access is refused | The connection was disconnected, you left the workspace, or a limit was reached. Connect again or check your role |
| A reveal is refused | Your role, a security policy, a spending limit or the balance stopped it. The assistant gets the same message as the app |
| Too many requests | The connection''s rate limit was reached. Wait a minute |
| Wrong workspace | Disconnect and connect again, choosing the right workspace |

## Disconnecting

- Slack: owners choose **Disconnect** on the Slack card.
- Google Sheets: each member disconnects their own account. Exported spreadsheets stay in Drive.
- Assistants: disconnect your own connection; owners can disconnect anyone''s. Access stops immediately.

> [!TIP] Review AI assistant connections once a month. The card shows when each was last used, so old connections are easy to spot and remove.

## Still stuck?

Open a support request from **Support** in the sidebar and say which integration, what you did and the message you saw. See [Contacting UAEGTM Support](/help/articles/contacting-uaegtm-support).
', 'UAEGTM team', 'published', 0, 0, 60, '["troubleshooting","slack","google sheets","mcp","reconnect"]', '["understanding-uaegtm-integrations","connecting-google-sheets","managing-connected-application-permissions"]', 'Managing and Troubleshooting UAEGTM Integrations | UAEGTM', 'Manage and fix UAEGTM integrations: test the Slack webhook, reconnect Google Sheets, retry deliveries and disconnect or reconnect AI assistants.', 'managing and troubleshooting integrations check reconnect and disconnect slack google sheets and ai assistant connections and fix the most common problems with each troubleshooting slack google sheets mcp reconnect integrations mcp every integration is managed in settings integrations this article covers checking each one and fixing the usual problems slack setting it up owner only in slack create an app with incoming webhooks turned on add it to the channel you want and copy the webhook address which starts with https hooks slack com services in uaegtm choose connect slack paste the address and pick what to post about low credit balance team changes and credit purchases the address is stored encrypted and never shown again problem fix nothing arrives choose send a test message if it fails the error is shown under the card wrong channel paste a new webhook address for the right channel too many messages untick the events you don''t need webhook removed in slack paste a new address or disconnect slack google sheets problem fix reconnect needed choose reconnect google sheets and allow access again needs permission to create and edit reconnect and keep the spreadsheet permission ticked you cancelled on google''s page choose connect again and complete google''s steps that sign-in took too long or was already used start connecting again a delivery failed retry from the exports page or download the same export as csv free within 7 days nothing is charged twice when you retry or download instead ai assistants problem fix isn''t available for your account yet assistant connections open at launch the assistant says access is refused the connection was disconnected you left the workspace or a limit was reached connect again or check your role a reveal is refused your role a security policy a spending limit or the balance stopped it the assistant gets the same message as the app too many requests the connection''s rate limit was reached wait a minute wrong workspace disconnect and connect again choosing the right workspace disconnecting slack owners choose disconnect on the slack card google sheets each member disconnects their own account exported spreadsheets stay in drive assistants disconnect your own connection owners can disconnect anyone''s access stops immediately review ai assistant connections once a month the card shows when each was last used so old connections are easy to spot and remove still stuck open a support request from support in the sidebar and say which integration what you did and the message you saw see contacting uaegtm support', 386, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_managing-and-troubleshooting-integrations', 'ha_managing-and-troubleshooting-integrations', 'Managing and Troubleshooting Integrations', 'Check, reconnect and disconnect Slack, Google Sheets and AI assistant connections, and fix the most common problems with each.', 'Every integration is managed in **Settings → Integrations**. This article covers checking each one and fixing the usual problems.

## Slack

**Setting it up** (owner only): in Slack, create an app with Incoming Webhooks turned on, add it to the channel you want and copy the webhook address, which starts with https://hooks.slack.com/services/. In UAEGTM, choose **Connect Slack**, paste the address and pick what to post about: low credit balance, team changes and credit purchases. The address is stored encrypted and never shown again.

| Problem | Fix |
|---|---|
| Nothing arrives | Choose **Send a test message**. If it fails, the error is shown under the card |
| Wrong channel | Paste a new webhook address for the right channel |
| Too many messages | Untick the events you don''t need |
| Webhook removed in Slack | Paste a new address, or disconnect Slack |

## Google Sheets

| Problem | Fix |
|---|---|
| "Reconnect needed" | Choose **Reconnect Google Sheets** and allow access again |
| "Needs permission to create and edit" | Reconnect and keep the spreadsheet permission ticked |
| "You cancelled on Google''s page" | Choose Connect again and complete Google''s steps |
| "That sign-in took too long or was already used" | Start connecting again |
| A delivery failed | Retry from the Exports page, or download the same export as CSV, free within 7 days |

Nothing is charged twice when you retry or download instead.

## AI assistants

| Problem | Fix |
|---|---|
| "Isn''t available for your account yet" | Assistant connections open at launch |
| The assistant says access is refused | The connection was disconnected, you left the workspace, or a limit was reached. Connect again or check your role |
| A reveal is refused | Your role, a security policy, a spending limit or the balance stopped it. The assistant gets the same message as the app |
| Too many requests | The connection''s rate limit was reached. Wait a minute |
| Wrong workspace | Disconnect and connect again, choosing the right workspace |

## Disconnecting

- Slack: owners choose **Disconnect** on the Slack card.
- Google Sheets: each member disconnects their own account. Exported spreadsheets stay in Drive.
- Assistants: disconnect your own connection; owners can disconnect anyone''s. Access stops immediately.

> [!TIP] Review AI assistant connections once a month. The card shows when each was last used, so old connections are easy to spot and remove.

## Still stuck?

Open a support request from **Support** in the sidebar and say which integration, what you did and the message you saw. See [Contacting UAEGTM Support](/help/articles/contacting-uaegtm-support).
', '{"slug":"managing-and-troubleshooting-integrations","categoryId":"hc_integrations-and-mcp","tags":["troubleshooting","slack","google sheets","mcp","reconnect"],"related":["understanding-uaegtm-integrations","connecting-google-sheets","managing-connected-application-permissions"],"seoTitle":"Managing and Troubleshooting UAEGTM Integrations | UAEGTM","metaDescription":"Manage and fix UAEGTM integrations: test the Slack webhook, reconnect Google Sheets, retry deliveries and disconnect or reconnect AI assistants."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');
