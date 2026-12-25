-- Help Center starter articles 21-40 (founder brief, 2026-12-25). GENERATED from content/help by
-- scripts/help/seed-sql.ts; content.test.ts checks it still matches. Later edits happen in Admin → Help Center.
-- Rollback: DELETE FROM help_revisions/help_articles WHERE id LIKE 'hr_%'/'ha_%' for these slugs.

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_searching-businesses-by-location', 'searching-businesses-by-location', 'hc_search-and-opportunity-finder', 'Searching Businesses by Location', 'Narrow any search to emirates and areas, the difference between HQ emirate, Location and Area, and how to exclude places you already cover.', 'Territory is usually the second question after "what kind of business?". Each UAEGTM search has a location filter, but they don''t all mean the same thing, so pick the one that matches your question.

## Which filter to use

| You want | Search | Filter |
|---|---|---|
| Shops, clinics or restaurants in a district | Local businesses | Emirate, then Area |
| Companies headquartered in an emirate | Companies | HQ emirate |
| International companies by home country | Companies | HQ country |
| People based in an emirate or place | People | Location |

## Local businesses: emirate, then area

:::steps
1. Choose the emirate: under **Emirate**, pick one or more. Choosing several matches any of them.
2. Narrow to areas: under **Area**, type part of a name, such as "Marina" or "Al Nahda", and choose it. The list shows places inside the emirates you picked.
3. Check the counts: each value shows how many businesses match your other filters, so you can see where a category is concentrated.
:::

> [!NOTE] A business is placed in an area only when its address matches a known place confidently. A business with an unclear address stays at the emirate level, so an area search can miss a few businesses that an emirate search finds.

## Companies: HQ emirate and HQ country

**HQ emirate** is where a company is headquartered in the UAE. A company headquartered in Dubai with a branch in Abu Dhabi appears under Dubai. **HQ country** is useful for finding international groups with a UAE presence.

## People: Location

**Location** is where the person is based. It accepts an emirate name, or a place within an emirate that UAEGTM recognises, including common alternative spellings. An unknown place returns no results rather than a loose match, so choose from the suggestions.

## Excluding places

Use **Exclude** on an emirate or area to leave it out. Typical uses:

- Another rep already covers Dubai: exclude Dubai, keep the northern emirates.
- You''ve worked through one area: exclude it and move to the next.

## Combining location with other filters

Location filters combine with everything else. "Category: Pharmacies, Emirate: Sharjah, Has: WhatsApp" finds pharmacies in Sharjah with WhatsApp on file. Save it from the toolbar to rerun later.

## Habibi can do this too

Ask on Home: "dental clinics in Abu Dhabi, Khalifa City". Habibi sets the emirate and area if it recognises them, and lists anything it couldn''t apply.

## Next step

Add channel and detail filters in [Using Business Information Filters](/help/articles/using-business-information-filters).
', 'UAEGTM team', 'published', 0, 0, 21, '["location","emirate","area","dubai","abu dhabi","territory"]', '["exploring-the-seven-emirates","searching-businesses-by-category","using-business-information-filters"]', 'Searching UAE Businesses by Emirate and Area | UAEGTM', 'How to search UAEGTM by location: emirates and areas for local businesses, HQ emirate for companies, Location for people, and excluding covered ground.', 'searching businesses by location narrow any search to emirates and areas the difference between hq emirate location and area and how to exclude places you already cover location emirate area dubai abu dhabi territory search opportunity finder territory is usually the second question after what kind of business each uaegtm search has a location filter but they don''t all mean the same thing so pick the one that matches your question which filter to use you want search filter shops clinics or restaurants in a district local businesses emirate then area companies headquartered in an emirate companies hq emirate international companies by home country companies hq country people based in an emirate or place people location local businesses emirate then area choose the emirate under emirate pick one or more choosing several matches any of them narrow to areas under area type part of a name such as marina or al nahda and choose it the list shows places inside the emirates you picked check the counts each value shows how many businesses match your other filters so you can see where a category is concentrated a business is placed in an area only when its address matches a known place confidently a business with an unclear address stays at the emirate level so an area search can miss a few businesses that an emirate search finds companies hq emirate and hq country hq emirate is where a company is headquartered in the uae a company headquartered in dubai with a branch in abu dhabi appears under dubai hq country is useful for finding international groups with a uae presence people location location is where the person is based it accepts an emirate name or a place within an emirate that uaegtm recognises including common alternative spellings an unknown place returns no results rather than a loose match so choose from the suggestions excluding places use exclude on an emirate or area to leave it out typical uses another rep already covers dubai exclude dubai keep the northern emirates you''ve worked through one area exclude it and move to the next combining location with other filters location filters combine with everything else category pharmacies emirate sharjah has whatsapp finds pharmacies in sharjah with whatsapp on file save it from the toolbar to rerun later habibi can do this too ask on home dental clinics in abu dhabi khalifa city habibi sets the emirate and area if it recognises them and lists anything it couldn''t apply next step add channel and detail filters in using business information filters', 390, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_searching-businesses-by-location', 'ha_searching-businesses-by-location', 'Searching Businesses by Location', 'Narrow any search to emirates and areas, the difference between HQ emirate, Location and Area, and how to exclude places you already cover.', 'Territory is usually the second question after "what kind of business?". Each UAEGTM search has a location filter, but they don''t all mean the same thing, so pick the one that matches your question.

## Which filter to use

| You want | Search | Filter |
|---|---|---|
| Shops, clinics or restaurants in a district | Local businesses | Emirate, then Area |
| Companies headquartered in an emirate | Companies | HQ emirate |
| International companies by home country | Companies | HQ country |
| People based in an emirate or place | People | Location |

## Local businesses: emirate, then area

:::steps
1. Choose the emirate: under **Emirate**, pick one or more. Choosing several matches any of them.
2. Narrow to areas: under **Area**, type part of a name, such as "Marina" or "Al Nahda", and choose it. The list shows places inside the emirates you picked.
3. Check the counts: each value shows how many businesses match your other filters, so you can see where a category is concentrated.
:::

> [!NOTE] A business is placed in an area only when its address matches a known place confidently. A business with an unclear address stays at the emirate level, so an area search can miss a few businesses that an emirate search finds.

## Companies: HQ emirate and HQ country

**HQ emirate** is where a company is headquartered in the UAE. A company headquartered in Dubai with a branch in Abu Dhabi appears under Dubai. **HQ country** is useful for finding international groups with a UAE presence.

## People: Location

**Location** is where the person is based. It accepts an emirate name, or a place within an emirate that UAEGTM recognises, including common alternative spellings. An unknown place returns no results rather than a loose match, so choose from the suggestions.

## Excluding places

Use **Exclude** on an emirate or area to leave it out. Typical uses:

- Another rep already covers Dubai: exclude Dubai, keep the northern emirates.
- You''ve worked through one area: exclude it and move to the next.

## Combining location with other filters

Location filters combine with everything else. "Category: Pharmacies, Emirate: Sharjah, Has: WhatsApp" finds pharmacies in Sharjah with WhatsApp on file. Save it from the toolbar to rerun later.

## Habibi can do this too

Ask on Home: "dental clinics in Abu Dhabi, Khalifa City". Habibi sets the emirate and area if it recognises them, and lists anything it couldn''t apply.

## Next step

Add channel and detail filters in [Using Business Information Filters](/help/articles/using-business-information-filters).
', '{"slug":"searching-businesses-by-location","categoryId":"hc_search-and-opportunity-finder","tags":["location","emirate","area","dubai","abu dhabi","territory"],"related":["exploring-the-seven-emirates","searching-businesses-by-category","using-business-information-filters"],"seoTitle":"Searching UAE Businesses by Emirate and Area | UAEGTM","metaDescription":"How to search UAEGTM by location: emirates and areas for local businesses, HQ emirate for companies, Location for people, and excluding covered ground."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_using-business-information-filters', 'using-business-information-filters', 'hc_search-and-opportunity-finder', 'Using Business Information Filters', 'The detail filters in each search: Has, size and employee ranges, revenue, founding year, rating and reviews, and when each one helps.', 'Category and location tell you what and where. Business information filters tell you which ones are worth your time: big enough, established enough, or reachable through the channel you plan to use.

## Filters by search

| Search | Detail filters |
|---|---|
| Companies | Company size, Employees, Annual revenue, Founded, Has |
| People | Seniority, Job function, Employer size, Headcount, Technologies, Has |
| Local businesses | Has, Doesn''t have, Rating & reviews |

## Size and age

- **Company size** uses size bands, such as 51-200 employees. It''s the quickest way to match your ideal account size.
- **Employees** (Companies) and **Headcount** (People) take an exact range, for example 50 to 500.
- **Founded** takes a range of years. Use it to target young companies that are still buying their first tools, or established ones with budget.
- **Annual revenue** takes a range, where the source states revenue.

> [!WARNING] Range filters only match records that hold the figure. Revenue is often missing, so a revenue filter can shrink a list sharply. Try the search with and without it and compare the counts.

## Has

**Has** keeps records with every channel you choose on file. In People search this includes business email, direct phone, company phone and LinkedIn; in Companies, website, LinkedIn, phone, general email, Facebook and X; in Local businesses, website, phone, email, WhatsApp and social profiles. "On file" never reveals the value. Read [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).

## Technologies

In People search, **Technologies** finds people whose employer uses a technology UAEGTM holds as a tag. It matches the tag name exactly, so choose from the suggestions.

## Rating and reviews

In Local businesses, **Rating & reviews** sets a minimum rating and a minimum number of reviews, from what the source stated. A minimum review count is a simple way to focus on established businesses.

## A worked example

You sell payroll software to growing companies:

:::steps
1. Companies: set Company size to 51-200 and 201-500.
2. Founded: from 2015, for companies still building their back office.
3. HQ emirate: Dubai and Abu Dhabi.
4. Has: website, so you can research each company before you call.
5. People: open the companies and look for Job function **Finance** or **Human resources**.
:::

## Too few results?

Remove the narrowest filter first, usually a range. Then check the counts beside each filter value to see which choice is cutting the list. [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems) has more.

## Next step

Learn the gap-finding filter in [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).
', 'UAEGTM team', 'published', 0, 0, 22, '["filters","has","employees","revenue","founded","rating","reviews"]', '["understanding-has-and-doesnt-have-filters","how-uaegtm-search-works","understanding-data-availability-and-limitations"]', 'Using Business Information Filters in UAEGTM | UAEGTM', 'How to use UAEGTM''s detail filters: Has, company size, employees, annual revenue, founding year, headcount, technologies, ratings and review counts.', 'using business information filters the detail filters in each search has size and employee ranges revenue founding year rating and reviews and when each one helps filters has employees revenue founded rating reviews search opportunity finder category and location tell you what and where business information filters tell you which ones are worth your time big enough established enough or reachable through the channel you plan to use filters by search search detail filters companies company size employees annual revenue founded has people seniority job function employer size headcount technologies has local businesses has doesn''t have rating reviews size and age company size uses size bands such as 51-200 employees it''s the quickest way to match your ideal account size employees companies and headcount people take an exact range for example 50 to 500 founded takes a range of years use it to target young companies that are still buying their first tools or established ones with budget annual revenue takes a range where the source states revenue range filters only match records that hold the figure revenue is often missing so a revenue filter can shrink a list sharply try the search with and without it and compare the counts has has keeps records with every channel you choose on file in people search this includes business email direct phone company phone and linkedin in companies website linkedin phone general email facebook and x in local businesses website phone email whatsapp and social profiles on file never reveals the value read understanding has and doesn''t have filters technologies in people search technologies finds people whose employer uses a technology uaegtm holds as a tag it matches the tag name exactly so choose from the suggestions rating and reviews in local businesses rating reviews sets a minimum rating and a minimum number of reviews from what the source stated a minimum review count is a simple way to focus on established businesses a worked example you sell payroll software to growing companies companies set company size to 51-200 and 201-500 founded from 2015 for companies still building their back office hq emirate dubai and abu dhabi has website so you can research each company before you call people open the companies and look for job function finance or human resources too few results remove the narrowest filter first usually a range then check the counts beside each filter value to see which choice is cutting the list troubleshooting search problems has more next step learn the gap-finding filter in understanding has and doesn''t have filters', 389, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_using-business-information-filters', 'ha_using-business-information-filters', 'Using Business Information Filters', 'The detail filters in each search: Has, size and employee ranges, revenue, founding year, rating and reviews, and when each one helps.', 'Category and location tell you what and where. Business information filters tell you which ones are worth your time: big enough, established enough, or reachable through the channel you plan to use.

## Filters by search

| Search | Detail filters |
|---|---|
| Companies | Company size, Employees, Annual revenue, Founded, Has |
| People | Seniority, Job function, Employer size, Headcount, Technologies, Has |
| Local businesses | Has, Doesn''t have, Rating & reviews |

## Size and age

- **Company size** uses size bands, such as 51-200 employees. It''s the quickest way to match your ideal account size.
- **Employees** (Companies) and **Headcount** (People) take an exact range, for example 50 to 500.
- **Founded** takes a range of years. Use it to target young companies that are still buying their first tools, or established ones with budget.
- **Annual revenue** takes a range, where the source states revenue.

> [!WARNING] Range filters only match records that hold the figure. Revenue is often missing, so a revenue filter can shrink a list sharply. Try the search with and without it and compare the counts.

## Has

**Has** keeps records with every channel you choose on file. In People search this includes business email, direct phone, company phone and LinkedIn; in Companies, website, LinkedIn, phone, general email, Facebook and X; in Local businesses, website, phone, email, WhatsApp and social profiles. "On file" never reveals the value. Read [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).

## Technologies

In People search, **Technologies** finds people whose employer uses a technology UAEGTM holds as a tag. It matches the tag name exactly, so choose from the suggestions.

## Rating and reviews

In Local businesses, **Rating & reviews** sets a minimum rating and a minimum number of reviews, from what the source stated. A minimum review count is a simple way to focus on established businesses.

## A worked example

You sell payroll software to growing companies:

:::steps
1. Companies: set Company size to 51-200 and 201-500.
2. Founded: from 2015, for companies still building their back office.
3. HQ emirate: Dubai and Abu Dhabi.
4. Has: website, so you can research each company before you call.
5. People: open the companies and look for Job function **Finance** or **Human resources**.
:::

## Too few results?

Remove the narrowest filter first, usually a range. Then check the counts beside each filter value to see which choice is cutting the list. [Troubleshooting Search Problems](/help/articles/troubleshooting-search-problems) has more.

## Next step

Learn the gap-finding filter in [Understanding Has and Doesn''t Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).
', '{"slug":"using-business-information-filters","categoryId":"hc_search-and-opportunity-finder","tags":["filters","has","employees","revenue","founded","rating","reviews"],"related":["understanding-has-and-doesnt-have-filters","how-uaegtm-search-works","understanding-data-availability-and-limitations"],"seoTitle":"Using Business Information Filters in UAEGTM | UAEGTM","metaDescription":"How to use UAEGTM''s detail filters: Has, company size, employees, annual revenue, founding year, headcount, technologies, ratings and review counts."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-has-and-doesnt-have-filters', 'understanding-has-and-doesnt-have-filters', 'hc_search-and-opportunity-finder', 'Understanding Has and Doesn''t Have Filters', 'How Has and Doesn''t have work, how they combine, what "not on file" really means, and practical combinations for sales teams and agencies.', '**Has** and **Doesn''t have** filter records by the channels on file. They answer two different questions: "can I reach this business the way I want?" and "is something missing that I could help with?".

## Has

Has keeps only records with **every** channel you choose on file.

- Has: Phone, finds businesses with a phone number on file.
- Has: Phone and WhatsApp, finds businesses with both.

It''s available in all three searches. Use it to build lists you can actually work, for example people with a business email or a direct phone on file.

## Doesn''t have

Doesn''t have keeps only records with **none** of the channels you choose on file. It''s available in the Local businesses search and is the heart of Opportunity Finder.

- Doesn''t have: Website, finds businesses with no website on file.
- Doesn''t have: Website and Instagram, finds businesses with neither.

## Combining the two

| Has | Doesn''t have | Finds | Useful for |
|---|---|---|---|
| Instagram | Website | Active on social, no site | Web design agencies |
| Phone | WhatsApp | Reachable by phone, no WhatsApp on file | WhatsApp Business setup |
| Website | Instagram | A site but no Instagram | Social media agencies |
| Phone, Website | Email | No email on file | Email marketing tools |

A channel can''t be in both at once: choosing it in one removes it from the other.

## What "not on file" means

"Doesn''t have website" means our record doesn''t hold a website for that business. The business may still have one that our sources didn''t capture, or one it launched after we collected the record. Treat results as a shortlist to check, not a verdict.

> [!TIP] Before you pitch "you don''t have a website", search the business''s name online. It takes seconds and protects your credibility.

## On file is free; values cost credits

Both filters work on markers, so they''re free. The phone number or email itself is revealed only when you choose **Reveal**, with the cost shown first. Websites and social links are business information and appear without a reveal.

## How counts behave

Adding channels to Has or Doesn''t have narrows the result, and the count updates. If a combination returns very few records, remove one channel at a time to see which one cuts the most.

## Next step

Put these filters to work in [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).
', 'UAEGTM team', 'published', 1, 0, 23, '["has","doesnt have","channels","on file","opportunity finder"]', '["understanding-business-contact-channels","finding-businesses-with-missing-online-channels","what-is-opportunity-finder"]', 'Understanding Has and Doesn''t Have Filters | UAEGTM', 'How UAEGTM''s Has and Doesn''t have filters work, how they combine, what "not on file" means, and useful combinations for prospecting and agencies.', 'understanding has and doesn''t have filters how has and doesn''t have work how they combine what not on file really means and practical combinations for sales teams and agencies has doesnt have channels on file opportunity finder search opportunity finder has and doesn''t have filter records by the channels on file they answer two different questions can i reach this business the way i want and is something missing that i could help with has has keeps only records with every channel you choose on file has phone finds businesses with a phone number on file has phone and whatsapp finds businesses with both it''s available in all three searches use it to build lists you can actually work for example people with a business email or a direct phone on file doesn''t have doesn''t have keeps only records with none of the channels you choose on file it''s available in the local businesses search and is the heart of opportunity finder doesn''t have website finds businesses with no website on file doesn''t have website and instagram finds businesses with neither combining the two has doesn''t have finds useful for instagram website active on social no site web design agencies phone whatsapp reachable by phone no whatsapp on file whatsapp business setup website instagram a site but no instagram social media agencies phone website email no email on file email marketing tools a channel can''t be in both at once choosing it in one removes it from the other what not on file means doesn''t have website means our record doesn''t hold a website for that business the business may still have one that our sources didn''t capture or one it launched after we collected the record treat results as a shortlist to check not a verdict before you pitch you don''t have a website search the business''s name online it takes seconds and protects your credibility on file is free values cost credits both filters work on markers so they''re free the phone number or email itself is revealed only when you choose reveal with the cost shown first websites and social links are business information and appear without a reveal how counts behave adding channels to has or doesn''t have narrows the result and the count updates if a combination returns very few records remove one channel at a time to see which one cuts the most next step put these filters to work in finding businesses with missing online channels', 373, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-has-and-doesnt-have-filters', 'ha_understanding-has-and-doesnt-have-filters', 'Understanding Has and Doesn''t Have Filters', 'How Has and Doesn''t have work, how they combine, what "not on file" really means, and practical combinations for sales teams and agencies.', '**Has** and **Doesn''t have** filter records by the channels on file. They answer two different questions: "can I reach this business the way I want?" and "is something missing that I could help with?".

## Has

Has keeps only records with **every** channel you choose on file.

- Has: Phone, finds businesses with a phone number on file.
- Has: Phone and WhatsApp, finds businesses with both.

It''s available in all three searches. Use it to build lists you can actually work, for example people with a business email or a direct phone on file.

## Doesn''t have

Doesn''t have keeps only records with **none** of the channels you choose on file. It''s available in the Local businesses search and is the heart of Opportunity Finder.

- Doesn''t have: Website, finds businesses with no website on file.
- Doesn''t have: Website and Instagram, finds businesses with neither.

## Combining the two

| Has | Doesn''t have | Finds | Useful for |
|---|---|---|---|
| Instagram | Website | Active on social, no site | Web design agencies |
| Phone | WhatsApp | Reachable by phone, no WhatsApp on file | WhatsApp Business setup |
| Website | Instagram | A site but no Instagram | Social media agencies |
| Phone, Website | Email | No email on file | Email marketing tools |

A channel can''t be in both at once: choosing it in one removes it from the other.

## What "not on file" means

"Doesn''t have website" means our record doesn''t hold a website for that business. The business may still have one that our sources didn''t capture, or one it launched after we collected the record. Treat results as a shortlist to check, not a verdict.

> [!TIP] Before you pitch "you don''t have a website", search the business''s name online. It takes seconds and protects your credibility.

## On file is free; values cost credits

Both filters work on markers, so they''re free. The phone number or email itself is revealed only when you choose **Reveal**, with the cost shown first. Websites and social links are business information and appear without a reveal.

## How counts behave

Adding channels to Has or Doesn''t have narrows the result, and the count updates. If a combination returns very few records, remove one channel at a time to see which one cuts the most.

## Next step

Put these filters to work in [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).
', '{"slug":"understanding-has-and-doesnt-have-filters","categoryId":"hc_search-and-opportunity-finder","tags":["has","doesnt have","channels","on file","opportunity finder"],"related":["understanding-business-contact-channels","finding-businesses-with-missing-online-channels","what-is-opportunity-finder"],"seoTitle":"Understanding Has and Doesn''t Have Filters | UAEGTM","metaDescription":"How UAEGTM''s Has and Doesn''t have filters work, how they combine, what \"not on file\" means, and useful combinations for prospecting and agencies."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-is-opportunity-finder', 'what-is-opportunity-finder', 'hc_search-and-opportunity-finder', 'What Is Opportunity Finder?', 'Opportunity Finder is the Local businesses search arranged around gaps: find businesses missing a website, social presence or other channel.', 'Opportunity Finder helps you find local businesses that are missing something you can provide, such as a website, an Instagram presence or WhatsApp. It''s in the sidebar under **Search & discover**, and opens as **Find Business Opportunities in the UAE**.

## How it relates to Local businesses

Opportunity Finder uses the same local business records and the same search as **Local businesses**. The difference is the layout: it puts **Has** and **Doesn''t have** first and shows the channels in columns, so gaps stand out.

| | Local businesses | Opportunity Finder |
|---|---|---|
| Records | Local businesses | The same records |
| Focus | Finding businesses | Finding gaps |
| Key filters | Category, Emirate, Area | Business category, Has, Doesn''t have |
| Columns | Business details | Phone, Email, Website, Social media, Rating, Reviews |

## Filters

- **Business category**: the kind of business, such as beauty salons.
- **Emirate** and **Area**: where it is.
- **Has**: channels that must be on file, so you can reach the business.
- **Doesn''t have**: channels that must be missing: the gap.
- **Rating & reviews**: minimums, from what the source stated.

## Who uses it

- **Web agencies**: businesses with Instagram or phone but no website.
- **Social media agencies**: businesses with a website but no Instagram or TikTok.
- **WhatsApp and messaging tools**: businesses with a phone but no WhatsApp on file.
- **Review and reputation tools**: businesses with few reviews in a busy category.

## A first opportunity search

:::steps
1. Open Opportunity Finder from the sidebar.
2. Pick a category: for example, beauty salons.
3. Pick a place: Dubai, and an area if you serve only part of the city.
4. Set the gap: Doesn''t have **Website**.
5. Make it reachable: Has **Phone** or **Instagram**.
6. Save it: tick the businesses to add them to a list, or save the search from the toolbar.
:::

## What it doesn''t show

Opportunity Finder shows only facts in the search index and ratings and review counts stated by the source. It doesn''t estimate business size or revenue, score businesses, or explain why a channel is missing. "Not on file" means our record doesn''t hold it.

## Habibi

Choose the Habibi button in the toolbar to describe the gap in plain English, for example "cafés in Sharjah with Instagram but no website".

## Next step

See ready combinations in [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).
', 'UAEGTM team', 'published', 1, 0, 24, '["opportunity finder","gaps","local businesses","agencies","doesnt have"]', '["finding-businesses-with-missing-online-channels","understanding-opportunity-matching","understanding-has-and-doesnt-have-filters"]', 'What Is Opportunity Finder? Find UAE Business Gaps | UAEGTM', 'Opportunity Finder is UAEGTM''s search for gaps: local businesses missing a website, social profile or other channel, by category, emirate and area.', 'what is opportunity finder opportunity finder is the local businesses search arranged around gaps find businesses missing a website social presence or other channel opportunity finder gaps local businesses agencies doesnt have search opportunity finder opportunity finder helps you find local businesses that are missing something you can provide such as a website an instagram presence or whatsapp it''s in the sidebar under search discover and opens as find business opportunities in the uae how it relates to local businesses opportunity finder uses the same local business records and the same search as local businesses the difference is the layout it puts has and doesn''t have first and shows the channels in columns so gaps stand out local businesses opportunity finder records local businesses the same records focus finding businesses finding gaps key filters category emirate area business category has doesn''t have columns business details phone email website social media rating reviews filters business category the kind of business such as beauty salons emirate and area where it is has channels that must be on file so you can reach the business doesn''t have channels that must be missing the gap rating reviews minimums from what the source stated who uses it web agencies businesses with instagram or phone but no website social media agencies businesses with a website but no instagram or tiktok whatsapp and messaging tools businesses with a phone but no whatsapp on file review and reputation tools businesses with few reviews in a busy category a first opportunity search open opportunity finder from the sidebar pick a category for example beauty salons pick a place dubai and an area if you serve only part of the city set the gap doesn''t have website make it reachable has phone or instagram save it tick the businesses to add them to a list or save the search from the toolbar what it doesn''t show opportunity finder shows only facts in the search index and ratings and review counts stated by the source it doesn''t estimate business size or revenue score businesses or explain why a channel is missing not on file means our record doesn''t hold it habibi choose the habibi button in the toolbar to describe the gap in plain english for example cafes in sharjah with instagram but no website next step see ready combinations in finding businesses with missing online channels', 361, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-is-opportunity-finder', 'ha_what-is-opportunity-finder', 'What Is Opportunity Finder?', 'Opportunity Finder is the Local businesses search arranged around gaps: find businesses missing a website, social presence or other channel.', 'Opportunity Finder helps you find local businesses that are missing something you can provide, such as a website, an Instagram presence or WhatsApp. It''s in the sidebar under **Search & discover**, and opens as **Find Business Opportunities in the UAE**.

## How it relates to Local businesses

Opportunity Finder uses the same local business records and the same search as **Local businesses**. The difference is the layout: it puts **Has** and **Doesn''t have** first and shows the channels in columns, so gaps stand out.

| | Local businesses | Opportunity Finder |
|---|---|---|
| Records | Local businesses | The same records |
| Focus | Finding businesses | Finding gaps |
| Key filters | Category, Emirate, Area | Business category, Has, Doesn''t have |
| Columns | Business details | Phone, Email, Website, Social media, Rating, Reviews |

## Filters

- **Business category**: the kind of business, such as beauty salons.
- **Emirate** and **Area**: where it is.
- **Has**: channels that must be on file, so you can reach the business.
- **Doesn''t have**: channels that must be missing: the gap.
- **Rating & reviews**: minimums, from what the source stated.

## Who uses it

- **Web agencies**: businesses with Instagram or phone but no website.
- **Social media agencies**: businesses with a website but no Instagram or TikTok.
- **WhatsApp and messaging tools**: businesses with a phone but no WhatsApp on file.
- **Review and reputation tools**: businesses with few reviews in a busy category.

## A first opportunity search

:::steps
1. Open Opportunity Finder from the sidebar.
2. Pick a category: for example, beauty salons.
3. Pick a place: Dubai, and an area if you serve only part of the city.
4. Set the gap: Doesn''t have **Website**.
5. Make it reachable: Has **Phone** or **Instagram**.
6. Save it: tick the businesses to add them to a list, or save the search from the toolbar.
:::

## What it doesn''t show

Opportunity Finder shows only facts in the search index and ratings and review counts stated by the source. It doesn''t estimate business size or revenue, score businesses, or explain why a channel is missing. "Not on file" means our record doesn''t hold it.

## Habibi

Choose the Habibi button in the toolbar to describe the gap in plain English, for example "cafés in Sharjah with Instagram but no website".

## Next step

See ready combinations in [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).
', '{"slug":"what-is-opportunity-finder","categoryId":"hc_search-and-opportunity-finder","tags":["opportunity finder","gaps","local businesses","agencies","doesnt have"],"related":["finding-businesses-with-missing-online-channels","understanding-opportunity-matching","understanding-has-and-doesnt-have-filters"],"seoTitle":"What Is Opportunity Finder? Find UAE Business Gaps | UAEGTM","metaDescription":"Opportunity Finder is UAEGTM''s search for gaps: local businesses missing a website, social profile or other channel, by category, emirate and area."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_finding-businesses-with-missing-online-channels', 'finding-businesses-with-missing-online-channels', 'hc_search-and-opportunity-finder', 'Finding Businesses With Missing Online Channels', 'Step-by-step searches for businesses without a website, social profile, email or WhatsApp, and how to check results before you reach out.', 'A missing channel is one of the clearest reasons to contact a business: there''s a specific gap you can close. This article walks through the most common gap searches in **Opportunity Finder**.

## No website, but active elsewhere

The classic search for web designers and website builders.

:::steps
1. Open Opportunity Finder and choose a category, such as restaurants.
2. Choose the emirate and, if you like, an area.
3. Doesn''t have: Website.
4. Has: Instagram or Phone. A business with neither is hard to reach and may be less active.
5. Rating & reviews: set a minimum review count, such as 20, to focus on established businesses.
:::

## Website, but no social presence

For social media agencies. Has: **Website**. Doesn''t have: **Instagram** and **TikTok**. Businesses that invested in a site but not in social are often open to help with it.

## Phone, but no WhatsApp

For WhatsApp Business setup and messaging tools. Has: **Phone**. Doesn''t have: **WhatsApp**.

## No email on file

For email marketing tools and CRM setup. Has: **Website** and **Phone**. Doesn''t have: **Email**.

## Few reviews in a busy category

For reputation tools. Pick a category and an area. Sort or scan the **Reviews** column for businesses with low counts compared with their neighbours.

## Check before you pitch

"Not on file" means our record doesn''t hold the channel. Before contacting a business about a gap:

- Search the business name online to confirm the gap is real.
- Check whether it opened, moved or rebranded recently.
- Look at its existing channels so your message is specific.

> [!TIP] Open the business profile from the results. It shows the category, address and channels on file in one place, which makes a quick check faster.

## Turning results into a list

Tick the businesses you''ve checked and choose **Add to list**. Name lists by the gap and the place, such as "No website: Al Barsha salons", so your team knows what each list is for. Reveal phone numbers or emails only for the businesses you plan to contact; each reveal shows its cost first.

## Saving the search

Save the search from the toolbar. Reopening it runs it again on the latest data, so businesses that have since been placed in the category appear, and records removed for privacy drop out.

## Next step

Read [Understanding Opportunity Matching](/help/articles/understanding-opportunity-matching) for how results are chosen and what affects them.
', 'UAEGTM team', 'published', 0, 0, 25, '["missing website","no instagram","whatsapp","opportunity finder","agencies"]', '["what-is-opportunity-finder","understanding-has-and-doesnt-have-filters","understanding-opportunity-matching"]', 'Finding UAE Businesses With Missing Online Channels | UAEGTM', 'Find UAE local businesses without a website, Instagram, email or WhatsApp in Opportunity Finder, then check each result before you reach out.', 'finding businesses with missing online channels step-by-step searches for businesses without a website social profile email or whatsapp and how to check results before you reach out missing website no instagram whatsapp opportunity finder agencies search opportunity finder a missing channel is one of the clearest reasons to contact a business there''s a specific gap you can close this article walks through the most common gap searches in opportunity finder no website but active elsewhere the classic search for web designers and website builders open opportunity finder and choose a category such as restaurants choose the emirate and if you like an area doesn''t have website has instagram or phone a business with neither is hard to reach and may be less active rating reviews set a minimum review count such as 20 to focus on established businesses website but no social presence for social media agencies has website doesn''t have instagram and tiktok businesses that invested in a site but not in social are often open to help with it phone but no whatsapp for whatsapp business setup and messaging tools has phone doesn''t have whatsapp no email on file for email marketing tools and crm setup has website and phone doesn''t have email few reviews in a busy category for reputation tools pick a category and an area sort or scan the reviews column for businesses with low counts compared with their neighbours check before you pitch not on file means our record doesn''t hold the channel before contacting a business about a gap search the business name online to confirm the gap is real check whether it opened moved or rebranded recently look at its existing channels so your message is specific open the business profile from the results it shows the category address and channels on file in one place which makes a quick check faster turning results into a list tick the businesses you''ve checked and choose add to list name lists by the gap and the place such as no website al barsha salons so your team knows what each list is for reveal phone numbers or emails only for the businesses you plan to contact each reveal shows its cost first saving the search save the search from the toolbar reopening it runs it again on the latest data so businesses that have since been placed in the category appear and records removed for privacy drop out next step read understanding opportunity matching for how results are chosen and what affects them', 381, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_finding-businesses-with-missing-online-channels', 'ha_finding-businesses-with-missing-online-channels', 'Finding Businesses With Missing Online Channels', 'Step-by-step searches for businesses without a website, social profile, email or WhatsApp, and how to check results before you reach out.', 'A missing channel is one of the clearest reasons to contact a business: there''s a specific gap you can close. This article walks through the most common gap searches in **Opportunity Finder**.

## No website, but active elsewhere

The classic search for web designers and website builders.

:::steps
1. Open Opportunity Finder and choose a category, such as restaurants.
2. Choose the emirate and, if you like, an area.
3. Doesn''t have: Website.
4. Has: Instagram or Phone. A business with neither is hard to reach and may be less active.
5. Rating & reviews: set a minimum review count, such as 20, to focus on established businesses.
:::

## Website, but no social presence

For social media agencies. Has: **Website**. Doesn''t have: **Instagram** and **TikTok**. Businesses that invested in a site but not in social are often open to help with it.

## Phone, but no WhatsApp

For WhatsApp Business setup and messaging tools. Has: **Phone**. Doesn''t have: **WhatsApp**.

## No email on file

For email marketing tools and CRM setup. Has: **Website** and **Phone**. Doesn''t have: **Email**.

## Few reviews in a busy category

For reputation tools. Pick a category and an area. Sort or scan the **Reviews** column for businesses with low counts compared with their neighbours.

## Check before you pitch

"Not on file" means our record doesn''t hold the channel. Before contacting a business about a gap:

- Search the business name online to confirm the gap is real.
- Check whether it opened, moved or rebranded recently.
- Look at its existing channels so your message is specific.

> [!TIP] Open the business profile from the results. It shows the category, address and channels on file in one place, which makes a quick check faster.

## Turning results into a list

Tick the businesses you''ve checked and choose **Add to list**. Name lists by the gap and the place, such as "No website: Al Barsha salons", so your team knows what each list is for. Reveal phone numbers or emails only for the businesses you plan to contact; each reveal shows its cost first.

## Saving the search

Save the search from the toolbar. Reopening it runs it again on the latest data, so businesses that have since been placed in the category appear, and records removed for privacy drop out.

## Next step

Read [Understanding Opportunity Matching](/help/articles/understanding-opportunity-matching) for how results are chosen and what affects them.
', '{"slug":"finding-businesses-with-missing-online-channels","categoryId":"hc_search-and-opportunity-finder","tags":["missing website","no instagram","whatsapp","opportunity finder","agencies"],"related":["what-is-opportunity-finder","understanding-has-and-doesnt-have-filters","understanding-opportunity-matching"],"seoTitle":"Finding UAE Businesses With Missing Online Channels | UAEGTM","metaDescription":"Find UAE local businesses without a website, Instagram, email or WhatsApp in Opportunity Finder, then check each result before you reach out."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-opportunity-matching', 'understanding-opportunity-matching', 'hc_search-and-opportunity-finder', 'Understanding Opportunity Matching', 'How Opportunity Finder decides which businesses match: the rules behind Has and Doesn''t have, category and place matching, and what isn''t considered.', 'Opportunity Finder doesn''t guess. Every result matches your filters by plain rules applied to the facts in our records. Knowing the rules helps you trust the results and explain them to your team.

## The rules

| Filter | A business matches when |
|---|---|
| Business category | It''s placed in at least one of the categories you chose |
| Emirate | It''s placed in one of the emirates you chose |
| Area | It''s placed in one of the areas you chose |
| Has | Every channel you chose is on file |
| Doesn''t have | None of the channels you chose is on file |
| Rating & reviews | Its source-stated rating and review count meet your minimums |

All the filters you set must match together.

## What isn''t considered

Opportunity Finder works only with search-index facts and ratings and review counts stated by the source. It never uses:

- Estimates of business size, revenue or footfall.
- Scores, rankings or "likelihood to buy".
- Guesses about why a channel is missing.

So two businesses that both match are equal in UAEGTM''s eyes. Your own judgement, and a quick check of each business, decide which to contact first.

> [!NOTE] A business with no rating on file doesn''t match a rating minimum. If you set "rating 4 or more", businesses with no rating are left out, even if they''re excellent.

## Why a business you expected is missing

- It''s placed in a different category than you chose.
- Its address couldn''t be matched to an area, so it''s only at emirate level.
- A channel you put under Doesn''t have is on file for it.
- It was removed or restricted for privacy.

## Why results change

Each time you run or reopen a search, it runs on the latest published records. New sources can add businesses or channels; a channel added to a record moves it out of a "Doesn''t have" search; removed records disappear for every workspace.

## Counts

The result count is for your exact combination of filters. It''s exact unless labelled "about" or "at least". Precomputed counts are only used when they exactly match the filters you chose.

## Using matches responsibly

Treat a match as a reason to look, not a fact about the business. Verify the gap, keep your message relevant to it, and respect anyone who asks not to be contacted.

## Next step

Keep the businesses you''ve checked with [Saving Businesses From Search Results](/help/articles/saving-businesses-from-search-results).
', 'UAEGTM team', 'published', 0, 0, 26, '["opportunity matching","rules","results","opportunity finder","accuracy"]', '["what-is-opportunity-finder","understanding-has-and-doesnt-have-filters","understanding-data-availability-and-limitations"]', 'Understanding Opportunity Matching in UAEGTM | UAEGTM', 'How UAEGTM''s Opportunity Finder matches businesses: exact rules for channels, categories, places and ratings, what isn''t considered and why results change.', 'understanding opportunity matching how opportunity finder decides which businesses match the rules behind has and doesn''t have category and place matching and what isn''t considered opportunity matching rules results opportunity finder accuracy search opportunity finder opportunity finder doesn''t guess every result matches your filters by plain rules applied to the facts in our records knowing the rules helps you trust the results and explain them to your team the rules filter a business matches when business category it''s placed in at least one of the categories you chose emirate it''s placed in one of the emirates you chose area it''s placed in one of the areas you chose has every channel you chose is on file doesn''t have none of the channels you chose is on file rating reviews its source-stated rating and review count meet your minimums all the filters you set must match together what isn''t considered opportunity finder works only with search-index facts and ratings and review counts stated by the source it never uses estimates of business size revenue or footfall scores rankings or likelihood to buy guesses about why a channel is missing so two businesses that both match are equal in uaegtm''s eyes your own judgement and a quick check of each business decide which to contact first a business with no rating on file doesn''t match a rating minimum if you set rating 4 or more businesses with no rating are left out even if they''re excellent why a business you expected is missing it''s placed in a different category than you chose its address couldn''t be matched to an area so it''s only at emirate level a channel you put under doesn''t have is on file for it it was removed or restricted for privacy why results change each time you run or reopen a search it runs on the latest published records new sources can add businesses or channels a channel added to a record moves it out of a doesn''t have search removed records disappear for every workspace counts the result count is for your exact combination of filters it''s exact unless labelled about or at least precomputed counts are only used when they exactly match the filters you chose using matches responsibly treat a match as a reason to look not a fact about the business verify the gap keep your message relevant to it and respect anyone who asks not to be contacted next step keep the businesses you''ve checked with saving businesses from search results', 383, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-opportunity-matching', 'ha_understanding-opportunity-matching', 'Understanding Opportunity Matching', 'How Opportunity Finder decides which businesses match: the rules behind Has and Doesn''t have, category and place matching, and what isn''t considered.', 'Opportunity Finder doesn''t guess. Every result matches your filters by plain rules applied to the facts in our records. Knowing the rules helps you trust the results and explain them to your team.

## The rules

| Filter | A business matches when |
|---|---|
| Business category | It''s placed in at least one of the categories you chose |
| Emirate | It''s placed in one of the emirates you chose |
| Area | It''s placed in one of the areas you chose |
| Has | Every channel you chose is on file |
| Doesn''t have | None of the channels you chose is on file |
| Rating & reviews | Its source-stated rating and review count meet your minimums |

All the filters you set must match together.

## What isn''t considered

Opportunity Finder works only with search-index facts and ratings and review counts stated by the source. It never uses:

- Estimates of business size, revenue or footfall.
- Scores, rankings or "likelihood to buy".
- Guesses about why a channel is missing.

So two businesses that both match are equal in UAEGTM''s eyes. Your own judgement, and a quick check of each business, decide which to contact first.

> [!NOTE] A business with no rating on file doesn''t match a rating minimum. If you set "rating 4 or more", businesses with no rating are left out, even if they''re excellent.

## Why a business you expected is missing

- It''s placed in a different category than you chose.
- Its address couldn''t be matched to an area, so it''s only at emirate level.
- A channel you put under Doesn''t have is on file for it.
- It was removed or restricted for privacy.

## Why results change

Each time you run or reopen a search, it runs on the latest published records. New sources can add businesses or channels; a channel added to a record moves it out of a "Doesn''t have" search; removed records disappear for every workspace.

## Counts

The result count is for your exact combination of filters. It''s exact unless labelled "about" or "at least". Precomputed counts are only used when they exactly match the filters you chose.

## Using matches responsibly

Treat a match as a reason to look, not a fact about the business. Verify the gap, keep your message relevant to it, and respect anyone who asks not to be contacted.

## Next step

Keep the businesses you''ve checked with [Saving Businesses From Search Results](/help/articles/saving-businesses-from-search-results).
', '{"slug":"understanding-opportunity-matching","categoryId":"hc_search-and-opportunity-finder","tags":["opportunity matching","rules","results","opportunity finder","accuracy"],"related":["what-is-opportunity-finder","understanding-has-and-doesnt-have-filters","understanding-data-availability-and-limitations"],"seoTitle":"Understanding Opportunity Matching in UAEGTM | UAEGTM","metaDescription":"How UAEGTM''s Opportunity Finder matches businesses: exact rules for channels, categories, places and ratings, what isn''t considered and why results change."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_saving-businesses-from-search-results', 'saving-businesses-from-search-results', 'hc_search-and-opportunity-finder', 'Saving Businesses From Search Results', 'Select results and add them to a list, save from a profile, select every matching record, and save the search itself for later.', 'Saving is free. Nothing you save uses credits, and saved records stay linked to the live database, so they update when the records do.

## Two ways to save

| Save | What it keeps | Use it when |
|---|---|---|
| Records to a list | The specific people, companies or businesses you chose | You''ve picked who to work on |
| The search | The filters, to rerun later | You''ll want new matches as data changes |

## Add results to a list

:::steps
1. Tick the records: use the checkbox on each row. The selection actions appear beside the result count.
2. Choose Add to list: pick an existing list, or create a new one.
3. Name a new list: choose whether it''s shared with your workspace or private to you.
4. Confirm: the records are added. A record already in the list isn''t added twice.
:::

> [!NOTE] A list holds one kind of record: people, companies or local businesses. You can''t mix kinds in one list.

## Save from a profile

Open a record''s profile and save it from there. Records you save from profiles collect in **Saved lists**, your private shortlist, until you move them into a named list.

## Export everything that matches

When you want the whole result rather than the rows you ticked, the export options beside the count let you choose all matching records. An export always shows its cost before you confirm, and fields your workspace already revealed aren''t charged again. See [How CSV Exports Work](/help/articles/how-csv-exports-work).

## Save the search

Choose **Save search** in the toolbar and give it a name. Open it later from **Saved searches** in the same toolbar. It reruns on the latest data, so the results may differ from the first time. Saved searches also appear in recent activity on Home.

## What saving doesn''t do

- It doesn''t reveal contact details. Revealing is a separate step with its own cost.
- It doesn''t copy data. Lists hold references to records, so a record removed for privacy shows as "No longer available" in your list instead of keeping its details.

## Track progress

Records in your lists can be tracked on the **Pipeline** with a status such as New, Contacted, Replied, Meeting, Won or Lost, plus follow-up dates and notes. See [Creating and Managing Business Lists](/help/articles/creating-and-managing-business-lists).

## Next step

Learn the list options in [Saving Businesses to a List](/help/articles/saving-businesses-to-a-list).
', 'UAEGTM team', 'published', 0, 0, 27, '["save","select","add to list","saved searches","results"]', '["saving-businesses-to-a-list","creating-and-managing-business-lists","how-uaegtm-search-works"]', 'Saving Businesses From UAEGTM Search Results | UAEGTM', 'How to save UAEGTM search results: tick records and add them to a list, save from a profile, select every match, and save the search to rerun later.', 'saving businesses from search results select results and add them to a list save from a profile select every matching record and save the search itself for later save select add to list saved searches results search opportunity finder saving is free nothing you save uses credits and saved records stay linked to the live database so they update when the records do two ways to save save what it keeps use it when records to a list the specific people companies or businesses you chose you''ve picked who to work on the search the filters to rerun later you''ll want new matches as data changes add results to a list tick the records use the checkbox on each row the selection actions appear beside the result count choose add to list pick an existing list or create a new one name a new list choose whether it''s shared with your workspace or private to you confirm the records are added a record already in the list isn''t added twice a list holds one kind of record people companies or local businesses you can''t mix kinds in one list save from a profile open a record''s profile and save it from there records you save from profiles collect in saved lists your private shortlist until you move them into a named list export everything that matches when you want the whole result rather than the rows you ticked the export options beside the count let you choose all matching records an export always shows its cost before you confirm and fields your workspace already revealed aren''t charged again see how csv exports work save the search choose save search in the toolbar and give it a name open it later from saved searches in the same toolbar it reruns on the latest data so the results may differ from the first time saved searches also appear in recent activity on home what saving doesn''t do it doesn''t reveal contact details revealing is a separate step with its own cost it doesn''t copy data lists hold references to records so a record removed for privacy shows as no longer available in your list instead of keeping its details track progress records in your lists can be tracked on the pipeline with a status such as new contacted replied meeting won or lost plus follow-up dates and notes see creating and managing business lists next step learn the list options in saving businesses to a list', 375, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_saving-businesses-from-search-results', 'ha_saving-businesses-from-search-results', 'Saving Businesses From Search Results', 'Select results and add them to a list, save from a profile, select every matching record, and save the search itself for later.', 'Saving is free. Nothing you save uses credits, and saved records stay linked to the live database, so they update when the records do.

## Two ways to save

| Save | What it keeps | Use it when |
|---|---|---|
| Records to a list | The specific people, companies or businesses you chose | You''ve picked who to work on |
| The search | The filters, to rerun later | You''ll want new matches as data changes |

## Add results to a list

:::steps
1. Tick the records: use the checkbox on each row. The selection actions appear beside the result count.
2. Choose Add to list: pick an existing list, or create a new one.
3. Name a new list: choose whether it''s shared with your workspace or private to you.
4. Confirm: the records are added. A record already in the list isn''t added twice.
:::

> [!NOTE] A list holds one kind of record: people, companies or local businesses. You can''t mix kinds in one list.

## Save from a profile

Open a record''s profile and save it from there. Records you save from profiles collect in **Saved lists**, your private shortlist, until you move them into a named list.

## Export everything that matches

When you want the whole result rather than the rows you ticked, the export options beside the count let you choose all matching records. An export always shows its cost before you confirm, and fields your workspace already revealed aren''t charged again. See [How CSV Exports Work](/help/articles/how-csv-exports-work).

## Save the search

Choose **Save search** in the toolbar and give it a name. Open it later from **Saved searches** in the same toolbar. It reruns on the latest data, so the results may differ from the first time. Saved searches also appear in recent activity on Home.

## What saving doesn''t do

- It doesn''t reveal contact details. Revealing is a separate step with its own cost.
- It doesn''t copy data. Lists hold references to records, so a record removed for privacy shows as "No longer available" in your list instead of keeping its details.

## Track progress

Records in your lists can be tracked on the **Pipeline** with a status such as New, Contacted, Replied, Meeting, Won or Lost, plus follow-up dates and notes. See [Creating and Managing Business Lists](/help/articles/creating-and-managing-business-lists).

## Next step

Learn the list options in [Saving Businesses to a List](/help/articles/saving-businesses-to-a-list).
', '{"slug":"saving-businesses-from-search-results","categoryId":"hc_search-and-opportunity-finder","tags":["save","select","add to list","saved searches","results"],"related":["saving-businesses-to-a-list","creating-and-managing-business-lists","how-uaegtm-search-works"],"seoTitle":"Saving Businesses From UAEGTM Search Results | UAEGTM","metaDescription":"How to save UAEGTM search results: tick records and add them to a list, save from a profile, select every match, and save the search to rerun later."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_introducing-habibi-ai', 'introducing-habibi-ai', 'hc_habibi-research-assistant', 'Introducing Habibi AI', 'Habibi is UAEGTM''s assistant: it turns plain-language requests into search filters and suggests audiences for what you sell, without seeing contact details.', 'Habibi is UAEGTM''s built-in assistant. You describe what you''re looking for in plain English and Habibi turns it into UAEGTM''s own search filters. It appears in two places: on **Home** and in search toolbars, where it sets filters, and in **Habibi research**, where it suggests who to target for what you sell.

## Habibi on Home and in searches

Type a request such as "CFOs in Dubai at companies with 100+ employees". Habibi:

1. Chooses the right search (People, Companies or Local businesses).
2. Sets the filters it can, from the values UAEGTM actually has.
3. Shows exactly which filters it applied and how many records match.
4. Lists anything it couldn''t apply as **Not applied**, so you''re never misled.

You can then refine in follow-ups: "only Abu Dhabi", "remove the size filter", or "compare this with Sharjah".

## More than filters

| Ask | What happens |
|---|---|
| "Companies similar to …" | A rule-based match on industry, location and size from UAEGTM''s records |
| "Research …" | A summary of a company from UAEGTM''s own records |
| "What is missing?" | Which fields or filters can''t express your request |
| "Create a list called …" | List actions, always confirmed by you first |
| "Mark these as contacted" | Pipeline updates for records you selected, confirmed first |

## Habibi research

**Habibi research**, in the sidebar, is for an earlier question: who should I sell to? Describe your product and Habibi suggests business audiences, emirates and decision-maker roles, then turns them into searches you choose to open. See [How to Use Habibi Research Assistant](/help/articles/how-to-use-habibi-research-assistant).

## What Habibi never does

- It never reveals contact details, exports or spends credits.
- It never sees records or contact values. It works with your message, recent turns of the conversation, your current filters and the list of allowed values.
- It never invents numbers: counts and records always come from UAEGTM''s database.

> [!NOTE] Habibi is switched on by UAEGTM, and there are daily message limits per person and per workspace. If Habibi isn''t shown, or says a limit is reached, your searches still work as usual.

## Good first requests

- "Founders of tech companies in Dubai with 11-50 employees."
- "Restaurants in Sharjah with WhatsApp but no website."
- "Procurement managers at construction companies in Abu Dhabi."

## Next step

Read [Habibi AI: Limitations and Best Practices](/help/articles/habibi-ai-limitations-and-best-practices) to get the most precise results.
', 'UAEGTM team', 'published', 1, 0, 28, '["habibi","ai","assistant","filters","plain english"]', '["how-to-use-habibi-research-assistant","habibi-ai-limitations-and-best-practices","how-uaegtm-search-works"]', 'Introducing Habibi AI, UAEGTM''s Search Assistant | UAEGTM', 'Meet Habibi, UAEGTM''s AI assistant: describe who you want in plain English and get real search filters, comparisons, list help and audience suggestions.', 'introducing habibi ai habibi is uaegtm''s assistant it turns plain-language requests into search filters and suggests audiences for what you sell without seeing contact details habibi ai assistant filters plain english habibi research assistant habibi is uaegtm''s built-in assistant you describe what you''re looking for in plain english and habibi turns it into uaegtm''s own search filters it appears in two places on home and in search toolbars where it sets filters and in habibi research where it suggests who to target for what you sell habibi on home and in searches type a request such as cfos in dubai at companies with 100 employees habibi chooses the right search people companies or local businesses sets the filters it can from the values uaegtm actually has shows exactly which filters it applied and how many records match lists anything it couldn''t apply as not applied so you''re never misled you can then refine in follow-ups only abu dhabi remove the size filter or compare this with sharjah more than filters ask what happens companies similar to a rule-based match on industry location and size from uaegtm''s records research a summary of a company from uaegtm''s own records what is missing which fields or filters can''t express your request create a list called list actions always confirmed by you first mark these as contacted pipeline updates for records you selected confirmed first habibi research habibi research in the sidebar is for an earlier question who should i sell to describe your product and habibi suggests business audiences emirates and decision-maker roles then turns them into searches you choose to open see how to use habibi research assistant what habibi never does it never reveals contact details exports or spends credits it never sees records or contact values it works with your message recent turns of the conversation your current filters and the list of allowed values it never invents numbers counts and records always come from uaegtm''s database habibi is switched on by uaegtm and there are daily message limits per person and per workspace if habibi isn''t shown or says a limit is reached your searches still work as usual good first requests founders of tech companies in dubai with 11-50 employees restaurants in sharjah with whatsapp but no website procurement managers at construction companies in abu dhabi next step read habibi ai limitations and best practices to get the most precise results', 369, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_introducing-habibi-ai', 'ha_introducing-habibi-ai', 'Introducing Habibi AI', 'Habibi is UAEGTM''s assistant: it turns plain-language requests into search filters and suggests audiences for what you sell, without seeing contact details.', 'Habibi is UAEGTM''s built-in assistant. You describe what you''re looking for in plain English and Habibi turns it into UAEGTM''s own search filters. It appears in two places: on **Home** and in search toolbars, where it sets filters, and in **Habibi research**, where it suggests who to target for what you sell.

## Habibi on Home and in searches

Type a request such as "CFOs in Dubai at companies with 100+ employees". Habibi:

1. Chooses the right search (People, Companies or Local businesses).
2. Sets the filters it can, from the values UAEGTM actually has.
3. Shows exactly which filters it applied and how many records match.
4. Lists anything it couldn''t apply as **Not applied**, so you''re never misled.

You can then refine in follow-ups: "only Abu Dhabi", "remove the size filter", or "compare this with Sharjah".

## More than filters

| Ask | What happens |
|---|---|
| "Companies similar to …" | A rule-based match on industry, location and size from UAEGTM''s records |
| "Research …" | A summary of a company from UAEGTM''s own records |
| "What is missing?" | Which fields or filters can''t express your request |
| "Create a list called …" | List actions, always confirmed by you first |
| "Mark these as contacted" | Pipeline updates for records you selected, confirmed first |

## Habibi research

**Habibi research**, in the sidebar, is for an earlier question: who should I sell to? Describe your product and Habibi suggests business audiences, emirates and decision-maker roles, then turns them into searches you choose to open. See [How to Use Habibi Research Assistant](/help/articles/how-to-use-habibi-research-assistant).

## What Habibi never does

- It never reveals contact details, exports or spends credits.
- It never sees records or contact values. It works with your message, recent turns of the conversation, your current filters and the list of allowed values.
- It never invents numbers: counts and records always come from UAEGTM''s database.

> [!NOTE] Habibi is switched on by UAEGTM, and there are daily message limits per person and per workspace. If Habibi isn''t shown, or says a limit is reached, your searches still work as usual.

## Good first requests

- "Founders of tech companies in Dubai with 11-50 employees."
- "Restaurants in Sharjah with WhatsApp but no website."
- "Procurement managers at construction companies in Abu Dhabi."

## Next step

Read [Habibi AI: Limitations and Best Practices](/help/articles/habibi-ai-limitations-and-best-practices) to get the most precise results.
', '{"slug":"introducing-habibi-ai","categoryId":"hc_habibi-research-assistant","tags":["habibi","ai","assistant","filters","plain english"],"related":["how-to-use-habibi-research-assistant","habibi-ai-limitations-and-best-practices","how-uaegtm-search-works"],"seoTitle":"Introducing Habibi AI, UAEGTM''s Search Assistant | UAEGTM","metaDescription":"Meet Habibi, UAEGTM''s AI assistant: describe who you want in plain English and get real search filters, comparisons, list help and audience suggestions."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-to-use-habibi-research-assistant', 'how-to-use-habibi-research-assistant', 'hc_habibi-research-assistant', 'How to Use Habibi Research Assistant', 'Describe what you sell, review the suggested audiences, emirates and roles, then build your target audience and open real searches.', 'Habibi research helps when you know what you sell but not exactly who to sell it to. You describe your product or service, and Habibi suggests kinds of UAE businesses that could buy it, with a reason for each. Open it from **Habibi research** in the sidebar.

## The three steps

The page shows your progress: **Describe**, **Review**, **Search**.

:::steps
1. Describe: in **What do you sell?**, write a sentence or two about your product, who buys it and where, then choose **Research my audience**. You can start from one of the examples.
2. Review: read the report. Untick audiences that don''t fit, change the target emirates and tick any decision-maker roles you want.
3. Search: choose **Build My Target Audience**, adjust keywords if you like, then choose **Run search** on each search you want to open.
:::

## What the report contains

| Section | What it is |
|---|---|
| Your product | Habibi''s short summary of what you sell |
| Suggested business audiences | Up to eight kinds of business, each labelled as a suggestion, with "Why this audience" |
| Target emirates | Emirates suggested from your description, which you can change |
| Businesses that may fit | Traits of businesses that could be a good match |
| Decision-maker roles | Optional roles that become People searches |
| Recommended next steps | Short steps inside UAEGTM |

Each audience shows how it will be searched: a UAEGTM **Category**, an **Industry**, or a **Keyword match** when UAEGTM has no matching category.

## If Habibi asks a question

When a description is too vague, Habibi asks one short question, for example what you sell and to which kind of business. Answer it in the box shown and the report follows.

## Refining

Use the box at the bottom of the report to refine, for example "only food businesses" or "add Sharjah". Habibi updates the suggestions.

## Saving

Choose **Save research** to keep the report, or **Save as targeting profile** on the review step to keep your choices of audiences, emirates and roles. Saved research is private to you and separate from your lists. It appears under **Saved research** on the page.

> [!NOTE] Nothing in Habibi research runs a search, reveals a contact or spends credits. A search runs only when you open it, on its own search page.

## Next step

Learn how to write a description that gets precise suggestions in [How to Research Your Ideal Customer Profile](/help/articles/how-to-research-your-ideal-customer-profile).
', 'UAEGTM team', 'published', 0, 1, 29, '["habibi research","audiences","target audience","research report","steps"]', '["how-to-research-your-ideal-customer-profile","turning-habibi-research-into-a-business-search","understanding-habibis-research-recommendations"]', 'How to Use Habibi Research Assistant in UAEGTM | UAEGTM', 'Use Habibi research to describe what you sell, review suggested UAE business audiences, emirates and roles, and turn them into real UAEGTM searches.', 'how to use habibi research assistant describe what you sell review the suggested audiences emirates and roles then build your target audience and open real searches habibi research audiences target audience research report steps habibi research assistant habibi research helps when you know what you sell but not exactly who to sell it to you describe your product or service and habibi suggests kinds of uae businesses that could buy it with a reason for each open it from habibi research in the sidebar the three steps the page shows your progress describe review search describe in what do you sell write a sentence or two about your product who buys it and where then choose research my audience you can start from one of the examples review read the report untick audiences that don''t fit change the target emirates and tick any decision-maker roles you want search choose build my target audience adjust keywords if you like then choose run search on each search you want to open what the report contains section what it is your product habibi''s short summary of what you sell suggested business audiences up to eight kinds of business each labelled as a suggestion with why this audience target emirates emirates suggested from your description which you can change businesses that may fit traits of businesses that could be a good match decision-maker roles optional roles that become people searches recommended next steps short steps inside uaegtm each audience shows how it will be searched a uaegtm category an industry or a keyword match when uaegtm has no matching category if habibi asks a question when a description is too vague habibi asks one short question for example what you sell and to which kind of business answer it in the box shown and the report follows refining use the box at the bottom of the report to refine for example only food businesses or add sharjah habibi updates the suggestions saving choose save research to keep the report or save as targeting profile on the review step to keep your choices of audiences emirates and roles saved research is private to you and separate from your lists it appears under saved research on the page nothing in habibi research runs a search reveals a contact or spends credits a search runs only when you open it on its own search page next step learn how to write a description that gets precise suggestions in how to research your ideal customer profile', 381, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-to-use-habibi-research-assistant', 'ha_how-to-use-habibi-research-assistant', 'How to Use Habibi Research Assistant', 'Describe what you sell, review the suggested audiences, emirates and roles, then build your target audience and open real searches.', 'Habibi research helps when you know what you sell but not exactly who to sell it to. You describe your product or service, and Habibi suggests kinds of UAE businesses that could buy it, with a reason for each. Open it from **Habibi research** in the sidebar.

## The three steps

The page shows your progress: **Describe**, **Review**, **Search**.

:::steps
1. Describe: in **What do you sell?**, write a sentence or two about your product, who buys it and where, then choose **Research my audience**. You can start from one of the examples.
2. Review: read the report. Untick audiences that don''t fit, change the target emirates and tick any decision-maker roles you want.
3. Search: choose **Build My Target Audience**, adjust keywords if you like, then choose **Run search** on each search you want to open.
:::

## What the report contains

| Section | What it is |
|---|---|
| Your product | Habibi''s short summary of what you sell |
| Suggested business audiences | Up to eight kinds of business, each labelled as a suggestion, with "Why this audience" |
| Target emirates | Emirates suggested from your description, which you can change |
| Businesses that may fit | Traits of businesses that could be a good match |
| Decision-maker roles | Optional roles that become People searches |
| Recommended next steps | Short steps inside UAEGTM |

Each audience shows how it will be searched: a UAEGTM **Category**, an **Industry**, or a **Keyword match** when UAEGTM has no matching category.

## If Habibi asks a question

When a description is too vague, Habibi asks one short question, for example what you sell and to which kind of business. Answer it in the box shown and the report follows.

## Refining

Use the box at the bottom of the report to refine, for example "only food businesses" or "add Sharjah". Habibi updates the suggestions.

## Saving

Choose **Save research** to keep the report, or **Save as targeting profile** on the review step to keep your choices of audiences, emirates and roles. Saved research is private to you and separate from your lists. It appears under **Saved research** on the page.

> [!NOTE] Nothing in Habibi research runs a search, reveals a contact or spends credits. A search runs only when you open it, on its own search page.

## Next step

Learn how to write a description that gets precise suggestions in [How to Research Your Ideal Customer Profile](/help/articles/how-to-research-your-ideal-customer-profile).
', '{"slug":"how-to-use-habibi-research-assistant","categoryId":"hc_habibi-research-assistant","tags":["habibi research","audiences","target audience","research report","steps"],"related":["how-to-research-your-ideal-customer-profile","turning-habibi-research-into-a-business-search","understanding-habibis-research-recommendations"],"seoTitle":"How to Use Habibi Research Assistant in UAEGTM | UAEGTM","metaDescription":"Use Habibi research to describe what you sell, review suggested UAE business audiences, emirates and roles, and turn them into real UAEGTM searches."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-to-research-your-ideal-customer-profile', 'how-to-research-your-ideal-customer-profile', 'hc_habibi-research-assistant', 'How to Research Your Ideal Customer Profile', 'Write descriptions that get useful suggestions, then test and tighten your ideal customer profile with real counts in UAEGTM.', 'An ideal customer profile (ICP) describes the businesses most likely to buy from you. Habibi research gives you a starting hypothesis; UAEGTM''s searches let you test it against real records.

## Write a description Habibi can work with

The more specific your description, the more specific the suggestions. Include:

| Include | Example |
|---|---|
| What you sell | "Cloud POS software with inventory" |
| Who uses it | "for businesses that take payments at a counter" |
| Size, if it matters | "with 1-5 branches" |
| Where you sell | "in Dubai and Sharjah" |
| What you don''t want | "not large chains" |

A weak description: "software for businesses". A strong one: "Cloud POS with inventory for independent cafés, bakeries and small retail shops in Dubai and Sharjah, 1-5 branches."

Descriptions can be up to 600 characters.

## Read the report as a hypothesis

Every audience is labelled as a suggestion. Habibi has no data about which businesses actually buy what you sell; it reasons from your description. The reason under each audience tells you its logic, so you can judge it quickly.

## Test it with real counts

:::steps
1. Build the target audience: keep the audiences that make sense and choose Build My Target Audience.
2. Open each search: Run search opens the real search with the suggested filters.
3. Look at the count: a very small count may mean the audience is too narrow, or that the category is better searched with a keyword.
4. Look at reachability: add Has filters for the channels you use and see how many remain.
5. Tighten: add size, area or rating filters until the list matches your profile.
:::

## Add the people side

If someone specific makes the decision, tick the suggested **Decision-maker roles**. They become People searches with job titles, seniority and function, combined with the audience''s industry where one applies.

## Keep what works

Save the final choices with **Save as targeting profile**, and save the searches you refined from each search page''s toolbar. Your ICP then lives in UAEGTM as searches you can rerun, not as a document that goes out of date.

> [!TIP] Revisit your profile after your first campaign. Drop the audiences that didn''t respond and ask Habibi to "suggest more like" the ones that did.

## Next step

Check how audiences map to UAEGTM''s categories in [Finding Business Categories for Your Product](/help/articles/finding-business-categories-for-your-product).
', 'UAEGTM team', 'published', 0, 0, 30, '["ideal customer profile","icp","targeting","habibi research","description"]', '["how-to-use-habibi-research-assistant","finding-business-categories-for-your-product","turning-habibi-research-into-a-business-search"]', 'How to Research Your Ideal Customer Profile with Habibi | UAEGTM', 'Research your ideal customer profile with Habibi: write a precise description, review suggested audiences and test each one against real UAEGTM counts.', 'how to research your ideal customer profile write descriptions that get useful suggestions then test and tighten your ideal customer profile with real counts in uaegtm ideal customer profile icp targeting habibi research description habibi research assistant an ideal customer profile icp describes the businesses most likely to buy from you habibi research gives you a starting hypothesis uaegtm''s searches let you test it against real records write a description habibi can work with the more specific your description the more specific the suggestions include include example what you sell cloud pos software with inventory who uses it for businesses that take payments at a counter size if it matters with 1-5 branches where you sell in dubai and sharjah what you don''t want not large chains a weak description software for businesses a strong one cloud pos with inventory for independent cafes bakeries and small retail shops in dubai and sharjah 1-5 branches descriptions can be up to 600 characters read the report as a hypothesis every audience is labelled as a suggestion habibi has no data about which businesses actually buy what you sell it reasons from your description the reason under each audience tells you its logic so you can judge it quickly test it with real counts build the target audience keep the audiences that make sense and choose build my target audience open each search run search opens the real search with the suggested filters look at the count a very small count may mean the audience is too narrow or that the category is better searched with a keyword look at reachability add has filters for the channels you use and see how many remain tighten add size area or rating filters until the list matches your profile add the people side if someone specific makes the decision tick the suggested decision-maker roles they become people searches with job titles seniority and function combined with the audience''s industry where one applies keep what works save the final choices with save as targeting profile and save the searches you refined from each search page''s toolbar your icp then lives in uaegtm as searches you can rerun not as a document that goes out of date revisit your profile after your first campaign drop the audiences that didn''t respond and ask habibi to suggest more like the ones that did next step check how audiences map to uaegtm''s categories in finding business categories for your product', 373, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-to-research-your-ideal-customer-profile', 'ha_how-to-research-your-ideal-customer-profile', 'How to Research Your Ideal Customer Profile', 'Write descriptions that get useful suggestions, then test and tighten your ideal customer profile with real counts in UAEGTM.', 'An ideal customer profile (ICP) describes the businesses most likely to buy from you. Habibi research gives you a starting hypothesis; UAEGTM''s searches let you test it against real records.

## Write a description Habibi can work with

The more specific your description, the more specific the suggestions. Include:

| Include | Example |
|---|---|
| What you sell | "Cloud POS software with inventory" |
| Who uses it | "for businesses that take payments at a counter" |
| Size, if it matters | "with 1-5 branches" |
| Where you sell | "in Dubai and Sharjah" |
| What you don''t want | "not large chains" |

A weak description: "software for businesses". A strong one: "Cloud POS with inventory for independent cafés, bakeries and small retail shops in Dubai and Sharjah, 1-5 branches."

Descriptions can be up to 600 characters.

## Read the report as a hypothesis

Every audience is labelled as a suggestion. Habibi has no data about which businesses actually buy what you sell; it reasons from your description. The reason under each audience tells you its logic, so you can judge it quickly.

## Test it with real counts

:::steps
1. Build the target audience: keep the audiences that make sense and choose Build My Target Audience.
2. Open each search: Run search opens the real search with the suggested filters.
3. Look at the count: a very small count may mean the audience is too narrow, or that the category is better searched with a keyword.
4. Look at reachability: add Has filters for the channels you use and see how many remain.
5. Tighten: add size, area or rating filters until the list matches your profile.
:::

## Add the people side

If someone specific makes the decision, tick the suggested **Decision-maker roles**. They become People searches with job titles, seniority and function, combined with the audience''s industry where one applies.

## Keep what works

Save the final choices with **Save as targeting profile**, and save the searches you refined from each search page''s toolbar. Your ICP then lives in UAEGTM as searches you can rerun, not as a document that goes out of date.

> [!TIP] Revisit your profile after your first campaign. Drop the audiences that didn''t respond and ask Habibi to "suggest more like" the ones that did.

## Next step

Check how audiences map to UAEGTM''s categories in [Finding Business Categories for Your Product](/help/articles/finding-business-categories-for-your-product).
', '{"slug":"how-to-research-your-ideal-customer-profile","categoryId":"hc_habibi-research-assistant","tags":["ideal customer profile","icp","targeting","habibi research","description"],"related":["how-to-use-habibi-research-assistant","finding-business-categories-for-your-product","turning-habibi-research-into-a-business-search"],"seoTitle":"How to Research Your Ideal Customer Profile with Habibi | UAEGTM","metaDescription":"Research your ideal customer profile with Habibi: write a precise description, review suggested audiences and test each one against real UAEGTM counts."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_finding-business-categories-for-your-product', 'finding-business-categories-for-your-product', 'hc_habibi-research-assistant', 'Finding Business Categories for Your Product', 'How Habibi maps suggested audiences to UAEGTM categories, industries or keyword matches, and how to check or change the mapping before you search.', 'A suggested audience is only useful if it becomes a search that finds the right businesses. Habibi research handles that translation for you, and shows its work so you can check it.

## Three ways an audience is searched

| Label | Meaning | Searches |
|---|---|---|
| Category | The audience matches one of UAEGTM''s local business categories | Local businesses, by Category |
| Industry | The audience is a kind of company, matching a UAEGTM industry | Companies, by Industry |
| Keyword match | No category or industry fits, so business names and listings are searched for words | Local businesses, by Keywords |

Habibi can only use values UAEGTM actually has. If it suggests a category that doesn''t exist, the server turns it into a keyword search and labels it **Keyword match**, for example "Keyword match: bakery".

## Why it''s checked on the server

Every category, industry, emirate and role Habibi returns is checked against UAEGTM''s live list of values before you see it. Anything that doesn''t match is either turned into keywords or dropped. That''s why a report never sends you to a filter that doesn''t exist.

## Checking a mapping

Open **Why this audience** to read Habibi''s reason, then look at the label:

- A **Category** label is usually the most complete search: every business placed in that category is found.
- A **Keyword match** depends on the word appearing in a business''s name or listing. It can miss businesses that don''t use the word, and catch some that use it differently.

## Changing keywords

On the review step, each audience shows its keywords in a box you can edit. Make them more specific ("bakery shop" rather than "bakery") or broader as needed. The search you open uses your words.

## Finding categories yourself

You can also explore categories directly in Local businesses: the **Category** filter has a search box, and each value shows a count for your current filters. If a niche has no category, try a broader category plus Keywords. See [Searching Businesses by Category](/help/articles/searching-businesses-by-category).

> [!TIP] If several audiences come back as keyword matches, your product may serve a niche UAEGTM categorises more broadly. Try asking Habibi to "use broader categories".

## Example

For "commercial kitchen equipment", Habibi might suggest restaurants (Category), hotels (Industry) and cloud kitchens (Keyword match: cloud kitchen). The first two find every placed business; the third finds businesses that describe themselves that way.

## Next step

Open the searches in [Turning Habibi Research Into a Business Search](/help/articles/turning-habibi-research-into-a-business-search).
', 'UAEGTM team', 'published', 0, 0, 31, '["categories","habibi research","keyword match","industry","mapping"]', '["understanding-business-categories","searching-businesses-by-category","understanding-habibis-research-recommendations"]', 'Finding Business Categories for Your Product with Habibi | UAEGTM', 'How Habibi research matches each suggested audience to a UAEGTM category, industry or keyword search, and how to check or change it before searching.', 'finding business categories for your product how habibi maps suggested audiences to uaegtm categories industries or keyword matches and how to check or change the mapping before you search categories habibi research keyword match industry mapping habibi research assistant a suggested audience is only useful if it becomes a search that finds the right businesses habibi research handles that translation for you and shows its work so you can check it three ways an audience is searched label meaning searches category the audience matches one of uaegtm''s local business categories local businesses by category industry the audience is a kind of company matching a uaegtm industry companies by industry keyword match no category or industry fits so business names and listings are searched for words local businesses by keywords habibi can only use values uaegtm actually has if it suggests a category that doesn''t exist the server turns it into a keyword search and labels it keyword match for example keyword match bakery why it''s checked on the server every category industry emirate and role habibi returns is checked against uaegtm''s live list of values before you see it anything that doesn''t match is either turned into keywords or dropped that''s why a report never sends you to a filter that doesn''t exist checking a mapping open why this audience to read habibi''s reason then look at the label a category label is usually the most complete search every business placed in that category is found a keyword match depends on the word appearing in a business''s name or listing it can miss businesses that don''t use the word and catch some that use it differently changing keywords on the review step each audience shows its keywords in a box you can edit make them more specific bakery shop rather than bakery or broader as needed the search you open uses your words finding categories yourself you can also explore categories directly in local businesses the category filter has a search box and each value shows a count for your current filters if a niche has no category try a broader category plus keywords see searching businesses by category if several audiences come back as keyword matches your product may serve a niche uaegtm categorises more broadly try asking habibi to use broader categories example for commercial kitchen equipment habibi might suggest restaurants category hotels industry and cloud kitchens keyword match cloud kitchen the first two find every placed business the third finds businesses that describe themselves that way next step open the searches in turning habibi research into a business search', 393, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_finding-business-categories-for-your-product', 'ha_finding-business-categories-for-your-product', 'Finding Business Categories for Your Product', 'How Habibi maps suggested audiences to UAEGTM categories, industries or keyword matches, and how to check or change the mapping before you search.', 'A suggested audience is only useful if it becomes a search that finds the right businesses. Habibi research handles that translation for you, and shows its work so you can check it.

## Three ways an audience is searched

| Label | Meaning | Searches |
|---|---|---|
| Category | The audience matches one of UAEGTM''s local business categories | Local businesses, by Category |
| Industry | The audience is a kind of company, matching a UAEGTM industry | Companies, by Industry |
| Keyword match | No category or industry fits, so business names and listings are searched for words | Local businesses, by Keywords |

Habibi can only use values UAEGTM actually has. If it suggests a category that doesn''t exist, the server turns it into a keyword search and labels it **Keyword match**, for example "Keyword match: bakery".

## Why it''s checked on the server

Every category, industry, emirate and role Habibi returns is checked against UAEGTM''s live list of values before you see it. Anything that doesn''t match is either turned into keywords or dropped. That''s why a report never sends you to a filter that doesn''t exist.

## Checking a mapping

Open **Why this audience** to read Habibi''s reason, then look at the label:

- A **Category** label is usually the most complete search: every business placed in that category is found.
- A **Keyword match** depends on the word appearing in a business''s name or listing. It can miss businesses that don''t use the word, and catch some that use it differently.

## Changing keywords

On the review step, each audience shows its keywords in a box you can edit. Make them more specific ("bakery shop" rather than "bakery") or broader as needed. The search you open uses your words.

## Finding categories yourself

You can also explore categories directly in Local businesses: the **Category** filter has a search box, and each value shows a count for your current filters. If a niche has no category, try a broader category plus Keywords. See [Searching Businesses by Category](/help/articles/searching-businesses-by-category).

> [!TIP] If several audiences come back as keyword matches, your product may serve a niche UAEGTM categorises more broadly. Try asking Habibi to "use broader categories".

## Example

For "commercial kitchen equipment", Habibi might suggest restaurants (Category), hotels (Industry) and cloud kitchens (Keyword match: cloud kitchen). The first two find every placed business; the third finds businesses that describe themselves that way.

## Next step

Open the searches in [Turning Habibi Research Into a Business Search](/help/articles/turning-habibi-research-into-a-business-search).
', '{"slug":"finding-business-categories-for-your-product","categoryId":"hc_habibi-research-assistant","tags":["categories","habibi research","keyword match","industry","mapping"],"related":["understanding-business-categories","searching-businesses-by-category","understanding-habibis-research-recommendations"],"seoTitle":"Finding Business Categories for Your Product with Habibi | UAEGTM","metaDescription":"How Habibi research matches each suggested audience to a UAEGTM category, industry or keyword search, and how to check or change it before searching."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_turning-habibi-research-into-a-business-search', 'turning-habibi-research-into-a-business-search', 'hc_habibi-research-assistant', 'Turning Habibi Research Into a Business Search', 'From report to real searches: build your target audience, review the searches it creates, edit keywords and emirates, then open each one.', 'A research report becomes useful when it turns into searches. This step happens on the review screen, where you see every search before it runs.

## Build your target audience

On the report, the **Your target audience** panel follows you down the page. It shows how many audiences you''ve kept, the emirates, the roles and how many searches that makes. When it looks right, choose **Build My Target Audience**.

## The review screen

| You see | You can |
|---|---|
| Each audience you kept | Remove it with the cross |
| Its keywords, where it''s a keyword search | Edit the words |
| The emirates | Change them |
| Each search it creates | Open it with **Run search** |

Each **Run search** link opens a normal UAEGTM search page with the filters filled in: Local businesses for categories and keyword matches, Companies for industries and People for roles. For example, a bakery keyword search in Dubai opens Local businesses with Keywords "bakery shop" and Emirate Dubai.

## Nothing runs until you open it

Building your audience doesn''t run any search, count any records or spend anything. A search runs only when you open it, and like every search it''s free. Credits are used only if you later reveal contact details or export.

## After opening a search

:::steps
1. Check the count: a very small result may need a broader category or different keywords.
2. Add filters: area, Has, rating and reviews, or size, to match your ideal customer.
3. Save the search: use Save search in the toolbar to rerun it later.
4. Save records: tick the best matches and add them to a list.
:::

## Save your choices

Choose **Save as targeting profile** to keep the audiences, keywords, emirates and roles you settled on. Reopening it from **Saved research** brings back the same choices, so you can rebuild the searches any time. Saved research is private to you.

> [!NOTE] Habibi''s suggestions don''t change your searches later. Once opened, a search behaves like any other: it runs on the latest data, and you control every filter.

## Going back

Choose **Back to the report** on the review screen to return to the report and change what you kept. To start again with a new description, choose **New research** under Saved research.

## Next step

Understand how suggestions are chosen in [Understanding Habibi''s Research Recommendations](/help/articles/understanding-habibis-research-recommendations).
', 'UAEGTM team', 'published', 0, 0, 32, '["habibi research","target audience","run search","review","searches"]', '["how-to-use-habibi-research-assistant","saving-businesses-from-search-results","finding-business-categories-for-your-product"]', 'Turning Habibi Research Into a Business Search | UAEGTM', 'Turn a Habibi research report into real UAEGTM searches: build your target audience, review each search, edit keywords and emirates, then run it.', 'turning habibi research into a business search from report to real searches build your target audience review the searches it creates edit keywords and emirates then open each one habibi research target audience run search review searches habibi research assistant a research report becomes useful when it turns into searches this step happens on the review screen where you see every search before it runs build your target audience on the report the your target audience panel follows you down the page it shows how many audiences you''ve kept the emirates the roles and how many searches that makes when it looks right choose build my target audience the review screen you see you can each audience you kept remove it with the cross its keywords where it''s a keyword search edit the words the emirates change them each search it creates open it with run search each run search link opens a normal uaegtm search page with the filters filled in local businesses for categories and keyword matches companies for industries and people for roles for example a bakery keyword search in dubai opens local businesses with keywords bakery shop and emirate dubai nothing runs until you open it building your audience doesn''t run any search count any records or spend anything a search runs only when you open it and like every search it''s free credits are used only if you later reveal contact details or export after opening a search check the count a very small result may need a broader category or different keywords add filters area has rating and reviews or size to match your ideal customer save the search use save search in the toolbar to rerun it later save records tick the best matches and add them to a list save your choices choose save as targeting profile to keep the audiences keywords emirates and roles you settled on reopening it from saved research brings back the same choices so you can rebuild the searches any time saved research is private to you habibi''s suggestions don''t change your searches later once opened a search behaves like any other it runs on the latest data and you control every filter going back choose back to the report on the review screen to return to the report and change what you kept to start again with a new description choose new research under saved research next step understand how suggestions are chosen in understanding habibi''s research recommendations', 372, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_turning-habibi-research-into-a-business-search', 'ha_turning-habibi-research-into-a-business-search', 'Turning Habibi Research Into a Business Search', 'From report to real searches: build your target audience, review the searches it creates, edit keywords and emirates, then open each one.', 'A research report becomes useful when it turns into searches. This step happens on the review screen, where you see every search before it runs.

## Build your target audience

On the report, the **Your target audience** panel follows you down the page. It shows how many audiences you''ve kept, the emirates, the roles and how many searches that makes. When it looks right, choose **Build My Target Audience**.

## The review screen

| You see | You can |
|---|---|
| Each audience you kept | Remove it with the cross |
| Its keywords, where it''s a keyword search | Edit the words |
| The emirates | Change them |
| Each search it creates | Open it with **Run search** |

Each **Run search** link opens a normal UAEGTM search page with the filters filled in: Local businesses for categories and keyword matches, Companies for industries and People for roles. For example, a bakery keyword search in Dubai opens Local businesses with Keywords "bakery shop" and Emirate Dubai.

## Nothing runs until you open it

Building your audience doesn''t run any search, count any records or spend anything. A search runs only when you open it, and like every search it''s free. Credits are used only if you later reveal contact details or export.

## After opening a search

:::steps
1. Check the count: a very small result may need a broader category or different keywords.
2. Add filters: area, Has, rating and reviews, or size, to match your ideal customer.
3. Save the search: use Save search in the toolbar to rerun it later.
4. Save records: tick the best matches and add them to a list.
:::

## Save your choices

Choose **Save as targeting profile** to keep the audiences, keywords, emirates and roles you settled on. Reopening it from **Saved research** brings back the same choices, so you can rebuild the searches any time. Saved research is private to you.

> [!NOTE] Habibi''s suggestions don''t change your searches later. Once opened, a search behaves like any other: it runs on the latest data, and you control every filter.

## Going back

Choose **Back to the report** on the review screen to return to the report and change what you kept. To start again with a new description, choose **New research** under Saved research.

## Next step

Understand how suggestions are chosen in [Understanding Habibi''s Research Recommendations](/help/articles/understanding-habibis-research-recommendations).
', '{"slug":"turning-habibi-research-into-a-business-search","categoryId":"hc_habibi-research-assistant","tags":["habibi research","target audience","run search","review","searches"],"related":["how-to-use-habibi-research-assistant","saving-businesses-from-search-results","finding-business-categories-for-your-product"],"seoTitle":"Turning Habibi Research Into a Business Search | UAEGTM","metaDescription":"Turn a Habibi research report into real UAEGTM searches: build your target audience, review each search, edit keywords and emirates, then run it."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-habibis-research-recommendations', 'understanding-habibis-research-recommendations', 'hc_habibi-research-assistant', 'Understanding Habibi''s Research Recommendations', 'Where Habibi''s suggestions come from, what each label means, why they''re hypotheses rather than facts, and what Habibi can''t take into account.', 'Habibi''s research report is a set of informed suggestions. Knowing where they come from helps you decide which to trust and which to test first.

## Where suggestions come from

Habibi uses a large language model to reason about your description. It receives:

- Your description and earlier turns of this research.
- UAEGTM''s lists of allowed values: categories, industries, emirates, seniorities and functions.

It doesn''t receive any records, counts or contact details, and it doesn''t know which businesses have bought products like yours. Its suggestions come from general knowledge of how businesses work, applied to what you wrote.

## The labels on a report

| Label | Meaning |
|---|---|
| Suggestion | Habibi''s idea, not a fact |
| Category | Searches a UAEGTM category |
| Keyword match | Searches words in names and listings |
| Why this audience | The reason behind the suggestion |

The report also says plainly that audiences are commercial suggestions, not verified purchasing requirements, and that matching businesses appear only when you run a search.

## What''s checked, and what isn''t

Checked by UAEGTM before you see it: every category, industry, emirate and role value is real. Values that don''t exist are turned into keyword searches or dropped.

Not checked, because no data can: whether a kind of business actually needs your product, how many of them will buy, or whether a reason is right in your market. That''s for you, and your first campaign, to test.

## What Habibi can''t account for

- Your existing customers or pipeline.
- Prices, budgets or buying cycles.
- Recent news about a sector or company.
- Anything you didn''t mention in your description.

## Getting better recommendations

- Add detail: who uses it, size and where.
- Say what to leave out: "not hotels".
- Refine in follow-ups: "focus on food businesses".
- Tell it what worked: "suggest more like restaurants and cafés".

> [!WARNING] Don''t treat a suggestion as market research. Before you commit budget, open the searches, check the counts and talk to a few businesses in each audience.

## Next step

Read [Habibi AI: Limitations and Best Practices](/help/articles/habibi-ai-limitations-and-best-practices) for the rules that apply to all of Habibi.
', 'UAEGTM team', 'published', 0, 0, 33, '["habibi research","recommendations","suggestions","hypotheses","accuracy"]', '["habibi-ai-limitations-and-best-practices","finding-business-categories-for-your-product","how-to-research-your-ideal-customer-profile"]', 'Understanding Habibi''s Research Recommendations | UAEGTM', 'How Habibi research forms its suggestions, what each label means, why they''re hypotheses to test rather than facts, and what they can''t account for.', 'understanding habibi''s research recommendations where habibi''s suggestions come from what each label means why they''re hypotheses rather than facts and what habibi can''t take into account habibi research recommendations suggestions hypotheses accuracy habibi research assistant habibi''s research report is a set of informed suggestions knowing where they come from helps you decide which to trust and which to test first where suggestions come from habibi uses a large language model to reason about your description it receives your description and earlier turns of this research uaegtm''s lists of allowed values categories industries emirates seniorities and functions it doesn''t receive any records counts or contact details and it doesn''t know which businesses have bought products like yours its suggestions come from general knowledge of how businesses work applied to what you wrote the labels on a report label meaning suggestion habibi''s idea not a fact category searches a uaegtm category keyword match searches words in names and listings why this audience the reason behind the suggestion the report also says plainly that audiences are commercial suggestions not verified purchasing requirements and that matching businesses appear only when you run a search what''s checked and what isn''t checked by uaegtm before you see it every category industry emirate and role value is real values that don''t exist are turned into keyword searches or dropped not checked because no data can whether a kind of business actually needs your product how many of them will buy or whether a reason is right in your market that''s for you and your first campaign to test what habibi can''t account for your existing customers or pipeline prices budgets or buying cycles recent news about a sector or company anything you didn''t mention in your description getting better recommendations add detail who uses it size and where say what to leave out not hotels refine in follow-ups focus on food businesses tell it what worked suggest more like restaurants and cafes don''t treat a suggestion as market research before you commit budget open the searches check the counts and talk to a few businesses in each audience next step read habibi ai limitations and best practices for the rules that apply to all of habibi', 334, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-habibis-research-recommendations', 'ha_understanding-habibis-research-recommendations', 'Understanding Habibi''s Research Recommendations', 'Where Habibi''s suggestions come from, what each label means, why they''re hypotheses rather than facts, and what Habibi can''t take into account.', 'Habibi''s research report is a set of informed suggestions. Knowing where they come from helps you decide which to trust and which to test first.

## Where suggestions come from

Habibi uses a large language model to reason about your description. It receives:

- Your description and earlier turns of this research.
- UAEGTM''s lists of allowed values: categories, industries, emirates, seniorities and functions.

It doesn''t receive any records, counts or contact details, and it doesn''t know which businesses have bought products like yours. Its suggestions come from general knowledge of how businesses work, applied to what you wrote.

## The labels on a report

| Label | Meaning |
|---|---|
| Suggestion | Habibi''s idea, not a fact |
| Category | Searches a UAEGTM category |
| Keyword match | Searches words in names and listings |
| Why this audience | The reason behind the suggestion |

The report also says plainly that audiences are commercial suggestions, not verified purchasing requirements, and that matching businesses appear only when you run a search.

## What''s checked, and what isn''t

Checked by UAEGTM before you see it: every category, industry, emirate and role value is real. Values that don''t exist are turned into keyword searches or dropped.

Not checked, because no data can: whether a kind of business actually needs your product, how many of them will buy, or whether a reason is right in your market. That''s for you, and your first campaign, to test.

## What Habibi can''t account for

- Your existing customers or pipeline.
- Prices, budgets or buying cycles.
- Recent news about a sector or company.
- Anything you didn''t mention in your description.

## Getting better recommendations

- Add detail: who uses it, size and where.
- Say what to leave out: "not hotels".
- Refine in follow-ups: "focus on food businesses".
- Tell it what worked: "suggest more like restaurants and cafés".

> [!WARNING] Don''t treat a suggestion as market research. Before you commit budget, open the searches, check the counts and talk to a few businesses in each audience.

## Next step

Read [Habibi AI: Limitations and Best Practices](/help/articles/habibi-ai-limitations-and-best-practices) for the rules that apply to all of Habibi.
', '{"slug":"understanding-habibis-research-recommendations","categoryId":"hc_habibi-research-assistant","tags":["habibi research","recommendations","suggestions","hypotheses","accuracy"],"related":["habibi-ai-limitations-and-best-practices","finding-business-categories-for-your-product","how-to-research-your-ideal-customer-profile"],"seoTitle":"Understanding Habibi''s Research Recommendations | UAEGTM","metaDescription":"How Habibi research forms its suggestions, what each label means, why they''re hypotheses to test rather than facts, and what they can''t account for."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_habibi-ai-limitations-and-best-practices', 'habibi-ai-limitations-and-best-practices', 'hc_habibi-research-assistant', 'Habibi AI: Limitations and Best Practices', 'What Habibi can''t do, the daily limits, the data it uses, and practical habits that get precise filters and useful research every time.', 'Habibi is designed to be useful and to stay out of the way of anything it can''t do reliably. This article sets out its limits and the habits that get the best results.

## What Habibi can''t do

- **Reveal, export or spend credits.** Those always need you.
- **See records or contact details.** It never reads the people or businesses in a search.
- **Invent filters.** It can only use values UAEGTM has. Anything else is listed as **Not applied**.
- **Change settings** or act for other members.
- **Answer general questions** unrelated to finding UAE businesses and people.

## Limits

UAEGTM sets daily message limits per person and per workspace. When a limit is reached, Habibi says so and your searches keep working normally. Limits reset each day. If Habibi isn''t shown at all, it isn''t switched on for UAEGTM right now.

## The data Habibi uses

For each message, Habibi receives your message, recent turns of the same conversation, your current filters and the list of allowed values. Nothing else: no records, counts or contact details. Saved research is private to you.

## Best practices for search requests

| Do | Instead of |
|---|---|
| "Sales directors at logistics companies in Dubai with 51-200 employees" | "good leads in Dubai" |
| Name the emirate or area | "near me" |
| One request, then refine | Five requirements in one sentence |
| Check the applied filters | Assuming every word became a filter |

After Habibi answers, read the list of applied filters and anything **Not applied**. If something important wasn''t applied, set it yourself in the filter panel.

## Best practices for research

- Describe the product, the user and the place in one or two sentences.
- Say what to exclude.
- Treat every audience as a hypothesis and test it with real counts.
- Save the profile that works so the team can reuse it.

> [!TIP] Habibi is fastest for setting several filters at once. For a single change, such as adding an emirate, the filter panel is quicker.

## When results look wrong

- The count is zero: a typed filter, such as an industry or location word, may not be a known value. Check the applied filters.
- An audience doesn''t fit: untick it or ask Habibi to leave it out.
- Habibi can''t answer: try again shortly; if it keeps failing, use the filters directly and contact support.

## Next step

See how credits work before you reveal anything in [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).
', 'UAEGTM team', 'published', 0, 0, 34, '["habibi","limitations","best practices","daily limit","privacy"]', '["introducing-habibi-ai","understanding-habibis-research-recommendations","troubleshooting-search-problems"]', 'Habibi AI: Limitations and Best Practices | UAEGTM', 'What Habibi can and can''t do in UAEGTM, its daily limits, the data it uses, and habits that get you precise filters and useful audience research.', 'habibi ai limitations and best practices what habibi can''t do the daily limits the data it uses and practical habits that get precise filters and useful research every time habibi limitations best practices daily limit privacy habibi research assistant habibi is designed to be useful and to stay out of the way of anything it can''t do reliably this article sets out its limits and the habits that get the best results what habibi can''t do reveal export or spend credits those always need you see records or contact details it never reads the people or businesses in a search invent filters it can only use values uaegtm has anything else is listed as not applied change settings or act for other members answer general questions unrelated to finding uae businesses and people limits uaegtm sets daily message limits per person and per workspace when a limit is reached habibi says so and your searches keep working normally limits reset each day if habibi isn''t shown at all it isn''t switched on for uaegtm right now the data habibi uses for each message habibi receives your message recent turns of the same conversation your current filters and the list of allowed values nothing else no records counts or contact details saved research is private to you best practices for search requests do instead of sales directors at logistics companies in dubai with 51-200 employees good leads in dubai name the emirate or area near me one request then refine five requirements in one sentence check the applied filters assuming every word became a filter after habibi answers read the list of applied filters and anything not applied if something important wasn''t applied set it yourself in the filter panel best practices for research describe the product the user and the place in one or two sentences say what to exclude treat every audience as a hypothesis and test it with real counts save the profile that works so the team can reuse it habibi is fastest for setting several filters at once for a single change such as adding an emirate the filter panel is quicker when results look wrong the count is zero a typed filter such as an industry or location word may not be a known value check the applied filters an audience doesn''t fit untick it or ask habibi to leave it out habibi can''t answer try again shortly if it keeps failing use the filters directly and contact support next step see how credits work before you reveal anything in what are uaegtm credits', 390, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_habibi-ai-limitations-and-best-practices', 'ha_habibi-ai-limitations-and-best-practices', 'Habibi AI: Limitations and Best Practices', 'What Habibi can''t do, the daily limits, the data it uses, and practical habits that get precise filters and useful research every time.', 'Habibi is designed to be useful and to stay out of the way of anything it can''t do reliably. This article sets out its limits and the habits that get the best results.

## What Habibi can''t do

- **Reveal, export or spend credits.** Those always need you.
- **See records or contact details.** It never reads the people or businesses in a search.
- **Invent filters.** It can only use values UAEGTM has. Anything else is listed as **Not applied**.
- **Change settings** or act for other members.
- **Answer general questions** unrelated to finding UAE businesses and people.

## Limits

UAEGTM sets daily message limits per person and per workspace. When a limit is reached, Habibi says so and your searches keep working normally. Limits reset each day. If Habibi isn''t shown at all, it isn''t switched on for UAEGTM right now.

## The data Habibi uses

For each message, Habibi receives your message, recent turns of the same conversation, your current filters and the list of allowed values. Nothing else: no records, counts or contact details. Saved research is private to you.

## Best practices for search requests

| Do | Instead of |
|---|---|
| "Sales directors at logistics companies in Dubai with 51-200 employees" | "good leads in Dubai" |
| Name the emirate or area | "near me" |
| One request, then refine | Five requirements in one sentence |
| Check the applied filters | Assuming every word became a filter |

After Habibi answers, read the list of applied filters and anything **Not applied**. If something important wasn''t applied, set it yourself in the filter panel.

## Best practices for research

- Describe the product, the user and the place in one or two sentences.
- Say what to exclude.
- Treat every audience as a hypothesis and test it with real counts.
- Save the profile that works so the team can reuse it.

> [!TIP] Habibi is fastest for setting several filters at once. For a single change, such as adding an emirate, the filter panel is quicker.

## When results look wrong

- The count is zero: a typed filter, such as an industry or location word, may not be a known value. Check the applied filters.
- An audience doesn''t fit: untick it or ask Habibi to leave it out.
- Habibi can''t answer: try again shortly; if it keeps failing, use the filters directly and contact support.

## Next step

See how credits work before you reveal anything in [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).
', '{"slug":"habibi-ai-limitations-and-best-practices","categoryId":"hc_habibi-research-assistant","tags":["habibi","limitations","best practices","daily limit","privacy"],"related":["introducing-habibi-ai","understanding-habibis-research-recommendations","troubleshooting-search-problems"],"seoTitle":"Habibi AI: Limitations and Best Practices | UAEGTM","metaDescription":"What Habibi can and can''t do in UAEGTM, its daily limits, the data it uses, and habits that get you precise filters and useful audience research."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_understanding-uaegtm-pricing', 'understanding-uaegtm-pricing', 'hc_pricing-credits-and-payments', 'Understanding UAEGTM Pricing', 'How UAEGTM pricing works: free searching, one-time credit packages, what credits pay for, and where to see the current prices.', 'UAEGTM is priced on one idea: you pay for the contact details you actually use, not for access. Searching, filtering, browsing records, saving lists and using Habibi are free. Credits pay for revealing contact details and exporting them.

## The packages

Credits are sold in one-time packages. The packages on sale right now:

{{packs|The current packages and prices are on the [Pricing page](/pricing).}}

Prices are in AED. The [Pricing page](/pricing) always shows the current packages, read from the same settings checkout uses.

## What costs credits

| Action | Credits |
|---|---|
| Searching, filtering, opening profiles | Free |
| Saving records and searches | Free |
| Habibi and Habibi research | Free, within daily limits |
| Revealing an email | {{reveal:email|The cost shown before you confirm}} |
| Revealing a phone number | {{reveal:phone|The cost shown before you confirm}} |
| Exporting fields not yet revealed in your workspace | The same as revealing them, shown before you confirm |
| Re-downloading an export within 7 days | Free |

A detail your workspace has already revealed is never charged again, whether you reveal it again, export it or someone else in your team uses it.

## No subscription

There''s no monthly plan and nothing renews. You buy a package when you need credits and use them across your workspace. Purchased credits {{validity|follow the expiry rule shown on the Pricing page}}. See [Understanding Credit Expiry](/help/articles/understanding-credit-expiry).

## Everything is included

Every account gets every feature: all three searches, Opportunity Finder, Habibi, lists, the Pipeline, team roles, spending limits, usage reports and integrations as they open. Packages differ only in how many credits they hold and the price per credit.

## Choosing a package

Work out roughly how many contacts you''ll reveal in the next few months. For example, 300 emails a month for three months is 900 reveals. Pick the package that covers it, and remember that unused credits stay in the workspace balance until they expire.

> [!NOTE] UAEGTM is preparing to launch. Until checkout opens, payments run in test mode and the Pricing page says when buying isn''t available yet.

## Who can buy

Only the workspace owner can buy credits. Admins and members spend from the workspace balance within any limits the owner sets.

## Next step

Read [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits) for how the balance works.
', 'UAEGTM team', 'published', 1, 0, 35, '["pricing","packages","credits","pay as you go","cost"]', '["what-are-uaegtm-credits","purchasing-credit-packages","how-pay-as-you-go-billing-works"]', 'Understanding UAEGTM Pricing: Packages and Credits | UAEGTM', 'How UAEGTM pricing works: free searching and previews, one-time credit packages with no subscription, and what reveals and exports cost in credits.', 'understanding uaegtm pricing how uaegtm pricing works free searching one-time credit packages what credits pay for and where to see the current prices pricing packages credits pay as you go cost pricing credits payments uaegtm is priced on one idea you pay for the contact details you actually use not for access searching filtering browsing records saving lists and using habibi are free credits pay for revealing contact details and exporting them the packages credits are sold in one-time packages the packages on sale right now package credits price per 1 000 credits starter 2 000 aed 99 aed 49 50 prices are in aed the pricing page always shows the current packages read from the same settings checkout uses what costs credits action credits searching filtering opening profiles free saving records and searches free habibi and habibi research free within daily limits revealing an email 1 credit revealing a phone number 2 credits exporting fields not yet revealed in your workspace the same as revealing them shown before you confirm re-downloading an export within 7 days free a detail your workspace has already revealed is never charged again whether you reveal it again export it or someone else in your team uses it no subscription there''s no monthly plan and nothing renews you buy a package when you need credits and use them across your workspace purchased credits expire 12 months after purchase see understanding credit expiry everything is included every account gets every feature all three searches opportunity finder habibi lists the pipeline team roles spending limits usage reports and integrations as they open packages differ only in how many credits they hold and the price per credit choosing a package work out roughly how many contacts you''ll reveal in the next few months for example 300 emails a month for three months is 900 reveals pick the package that covers it and remember that unused credits stay in the workspace balance until they expire uaegtm is preparing to launch until checkout opens payments run in test mode and the pricing page says when buying isn''t available yet who can buy only the workspace owner can buy credits admins and members spend from the workspace balance within any limits the owner sets next step read what are uaegtm credits for how the balance works', 349, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_understanding-uaegtm-pricing', 'ha_understanding-uaegtm-pricing', 'Understanding UAEGTM Pricing', 'How UAEGTM pricing works: free searching, one-time credit packages, what credits pay for, and where to see the current prices.', 'UAEGTM is priced on one idea: you pay for the contact details you actually use, not for access. Searching, filtering, browsing records, saving lists and using Habibi are free. Credits pay for revealing contact details and exporting them.

## The packages

Credits are sold in one-time packages. The packages on sale right now:

{{packs|The current packages and prices are on the [Pricing page](/pricing).}}

Prices are in AED. The [Pricing page](/pricing) always shows the current packages, read from the same settings checkout uses.

## What costs credits

| Action | Credits |
|---|---|
| Searching, filtering, opening profiles | Free |
| Saving records and searches | Free |
| Habibi and Habibi research | Free, within daily limits |
| Revealing an email | {{reveal:email|The cost shown before you confirm}} |
| Revealing a phone number | {{reveal:phone|The cost shown before you confirm}} |
| Exporting fields not yet revealed in your workspace | The same as revealing them, shown before you confirm |
| Re-downloading an export within 7 days | Free |

A detail your workspace has already revealed is never charged again, whether you reveal it again, export it or someone else in your team uses it.

## No subscription

There''s no monthly plan and nothing renews. You buy a package when you need credits and use them across your workspace. Purchased credits {{validity|follow the expiry rule shown on the Pricing page}}. See [Understanding Credit Expiry](/help/articles/understanding-credit-expiry).

## Everything is included

Every account gets every feature: all three searches, Opportunity Finder, Habibi, lists, the Pipeline, team roles, spending limits, usage reports and integrations as they open. Packages differ only in how many credits they hold and the price per credit.

## Choosing a package

Work out roughly how many contacts you''ll reveal in the next few months. For example, 300 emails a month for three months is 900 reveals. Pick the package that covers it, and remember that unused credits stay in the workspace balance until they expire.

> [!NOTE] UAEGTM is preparing to launch. Until checkout opens, payments run in test mode and the Pricing page says when buying isn''t available yet.

## Who can buy

Only the workspace owner can buy credits. Admins and members spend from the workspace balance within any limits the owner sets.

## Next step

Read [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits) for how the balance works.
', '{"slug":"understanding-uaegtm-pricing","categoryId":"hc_pricing-credits-and-payments","tags":["pricing","packages","credits","pay as you go","cost"],"related":["what-are-uaegtm-credits","purchasing-credit-packages","how-pay-as-you-go-billing-works"],"seoTitle":"Understanding UAEGTM Pricing: Packages and Credits | UAEGTM","metaDescription":"How UAEGTM pricing works: free searching and previews, one-time credit packages with no subscription, and what reveals and exports cost in credits."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-the-free-trial-works', 'how-the-free-trial-works', 'hc_pricing-credits-and-payments', 'How the Free Trial Works', 'When a free trial is available, how many credits it includes, how long it lasts, who can get one, and what happens when it ends.', 'UAEGTM can give new workspaces a small number of free credits to try reveals and exports before buying. The trial is switched on and off by UAEGTM, so it isn''t always available.

## Is the trial on right now?

The [Pricing page](/pricing) shows the current state. When the trial is off it says "Free trial currently unavailable", and new workspaces don''t receive trial credits.

When it''s on, the Pricing page shows how many trial credits a new workspace receives and how many days they last. A new workspace receives them during first-time setup.

## How you get it

:::steps
1. Create your account: sign up with your work email or Google.
2. Create a workspace: the trial is given to a new workspace during first-time setup.
3. See it confirmed: the last setup step shows the trial credits and when they end.
:::

## Who can get one

- **One trial per person.** Creating a second workspace doesn''t give a second trial.
- **One trial per company domain.** If a colleague at the same company already used the trial, a new workspace on that domain doesn''t get another.
- Free email providers, such as Gmail or Outlook, aren''t treated as one company, so the domain rule doesn''t apply to them; the one-per-person rule still does.

## What trial credits can do

Trial credits work like any other credits: reveal emails and phone numbers, or export records. Every cost is shown before you confirm, and details your workspace already revealed aren''t charged again.

## When the trial ends

Unused trial credits expire when the trial ends. Anything you revealed during the trial stays revealed for your workspace. Your lists, saved searches and research stay too: only the unused trial balance goes.

> [!TIP] Spend trial credits on a small, specific list, such as 10 to 20 people you''d genuinely contact. It''s the best way to judge whether the data fits your market.

## Trial credits and purchases

If you buy a package during the trial, both balances sit in the workspace. UAEGTM spends the credits that expire soonest first, so trial credits are used before purchased ones.

## Next step

See how the balance works in [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).
', 'UAEGTM team', 'published', 0, 0, 36, '["free trial","trial credits","sign up","expiry"]', '["understanding-uaegtm-pricing","setting-up-your-workspace","understanding-credit-expiry"]', 'How the UAEGTM Free Trial Works | UAEGTM', 'How UAEGTM''s free trial works when it''s on: the trial credits, how long they last, who can get one, and what happens to unused trial credits.', 'how the free trial works when a free trial is available how many credits it includes how long it lasts who can get one and what happens when it ends free trial trial credits sign up expiry pricing credits payments uaegtm can give new workspaces a small number of free credits to try reveals and exports before buying the trial is switched on and off by uaegtm so it isn''t always available is the trial on right now the pricing page shows the current state when the trial is off it says free trial currently unavailable and new workspaces don''t receive trial credits when it''s on the pricing page shows how many trial credits a new workspace receives and how many days they last a new workspace receives them during first-time setup how you get it create your account sign up with your work email or google create a workspace the trial is given to a new workspace during first-time setup see it confirmed the last setup step shows the trial credits and when they end who can get one one trial per person creating a second workspace doesn''t give a second trial one trial per company domain if a colleague at the same company already used the trial a new workspace on that domain doesn''t get another free email providers such as gmail or outlook aren''t treated as one company so the domain rule doesn''t apply to them the one-per-person rule still does what trial credits can do trial credits work like any other credits reveal emails and phone numbers or export records every cost is shown before you confirm and details your workspace already revealed aren''t charged again when the trial ends unused trial credits expire when the trial ends anything you revealed during the trial stays revealed for your workspace your lists saved searches and research stay too only the unused trial balance goes spend trial credits on a small specific list such as 10 to 20 people you''d genuinely contact it''s the best way to judge whether the data fits your market trial credits and purchases if you buy a package during the trial both balances sit in the workspace uaegtm spends the credits that expire soonest first so trial credits are used before purchased ones next step see how the balance works in what are uaegtm credits', 352, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-the-free-trial-works', 'ha_how-the-free-trial-works', 'How the Free Trial Works', 'When a free trial is available, how many credits it includes, how long it lasts, who can get one, and what happens when it ends.', 'UAEGTM can give new workspaces a small number of free credits to try reveals and exports before buying. The trial is switched on and off by UAEGTM, so it isn''t always available.

## Is the trial on right now?

The [Pricing page](/pricing) shows the current state. When the trial is off it says "Free trial currently unavailable", and new workspaces don''t receive trial credits.

When it''s on, the Pricing page shows how many trial credits a new workspace receives and how many days they last. A new workspace receives them during first-time setup.

## How you get it

:::steps
1. Create your account: sign up with your work email or Google.
2. Create a workspace: the trial is given to a new workspace during first-time setup.
3. See it confirmed: the last setup step shows the trial credits and when they end.
:::

## Who can get one

- **One trial per person.** Creating a second workspace doesn''t give a second trial.
- **One trial per company domain.** If a colleague at the same company already used the trial, a new workspace on that domain doesn''t get another.
- Free email providers, such as Gmail or Outlook, aren''t treated as one company, so the domain rule doesn''t apply to them; the one-per-person rule still does.

## What trial credits can do

Trial credits work like any other credits: reveal emails and phone numbers, or export records. Every cost is shown before you confirm, and details your workspace already revealed aren''t charged again.

## When the trial ends

Unused trial credits expire when the trial ends. Anything you revealed during the trial stays revealed for your workspace. Your lists, saved searches and research stay too: only the unused trial balance goes.

> [!TIP] Spend trial credits on a small, specific list, such as 10 to 20 people you''d genuinely contact. It''s the best way to judge whether the data fits your market.

## Trial credits and purchases

If you buy a package during the trial, both balances sit in the workspace. UAEGTM spends the credits that expire soonest first, so trial credits are used before purchased ones.

## Next step

See how the balance works in [What Are UAEGTM Credits?](/help/articles/what-are-uaegtm-credits).
', '{"slug":"how-the-free-trial-works","categoryId":"hc_pricing-credits-and-payments","tags":["free trial","trial credits","sign up","expiry"],"related":["understanding-uaegtm-pricing","setting-up-your-workspace","understanding-credit-expiry"],"seoTitle":"How the UAEGTM Free Trial Works | UAEGTM","metaDescription":"How UAEGTM''s free trial works when it''s on: the trial credits, how long they last, who can get one, and what happens to unused trial credits."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_what-are-uaegtm-credits', 'what-are-uaegtm-credits', 'hc_pricing-credits-and-payments', 'What Are UAEGTM Credits?', 'Credits are the workspace balance you spend on reveals and exports. Learn what''s free, how costs are shown, reserved credits and the spending order.', 'Credits are UAEGTM''s unit of spend. Your workspace has one balance, shown in the top bar, and every reveal or export of contact details uses credits from it.

## What credits pay for

- **Revealing a contact detail**: an email costs {{reveal:email|the price shown before you confirm}}, a phone number {{reveal:phone|the price shown before you confirm}}.
- **Exporting contact fields** your workspace hasn''t revealed yet.

Everything else is free: searching, profiles, lists, saved searches, the Pipeline, Habibi and re-downloading an export within 7 days.

## You always see the cost first

Before anything is charged, UAEGTM shows the cost and your balance. For a bulk action, such as revealing a list or exporting, you see a quote. If prices or the records change before you confirm, the quote is refused with a message and you see the new one. You''re never charged a different amount from the one you confirmed.

## Never charged twice

Once your workspace reveals a detail, it stays revealed for everyone in the workspace. Revealing it again, exporting it or another member using it doesn''t cost anything. Details that are unavailable, or removed for privacy, are never charged.

## Reserved credits

Some jobs, such as a large export, reserve credits while they run. Reserved credits are shown separately on **Credits & usage** as held for jobs that are running. When the job finishes, the reservation becomes a charge for what was actually delivered; if it stops, the unused part is released back to the balance.

## Where credits come from

| Source | Notes |
|---|---|
| Packages you buy | One-time purchases; they {{validity|follow the expiry rule shown on the Pricing page}} |
| Free trial | When available; expires when the trial ends |
| Promotions | Granted by UAEGTM with their own expiry |

## Spending order

UAEGTM spends the credits that expire soonest first, then credits without an expiry, oldest first. You never have to choose.

## Seeing your credits

Open **Credits & usage** from the sidebar or the top bar to see the balance, credits received, transactions, usage by product and by team member, and credits that expire in the next 60 days.

> [!NOTE] The balance belongs to the workspace. Owners can set monthly spending limits for the workspace and for each member. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Next step

See the cost of each reveal in [How Much Does an Email Reveal Cost?](/help/articles/how-much-does-an-email-reveal-cost) and [How Much Does a Phone Reveal Cost?](/help/articles/how-much-does-a-phone-reveal-cost).
', 'UAEGTM team', 'published', 1, 0, 37, '["credits","balance","reveal","export","reserved credits"]', '["understanding-uaegtm-pricing","understanding-contact-reveals","understanding-export-credit-costs"]', 'What Are UAEGTM Credits? How the Balance Works | UAEGTM', 'UAEGTM credits explained: the workspace balance for reveals and exports, what''s free, how costs are shown first, reserved credits and the spending order.', 'what are uaegtm credits credits are the workspace balance you spend on reveals and exports learn what''s free how costs are shown reserved credits and the spending order credits balance reveal export reserved credits pricing credits payments credits are uaegtm''s unit of spend your workspace has one balance shown in the top bar and every reveal or export of contact details uses credits from it what credits pay for revealing a contact detail an email costs 1 credit a phone number 2 credits exporting contact fields your workspace hasn''t revealed yet everything else is free searching profiles lists saved searches the pipeline habibi and re-downloading an export within 7 days you always see the cost first before anything is charged uaegtm shows the cost and your balance for a bulk action such as revealing a list or exporting you see a quote if prices or the records change before you confirm the quote is refused with a message and you see the new one you''re never charged a different amount from the one you confirmed never charged twice once your workspace reveals a detail it stays revealed for everyone in the workspace revealing it again exporting it or another member using it doesn''t cost anything details that are unavailable or removed for privacy are never charged reserved credits some jobs such as a large export reserve credits while they run reserved credits are shown separately on credits usage as held for jobs that are running when the job finishes the reservation becomes a charge for what was actually delivered if it stops the unused part is released back to the balance where credits come from source notes packages you buy one-time purchases they expire 12 months after purchase free trial when available expires when the trial ends promotions granted by uaegtm with their own expiry spending order uaegtm spends the credits that expire soonest first then credits without an expiry oldest first you never have to choose seeing your credits open credits usage from the sidebar or the top bar to see the balance credits received transactions usage by product and by team member and credits that expire in the next 60 days the balance belongs to the workspace owners can set monthly spending limits for the workspace and for each member see understanding workspace spending limits next step see the cost of each reveal in how much does an email reveal cost and how much does a phone reveal cost', 374, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_what-are-uaegtm-credits', 'ha_what-are-uaegtm-credits', 'What Are UAEGTM Credits?', 'Credits are the workspace balance you spend on reveals and exports. Learn what''s free, how costs are shown, reserved credits and the spending order.', 'Credits are UAEGTM''s unit of spend. Your workspace has one balance, shown in the top bar, and every reveal or export of contact details uses credits from it.

## What credits pay for

- **Revealing a contact detail**: an email costs {{reveal:email|the price shown before you confirm}}, a phone number {{reveal:phone|the price shown before you confirm}}.
- **Exporting contact fields** your workspace hasn''t revealed yet.

Everything else is free: searching, profiles, lists, saved searches, the Pipeline, Habibi and re-downloading an export within 7 days.

## You always see the cost first

Before anything is charged, UAEGTM shows the cost and your balance. For a bulk action, such as revealing a list or exporting, you see a quote. If prices or the records change before you confirm, the quote is refused with a message and you see the new one. You''re never charged a different amount from the one you confirmed.

## Never charged twice

Once your workspace reveals a detail, it stays revealed for everyone in the workspace. Revealing it again, exporting it or another member using it doesn''t cost anything. Details that are unavailable, or removed for privacy, are never charged.

## Reserved credits

Some jobs, such as a large export, reserve credits while they run. Reserved credits are shown separately on **Credits & usage** as held for jobs that are running. When the job finishes, the reservation becomes a charge for what was actually delivered; if it stops, the unused part is released back to the balance.

## Where credits come from

| Source | Notes |
|---|---|
| Packages you buy | One-time purchases; they {{validity|follow the expiry rule shown on the Pricing page}} |
| Free trial | When available; expires when the trial ends |
| Promotions | Granted by UAEGTM with their own expiry |

## Spending order

UAEGTM spends the credits that expire soonest first, then credits without an expiry, oldest first. You never have to choose.

## Seeing your credits

Open **Credits & usage** from the sidebar or the top bar to see the balance, credits received, transactions, usage by product and by team member, and credits that expire in the next 60 days.

> [!NOTE] The balance belongs to the workspace. Owners can set monthly spending limits for the workspace and for each member. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Next step

See the cost of each reveal in [How Much Does an Email Reveal Cost?](/help/articles/how-much-does-an-email-reveal-cost) and [How Much Does a Phone Reveal Cost?](/help/articles/how-much-does-a-phone-reveal-cost).
', '{"slug":"what-are-uaegtm-credits","categoryId":"hc_pricing-credits-and-payments","tags":["credits","balance","reveal","export","reserved credits"],"related":["understanding-uaegtm-pricing","understanding-contact-reveals","understanding-export-credit-costs"],"seoTitle":"What Are UAEGTM Credits? How the Balance Works | UAEGTM","metaDescription":"UAEGTM credits explained: the workspace balance for reveals and exports, what''s free, how costs are shown first, reserved credits and the spending order."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-much-does-an-email-reveal-cost', 'how-much-does-an-email-reveal-cost', 'hc_pricing-credits-and-payments', 'How Much Does an Email Reveal Cost?', 'The current credit cost of revealing an email, when you''re not charged, how verification affects the charge, and how to estimate a campaign.', 'Revealing an email address costs **{{reveal:email|the credit price shown in the app before you confirm}}**. The price is set by UAEGTM and always shown, with your balance, before you confirm a reveal.

## What you get for it

The email address, shown to everyone in your workspace from then on. Reveal it once and it''s unlocked for your whole team: viewing it again, exporting it or another member using it costs nothing more.

## When you''re not charged

- The email was already revealed by someone in your workspace.
- The record is unavailable, or the email was removed for privacy.
- UAEGTM''s email check is on and the address doesn''t pass.
- The reveal fails for any reason before the email is shown.

## Email checks

When UAEGTM''s email verification is switched on, each email is checked at the moment you reveal it, before any credits are used.

| Result | What happens |
|---|---|
| Verified | The email is revealed, marked Verified, and charged |
| Invalid, Disposable, Catch-all or Unknown | Not revealed, not charged |
| The check can''t run right now | Nothing revealed or charged; try again shortly |

A source''s own "verified" claim is shown as the source''s claim, never as UAEGTM''s Verified label.

## Estimating a campaign

:::steps
1. Build the list: for example, 200 people with Has: Business email on file.
2. Check what''s already revealed: unlocked emails are free.
3. Multiply: the remaining emails times the price per email.
4. Check your balance and limits: the quote shows both before you confirm.
:::

> [!TIP] Filter by **Has: Business email on file** before revealing. It keeps the list to people with a company-domain address, which usually suits B2B outreach better than personal addresses.

## Revealing in bulk

You can reveal emails for several records at once from a list or a selection. You see one quote for the whole batch. Records whose email is already unlocked aren''t counted.

## Exporting instead

Exporting the email field charges the same as revealing it, for emails not yet unlocked in your workspace. After an export, those emails count as revealed. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## Next step

Compare with [How Much Does a Phone Reveal Cost?](/help/articles/how-much-does-a-phone-reveal-cost).
', 'UAEGTM team', 'published', 0, 0, 38, '["email reveal","cost","credits","verification","price"]', '["how-much-does-a-phone-reveal-cost","understanding-contact-reveals","what-are-uaegtm-credits"]', 'How Much Does an Email Reveal Cost in UAEGTM? | UAEGTM', 'The current credit cost of an email reveal in UAEGTM, when you aren''t charged, how email checks affect the charge, and how to estimate a campaign''s cost.', 'how much does an email reveal cost the current credit cost of revealing an email when you''re not charged how verification affects the charge and how to estimate a campaign email reveal cost credits verification price pricing credits payments revealing an email address costs 1 credit the price is set by uaegtm and always shown with your balance before you confirm a reveal what you get for it the email address shown to everyone in your workspace from then on reveal it once and it''s unlocked for your whole team viewing it again exporting it or another member using it costs nothing more when you''re not charged the email was already revealed by someone in your workspace the record is unavailable or the email was removed for privacy uaegtm''s email check is on and the address doesn''t pass the reveal fails for any reason before the email is shown email checks when uaegtm''s email verification is switched on each email is checked at the moment you reveal it before any credits are used result what happens verified the email is revealed marked verified and charged invalid disposable catch-all or unknown not revealed not charged the check can''t run right now nothing revealed or charged try again shortly a source''s own verified claim is shown as the source''s claim never as uaegtm''s verified label estimating a campaign build the list for example 200 people with has business email on file check what''s already revealed unlocked emails are free multiply the remaining emails times the price per email check your balance and limits the quote shows both before you confirm filter by has business email on file before revealing it keeps the list to people with a company-domain address which usually suits b2b outreach better than personal addresses revealing in bulk you can reveal emails for several records at once from a list or a selection you see one quote for the whole batch records whose email is already unlocked aren''t counted exporting instead exporting the email field charges the same as revealing it for emails not yet unlocked in your workspace after an export those emails count as revealed see understanding export credit costs next step compare with how much does a phone reveal cost', 335, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-much-does-an-email-reveal-cost', 'ha_how-much-does-an-email-reveal-cost', 'How Much Does an Email Reveal Cost?', 'The current credit cost of revealing an email, when you''re not charged, how verification affects the charge, and how to estimate a campaign.', 'Revealing an email address costs **{{reveal:email|the credit price shown in the app before you confirm}}**. The price is set by UAEGTM and always shown, with your balance, before you confirm a reveal.

## What you get for it

The email address, shown to everyone in your workspace from then on. Reveal it once and it''s unlocked for your whole team: viewing it again, exporting it or another member using it costs nothing more.

## When you''re not charged

- The email was already revealed by someone in your workspace.
- The record is unavailable, or the email was removed for privacy.
- UAEGTM''s email check is on and the address doesn''t pass.
- The reveal fails for any reason before the email is shown.

## Email checks

When UAEGTM''s email verification is switched on, each email is checked at the moment you reveal it, before any credits are used.

| Result | What happens |
|---|---|
| Verified | The email is revealed, marked Verified, and charged |
| Invalid, Disposable, Catch-all or Unknown | Not revealed, not charged |
| The check can''t run right now | Nothing revealed or charged; try again shortly |

A source''s own "verified" claim is shown as the source''s claim, never as UAEGTM''s Verified label.

## Estimating a campaign

:::steps
1. Build the list: for example, 200 people with Has: Business email on file.
2. Check what''s already revealed: unlocked emails are free.
3. Multiply: the remaining emails times the price per email.
4. Check your balance and limits: the quote shows both before you confirm.
:::

> [!TIP] Filter by **Has: Business email on file** before revealing. It keeps the list to people with a company-domain address, which usually suits B2B outreach better than personal addresses.

## Revealing in bulk

You can reveal emails for several records at once from a list or a selection. You see one quote for the whole batch. Records whose email is already unlocked aren''t counted.

## Exporting instead

Exporting the email field charges the same as revealing it, for emails not yet unlocked in your workspace. After an export, those emails count as revealed. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## Next step

Compare with [How Much Does a Phone Reveal Cost?](/help/articles/how-much-does-a-phone-reveal-cost).
', '{"slug":"how-much-does-an-email-reveal-cost","categoryId":"hc_pricing-credits-and-payments","tags":["email reveal","cost","credits","verification","price"],"related":["how-much-does-a-phone-reveal-cost","understanding-contact-reveals","what-are-uaegtm-credits"],"seoTitle":"How Much Does an Email Reveal Cost in UAEGTM? | UAEGTM","metaDescription":"The current credit cost of an email reveal in UAEGTM, when you aren''t charged, how email checks affect the charge, and how to estimate a campaign''s cost."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_how-much-does-a-phone-reveal-cost', 'how-much-does-a-phone-reveal-cost', 'hc_pricing-credits-and-payments', 'How Much Does a Phone Reveal Cost?', 'The current credit cost of revealing a phone number, direct phones versus company numbers, when you''re not charged, and how to plan calls.', 'Revealing a phone number costs **{{reveal:phone|the credit price shown in the app before you confirm}}**. Like every charge, the cost and your balance are shown before you confirm.

## Which number you''re revealing

UAEGTM keeps different kinds of number apart, and never shows a company''s main number as someone''s direct line.

| On file | Means | Typical use |
|---|---|---|
| Direct phone | A number belonging to the person | Calling a decision-maker |
| Company phone | The company''s main number | Reaching reception or a switchboard |
| Phone (local business) | The business''s listed number | Calling a shop, clinic or restaurant |

Use **Has: Direct phone on file** in People search when you need people''s own lines.

## Once revealed, free for the team

A revealed number stays visible to everyone in your workspace. Revealing it again, exporting it or another member using it costs nothing more.

## When you''re not charged

- The number was already revealed in your workspace.
- The record is unavailable, or the number was removed for privacy.
- The reveal fails before the number is shown.

## Planning a calling list

:::steps
1. Filter for reachability: Has: Direct phone on file, or Phone for local businesses.
2. Add the records to a list: so you reveal only the ones you''ll call.
3. Reveal in one batch: one quote shows the total, leaving out numbers already unlocked.
4. Track calls on the Pipeline: mark records as Contacted or Meeting and set follow-ups.
:::

> [!WARNING] Respect the UAE''s working week and local rules when calling. Business hours are Monday to Friday in the Asia/Dubai time zone. Anyone who asks not to be contacted should be removed from your lists.

## Phones in exports

Exporting a phone field charges the same as revealing it, for numbers not yet unlocked. After the export, those numbers count as revealed for your workspace. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## Phone formats

Revealed UAE numbers are shown in international format, starting +971, so they work from any phone or dialler.

## Next step

Buy credits with [Purchasing Credit Packages](/help/articles/purchasing-credit-packages).
', 'UAEGTM team', 'published', 0, 0, 39, '["phone reveal","cost","credits","direct phone","company phone"]', '["how-much-does-an-email-reveal-cost","understanding-business-contact-channels","understanding-contact-reveals"]', 'How Much Does a Phone Reveal Cost in UAEGTM? | UAEGTM', 'The current credit cost of a phone reveal in UAEGTM, direct phones versus company numbers, when you aren''t charged and how to plan a calling list.', 'how much does a phone reveal cost the current credit cost of revealing a phone number direct phones versus company numbers when you''re not charged and how to plan calls phone reveal cost credits direct phone company phone pricing credits payments revealing a phone number costs 2 credits like every charge the cost and your balance are shown before you confirm which number you''re revealing uaegtm keeps different kinds of number apart and never shows a company''s main number as someone''s direct line on file means typical use direct phone a number belonging to the person calling a decision-maker company phone the company''s main number reaching reception or a switchboard phone local business the business''s listed number calling a shop clinic or restaurant use has direct phone on file in people search when you need people''s own lines once revealed free for the team a revealed number stays visible to everyone in your workspace revealing it again exporting it or another member using it costs nothing more when you''re not charged the number was already revealed in your workspace the record is unavailable or the number was removed for privacy the reveal fails before the number is shown planning a calling list filter for reachability has direct phone on file or phone for local businesses add the records to a list so you reveal only the ones you''ll call reveal in one batch one quote shows the total leaving out numbers already unlocked track calls on the pipeline mark records as contacted or meeting and set follow-ups respect the uae''s working week and local rules when calling business hours are monday to friday in the asia dubai time zone anyone who asks not to be contacted should be removed from your lists phones in exports exporting a phone field charges the same as revealing it for numbers not yet unlocked after the export those numbers count as revealed for your workspace see understanding export credit costs phone formats revealed uae numbers are shown in international format starting 971 so they work from any phone or dialler next step buy credits with purchasing credit packages', 313, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_how-much-does-a-phone-reveal-cost', 'ha_how-much-does-a-phone-reveal-cost', 'How Much Does a Phone Reveal Cost?', 'The current credit cost of revealing a phone number, direct phones versus company numbers, when you''re not charged, and how to plan calls.', 'Revealing a phone number costs **{{reveal:phone|the credit price shown in the app before you confirm}}**. Like every charge, the cost and your balance are shown before you confirm.

## Which number you''re revealing

UAEGTM keeps different kinds of number apart, and never shows a company''s main number as someone''s direct line.

| On file | Means | Typical use |
|---|---|---|
| Direct phone | A number belonging to the person | Calling a decision-maker |
| Company phone | The company''s main number | Reaching reception or a switchboard |
| Phone (local business) | The business''s listed number | Calling a shop, clinic or restaurant |

Use **Has: Direct phone on file** in People search when you need people''s own lines.

## Once revealed, free for the team

A revealed number stays visible to everyone in your workspace. Revealing it again, exporting it or another member using it costs nothing more.

## When you''re not charged

- The number was already revealed in your workspace.
- The record is unavailable, or the number was removed for privacy.
- The reveal fails before the number is shown.

## Planning a calling list

:::steps
1. Filter for reachability: Has: Direct phone on file, or Phone for local businesses.
2. Add the records to a list: so you reveal only the ones you''ll call.
3. Reveal in one batch: one quote shows the total, leaving out numbers already unlocked.
4. Track calls on the Pipeline: mark records as Contacted or Meeting and set follow-ups.
:::

> [!WARNING] Respect the UAE''s working week and local rules when calling. Business hours are Monday to Friday in the Asia/Dubai time zone. Anyone who asks not to be contacted should be removed from your lists.

## Phones in exports

Exporting a phone field charges the same as revealing it, for numbers not yet unlocked. After the export, those numbers count as revealed for your workspace. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## Phone formats

Revealed UAE numbers are shown in international format, starting +971, so they work from any phone or dialler.

## Next step

Buy credits with [Purchasing Credit Packages](/help/articles/purchasing-credit-packages).
', '{"slug":"how-much-does-a-phone-reveal-cost","categoryId":"hc_pricing-credits-and-payments","tags":["phone reveal","cost","credits","direct phone","company phone"],"related":["how-much-does-an-email-reveal-cost","understanding-business-contact-channels","understanding-contact-reveals"],"seoTitle":"How Much Does a Phone Reveal Cost in UAEGTM? | UAEGTM","metaDescription":"The current credit cost of a phone reveal in UAEGTM, direct phones versus company numbers, when you aren''t charged and how to plan a calling list."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');

INSERT INTO help_articles (id, slug, category_id, title, description, body, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, search_text, words, created_at, updated_at, published_at) VALUES
  ('ha_purchasing-credit-packages', 'purchasing-credit-packages', 'hc_pricing-credits-and-payments', 'Purchasing Credit Packages', 'How the workspace owner buys a credit package, adds optional add-on credits, pays securely and sees the credits arrive.', 'Credit packages are bought by the workspace owner and added to the workspace balance for the whole team. Each purchase is a one-time payment.

## Before you start

- **You need to be the owner.** Admins and members see "Only the workspace owner can buy credits."
- **Checkout must be open.** While UAEGTM prepares to launch, payments run in test mode and no real card is charged.
- **The workspace must be active.** A restricted workspace can''t buy credits until the restriction is lifted.

## Buying a package

:::steps
1. Open Billing: go to Settings, then Billing, or choose a package on the Pricing page.
2. Choose a package: the price and number of credits are shown, read from the same settings checkout uses.
3. Add add-on credits, if available: a top-up pack can be added to a main package and paid in the same order. The total appears once you pick one.
4. Pay: you''re taken to the payment provider''s secure checkout page. UAEGTM never sees your card details.
5. See the credits arrive: credits are added once the payment is confirmed, usually within moments.
:::

## The packages

{{packs|The current packages and prices are on the [Pricing page](/pricing).}}

## After paying

- The purchase appears under **Purchase history** in Billing.
- The credits appear on **Credits & usage**, with their expiry date. Purchased credits {{validity|follow the expiry rule shown on the Pricing page}}.
- Your receipt comes from the payment provider by email.

> [!NOTE] Each purchase is protected against double charging. If you refresh or go back during checkout, the same order is recognised and credits are granted once.

## If credits don''t arrive

Wait a minute and refresh Billing: a payment can take a moment to confirm. If the purchase shows as awaiting payment for longer, don''t pay again. Contact support with the time of the purchase. See [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).

## Buying more later

Buy another package whenever you need more. Balances add up; each purchase keeps its own expiry date, and UAEGTM spends the credits that expire soonest first.

## Next step

See how one-time billing works in [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works).
', 'UAEGTM team', 'published', 0, 0, 40, '["buy credits","packages","checkout","payment","add-on credits"]', '["understanding-uaegtm-pricing","how-pay-as-you-go-billing-works","payment-refunds-and-billing-questions"]', 'Purchasing UAEGTM Credit Packages: Step by Step | UAEGTM', 'How a UAEGTM workspace owner buys a credit package, adds optional add-on credits, pays on a secure checkout page and sees the credits arrive.', 'purchasing credit packages how the workspace owner buys a credit package adds optional add-on credits pays securely and sees the credits arrive buy credits packages checkout payment add-on credits pricing credits payments credit packages are bought by the workspace owner and added to the workspace balance for the whole team each purchase is a one-time payment before you start you need to be the owner admins and members see only the workspace owner can buy credits checkout must be open while uaegtm prepares to launch payments run in test mode and no real card is charged the workspace must be active a restricted workspace can''t buy credits until the restriction is lifted buying a package open billing go to settings then billing or choose a package on the pricing page choose a package the price and number of credits are shown read from the same settings checkout uses add add-on credits if available a top-up pack can be added to a main package and paid in the same order the total appears once you pick one pay you''re taken to the payment provider''s secure checkout page uaegtm never sees your card details see the credits arrive credits are added once the payment is confirmed usually within moments the packages package credits price per 1 000 credits starter 2 000 aed 99 aed 49 50 after paying the purchase appears under purchase history in billing the credits appear on credits usage with their expiry date purchased credits expire 12 months after purchase your receipt comes from the payment provider by email each purchase is protected against double charging if you refresh or go back during checkout the same order is recognised and credits are granted once if credits don''t arrive wait a minute and refresh billing a payment can take a moment to confirm if the purchase shows as awaiting payment for longer don''t pay again contact support with the time of the purchase see troubleshooting credit and payment issues buying more later buy another package whenever you need more balances add up each purchase keeps its own expiry date and uaegtm spends the credits that expire soonest first next step see how one-time billing works in how pay-as-you-go billing works', 335, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z');
INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES
  ('hr_purchasing-credit-packages', 'ha_purchasing-credit-packages', 'Purchasing Credit Packages', 'How the workspace owner buys a credit package, adds optional add-on credits, pays securely and sees the credits arrive.', 'Credit packages are bought by the workspace owner and added to the workspace balance for the whole team. Each purchase is a one-time payment.

## Before you start

- **You need to be the owner.** Admins and members see "Only the workspace owner can buy credits."
- **Checkout must be open.** While UAEGTM prepares to launch, payments run in test mode and no real card is charged.
- **The workspace must be active.** A restricted workspace can''t buy credits until the restriction is lifted.

## Buying a package

:::steps
1. Open Billing: go to Settings, then Billing, or choose a package on the Pricing page.
2. Choose a package: the price and number of credits are shown, read from the same settings checkout uses.
3. Add add-on credits, if available: a top-up pack can be added to a main package and paid in the same order. The total appears once you pick one.
4. Pay: you''re taken to the payment provider''s secure checkout page. UAEGTM never sees your card details.
5. See the credits arrive: credits are added once the payment is confirmed, usually within moments.
:::

## The packages

{{packs|The current packages and prices are on the [Pricing page](/pricing).}}

## After paying

- The purchase appears under **Purchase history** in Billing.
- The credits appear on **Credits & usage**, with their expiry date. Purchased credits {{validity|follow the expiry rule shown on the Pricing page}}.
- Your receipt comes from the payment provider by email.

> [!NOTE] Each purchase is protected against double charging. If you refresh or go back during checkout, the same order is recognised and credits are granted once.

## If credits don''t arrive

Wait a minute and refresh Billing: a payment can take a moment to confirm. If the purchase shows as awaiting payment for longer, don''t pay again. Contact support with the time of the purchase. See [Troubleshooting Credit and Payment Issues](/help/articles/troubleshooting-credit-and-payment-issues).

## Buying more later

Buy another package whenever you need more. Balances add up; each purchase keeps its own expiry date, and UAEGTM spends the credits that expire soonest first.

## Next step

See how one-time billing works in [How Pay-As-You-Go Billing Works](/help/articles/how-pay-as-you-go-billing-works).
', '{"slug":"purchasing-credit-packages","categoryId":"hc_pricing-credits-and-payments","tags":["buy credits","packages","checkout","payment","add-on credits"],"related":["understanding-uaegtm-pricing","how-pay-as-you-go-billing-works","payment-refunds-and-billing-questions"],"seoTitle":"Purchasing UAEGTM Credit Packages: Step by Step | UAEGTM","metaDescription":"How a UAEGTM workspace owner buys a credit package, adds optional add-on credits, pays on a secure checkout page and sees the credits arrive."}', 'system', 'Starter content', '2026-12-25T00:00:00.000Z');
