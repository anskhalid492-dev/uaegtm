+++
n: 9
title: Understanding the UAE B2B Database
slug: understanding-the-uae-b2b-database
category: uaegtm-databases
description: How UAEGTM's B2B database is organised into People and Companies, how the two connect, and what you can filter on.
tags: b2b, people, companies, decision-makers, database
related: what-is-included-in-a-company-record, what-is-included-in-a-business-contact-record, understanding-data-availability-and-limitations
seo: Understanding the UAE B2B Database: People and Companies | UAEGTM
meta: How UAEGTM's UAE B2B database works: people and companies as connected records, the filters each search offers, and how contact details stay protected.
featured: true
+++
The B2B database holds UAE companies and the professionals who work at them. In the app it appears as two searches, **People** and **Companies**, that share the same underlying records.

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

> [!NOTE] Industry, Location and Technologies in People search are matched exactly against UAEGTM's own values. A word that isn't a known value returns no results rather than a loose match, so pick from the list where one is offered.

## What "on file" means

Search results show which contact channels are on file for a record, such as a business email, a direct phone, a LinkedIn profile or a company phone. "On file" means our record holds it; the value stays hidden until your workspace reveals it. A company's main number is never shown as a person's direct phone. See [Understanding Business Contact Channels](/help/articles/understanding-business-contact-channels).

## Where the records come from

The B2B records were collected and organised by the UAEGTM team from the sources listed for each dataset, then matched so that each company appears once. Matching never merges two people on a name alone: it needs a stronger signal, such as the same LinkedIn profile or work email together with a similar name. Possible duplicates go to review instead of being merged automatically.

## Dates you may see

Dates such as "first seen" or "last seen" record when our files showed a fact, for example a job title. They're not hire or leave dates, and an older file never replaces newer information.

## Limits to keep in mind

Records differ in how complete they are. A company may have no revenue figure; a person may have a LinkedIn profile on file but no email. Range filters only match records that hold the figure. Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) before you size a market from a count.

## Next step

See exactly what each record can hold in [What Is Included in a Company Record?](/help/articles/what-is-included-in-a-company-record) and [What Is Included in a Business Contact Record?](/help/articles/what-is-included-in-a-business-contact-record).

+++
n: 10
title: What Is Included in a Company Record?
slug: what-is-included-in-a-company-record
category: uaegtm-databases
description: The fields a UAEGTM company record can hold, which ones you can filter on, and which details stay hidden until revealed.
tags: company record, fields, industry, employees, revenue, headquarters
related: understanding-the-uae-b2b-database, what-is-included-in-a-business-contact-record, understanding-business-contact-channels
seo: What Is Included in a UAEGTM Company Record? | UAEGTM
meta: The fields a UAEGTM company record can include, from industry, size, revenue and headquarters to the contact channels on file, and which stay hidden.
+++
A company record describes one company with a UAE presence. This article lists the fields a record can hold. Not every company has every field: completeness depends on what our sources contained.

## Identity

| Field | What it is |
|---|---|
| Name | The company's trading or registered name |
| Website domain | The company's own web address, such as company.ae |
| Company type | How the source classifies the company, where stated |

The website is business information, not a personal contact, so it's shown in results without a reveal.

## Industry and size

| Field | Notes | Filter |
|---|---|---|
| Industry | UAEGTM's industry, mapped from the source's own terms | Industry |
| Company size | A size band, such as 51-200 employees | Company size |
| Employees | An employee count, where stated | Employees (range) |
| Annual revenue | Where the source states it | Annual revenue (range) |
| Founded | The founding year | Founded (range) |

> [!NOTE] Range filters only match companies that hold the figure. If you set Employees to 50-500, companies with no employee count on file are left out, even if they're that size.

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

+++
n: 11
title: What Is Included in a Business Contact Record?
slug: what-is-included-in-a-business-contact-record
category: uaegtm-databases
description: What a person record holds: role, seniority, function, employer and location, plus which contact channels are on file and how they're revealed.
tags: contact record, person, job title, seniority, email, phone
related: understanding-the-uae-b2b-database, understanding-business-contact-channels, understanding-contact-reveals
seo: What Is in a UAEGTM Business Contact Record? | UAEGTM
meta: The fields in a UAEGTM person record: job title, seniority, function, employer and location, plus the email and phone channels on file and how reveals work.
+++
A business contact record describes one professional at a company. It tells you who the person is at work and which ways of reaching them are on file. Email and phone values stay hidden until your workspace reveals them.

## Role and employer

| Field | What it is | Filter |
|---|---|---|
| Name | The person's name | Keywords |
| Job title | The title as our source shows it | Job titles |
| Seniority | A level such as founder, owner, C-suite, director or manager | Seniority |
| Job function | The area they work in, such as finance, sales or IT | Job function |
| Department | Where the source states it | |
| Company | The company record they're linked to | |
| Employer size | Their company's size band | Employer size |
| Headcount | Their company's employee count | Headcount (range) |
| Industry | Their company's industry | Industry |
| Technologies | Technology tags held for their company | Technologies |

## Location

The person's emirate and country, where known. The **Location** filter accepts an emirate or a place within an emirate that UAEGTM recognises.

## Contact channels on file

| Channel | What "on file" means |
|---|---|
| Email | An email address is held for the person |
| Business email | The email is on a company domain, not a free or personal provider |
| Direct phone | A phone number that is the person's own |
| Company phone | Their company has a main number |
| LinkedIn | A LinkedIn profile is held |

A company's main number is never shown as someone's direct phone. If only the switchboard is held, the record shows **Company phone**, not **Direct phone**.

> [!WARNING] Some sources report an email as "verified". UAEGTM shows that as the source's claim and never as its own verification. When UAEGTM's own email check is switched on, emails are checked at the moment you reveal them, and an address that fails isn't revealed or charged.

## Revealing details

Choose **Reveal** next to the email or phone. You see the cost and your balance before you confirm. A revealed detail stays visible to everyone in your workspace and is never charged twice. Details that are unavailable or removed for privacy are never charged. Read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).

## Dates on the record

"First seen", "last seen" and "seen from" dates show when our files held a fact, such as a job title. They aren't hire or leave dates.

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

+++
n: 12
title: Understanding the Local Business Database
slug: understanding-the-local-business-database
category: uaegtm-databases
description: What the Local Business database covers, how it differs from the B2B database, and the filters you can use to search it.
tags: local businesses, establishments, categories, areas, database
related: what-information-is-available-for-local-businesses, understanding-business-categories, what-is-opportunity-finder
seo: Understanding the UAE Local Business Database | UAEGTM
meta: How UAEGTM's Local Business database covers shops, clinics, salons and restaurants by category, emirate and area, and how it differs from B2B search.
featured: true
+++
The Local Business database holds establishments you can walk into or call: restaurants, cafés, salons, clinics, gyms, shops, workshops and many more. It sits beside the B2B database and has its own search, **Local businesses**, and its own way of describing a business.

## How it differs from B2B

| | Local businesses | B2B (People and Companies) |
|---|---|---|
| A record is | One establishment at one location | A company, or a person at one |
| Organised by | Category, emirate and area | Industry, size and headquarters |
| People | Not included | Professionals with job titles |
| Online presence | Many channels, from website to TikTok | Website, LinkedIn and a few others |
| Ratings | Ratings and review counts where the source states them | Not included |

A café chain with five branches can appear as five local businesses, one per location. A standalone local business isn't tied to a B2B company record unless UAEGTM has a clear reason to link them.

## Filters

The Local businesses search offers:

- **Keywords**: words in the business's name or description.
- **Category**: UAEGTM's business categories, such as dental clinics or beauty salons.
- **Emirate** and **Area**: where the business is, down to areas within an emirate.
- **Has**: channels that must be on file, such as a website or Instagram.
- **Doesn't have**: channels that must be missing, such as no website.
- **Rating & reviews**: minimum rating and review count, from what the source states.

Read [Searching Businesses by Category](/help/articles/searching-businesses-by-category) and [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for the detail.

## Opportunity Finder

**Opportunity Finder** is the Local businesses search arranged around gaps, for example clinics with a phone and Instagram but no website. It uses the same records and filters, with **Doesn't have** front and centre. See [What Is Opportunity Finder?](/help/articles/what-is-opportunity-finder).

## Places and categories are managed data

Emirates, areas and categories aren't free text. UAEGTM maps every business to a recognised place and a category, using reference lists and the source's own terms. Records that can't be mapped confidently go to a review queue instead of being guessed, so a search for an area returns businesses actually placed there.

## Business status

Records carry the business status the source reports, such as operating. Treat it as a guide: a business can open, move or close between source updates.

> [!NOTE] Ratings and review counts are what the source stated when we collected the record. UAEGTM doesn't calculate its own scores or rank businesses by quality.

## Next step

See the fields a local business can hold in [What Information Is Available for Local Businesses?](/help/articles/what-information-is-available-for-local-businesses).

+++
n: 13
title: What Information Is Available for Local Businesses?
slug: what-information-is-available-for-local-businesses
category: uaegtm-databases
description: The fields a local business record can hold, from name, categories and address to the online channels, opening hours, rating and reviews.
tags: local business record, fields, address, channels, rating, opening hours
related: understanding-the-local-business-database, understanding-business-contact-channels, what-does-an-average-business-lead-include
seo: What Information Is Available for Local Businesses? | UAEGTM
meta: The fields a UAEGTM local business record can include: name, categories, address and map location, website, opening hours, rating, reviews and channels.
+++
A local business record describes one establishment at one location. This article lists what a record can hold. Most records hold some of these fields, not all of them.

## Identity and place

| Field | What it is |
|---|---|
| Name | The business name as the source shows it |
| Categories | One or more UAEGTM categories, such as dental clinic |
| Emirate | The emirate it's in |
| Area | The area within the emirate, where it could be mapped |
| Address | The street address, where stated |
| Map location | Latitude and longitude, where stated |
| Business status | The status the source reports |

## About the business

- **Website**: the business's own site, shown in results without a reveal because it's business information.
- **Description**: the source's description of the business, where there is one.
- **Opening hours**: where the source lists them.
- **Rating** and **review count**: as stated by the source when collected. UAEGTM doesn't compute its own score.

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

> [!TIP] Use **Has** and **Doesn't have** together. "Has Instagram, doesn't have website" finds businesses active on social media without a site of their own, a common starting point for agencies.

## What a missing channel means

If a channel isn't on file, our record doesn't hold it. The business may still have one we haven't collected. That's why Opportunity Finder results are a shortlist to check, not proof that a business lacks a website. See [Finding Businesses With Missing Online Channels](/help/articles/finding-businesses-with-missing-online-channels).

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

+++
n: 14
title: Understanding Business Categories
slug: understanding-business-categories
category: uaegtm-databases
description: How UAEGTM organises businesses into industries and categories, how source terms are mapped, and when to use Keywords instead.
tags: categories, industries, taxonomy, keywords, classification
related: searching-businesses-by-category, finding-business-categories-for-your-product, understanding-the-local-business-database
seo: Understanding UAEGTM Business Categories and Industries | UAEGTM
meta: How UAEGTM groups UAE businesses into industries and categories, maps each source's own terms to them, and when a keyword search works better.
+++
Sources describe businesses in their own words: one calls a place a "dental surgery", another a "dentist", a third "oral care clinic". UAEGTM maps all of them to one category so a single filter finds them all.

## Industries and categories

UAEGTM uses two levels:

| Level | Used in | Example |
|---|---|---|
| Industry | Companies and People searches, and as a group for local categories | Healthcare |
| Category | Local businesses search | Dental clinic |

Each local category belongs to an industry. Companies carry an industry; local businesses carry one or more categories.

## How mapping works

1. Each source's category terms are recorded as they arrive.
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

> [!TIP] If you can't find a category for a niche, try Keywords. Habibi research does the same: when it suggests a kind of business UAEGTM doesn't have as a category, it runs a keyword search instead and labels it "keyword match".

## A business in more than one category

Local businesses can have several categories. A gym with a physiotherapy room might be in both, so it appears in either search. Counts per category can therefore add up to more than the total.

## Industry in People search

In People search, **Industry** is matched exactly against UAEGTM's industry names. A word that isn't an industry returns no results rather than partial matches, so pick a value from the list.

## Limitations

Categories describe what a business is, as our sources show it. A business that changed what it does may still sit in its old category until a newer source updates it, and a category never tells you a business's size.

## Next step

Put this into practice in [Searching Businesses by Category](/help/articles/searching-businesses-by-category), or let Habibi suggest categories in [Finding Business Categories for Your Product](/help/articles/finding-business-categories-for-your-product).

+++
n: 15
title: Exploring the Seven Emirates
slug: exploring-the-seven-emirates
category: uaegtm-databases
description: How each search handles the seven emirates, the difference between HQ emirate, Location and Area, and tips for searching across emirates.
tags: emirates, dubai, abu dhabi, sharjah, location, areas
related: searching-businesses-by-location, understanding-the-local-business-database, understanding-the-uae-b2b-database
seo: Exploring the Seven Emirates in UAEGTM Searches | UAEGTM
meta: How UAEGTM covers Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah, and how emirate filters differ in each search.
+++
UAEGTM is built around the seven emirates: Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah. Every search lets you focus on one, several or all of them, but each search asks the question in its own way.

## How each search uses emirates

| Search | Filter | What it means |
|---|---|---|
| Companies | HQ emirate | Where the company is headquartered |
| People | Location | Where the person is based: an emirate or a recognised place within one |
| Local businesses | Emirate, then Area | Where the establishment is, down to the area |

So a company headquartered in Dubai can employ someone based in Abu Dhabi. To find people in Abu Dhabi, filter People by Location rather than by their company's headquarters.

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

The markets you choose during setup, or later in **Settings → Preferences**, shape suggestions such as Habibi research's emirates. They don't hide records: a search with your own filters always covers every emirate you pick.

## Counts by emirate

Each emirate value in a filter can show a count for your current filters. Counts are exact unless labelled "about" or "at least". Read [How UAEGTM Search Works](/help/articles/how-uaegtm-search-works).

## Next step

See [Searching Businesses by Location](/help/articles/searching-businesses-by-location) for step-by-step examples.

+++
n: 16
title: Understanding Business Contact Channels
slug: understanding-business-contact-channels
category: uaegtm-databases
description: What each contact channel means in UAEGTM, the difference between on file and revealed, and why a company phone is never a direct phone.
tags: contact channels, email, phone, whatsapp, social, on file
related: what-is-included-in-a-business-contact-record, understanding-has-and-doesnt-have-filters, understanding-contact-reveals
seo: Understanding Business Contact Channels in UAEGTM | UAEGTM
meta: What each UAEGTM contact channel means, from business email and direct phone to WhatsApp and Instagram, and the difference between on file and revealed.
+++
A contact channel is a way of reaching a person or business, such as an email address, a phone number or an Instagram page. UAEGTM shows which channels are on file for each record, so you can decide who to prioritise before spending anything.

## On file versus revealed

| State | What you see | Cost |
|---|---|---|
| On file | A marker that the channel exists in our record | Free |
| Not on file | No marker: our record doesn't hold it | Free |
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

> [!WARNING] A company switchboard is never labelled as someone's direct phone. If you need a person's own line, filter **Has → Direct phone on file**.

## Company channels

Website, LinkedIn page, company phone, general email (addresses such as info@ or sales@), Facebook and X.

## Local business channels

Website, email, phone, WhatsApp, Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, Snapchat and Telegram.

## Using channels in searches

- **Has** keeps only records with every channel you choose on file.
- **Doesn't have** (Local businesses) keeps only records with none of the channels you choose.

For example, People with **Has → Business email** gives you a list you can reach by email once revealed. Local businesses with **Has → Instagram** and **Doesn't have → Website** finds businesses without a site. See [Understanding Has and Doesn't Have Filters](/help/articles/understanding-has-and-doesnt-have-filters).

## Email statuses

Some sources say an email was "verified". UAEGTM keeps that as the source's claim, labelled as such, and never shows it as its own result. When UAEGTM's email verification is on, each email is checked when you reveal it. An address that comes back invalid, disposable, catch-all or unknown isn't revealed and you aren't charged.

## Privacy

A person can ask for their data to be removed. A removed contact detail disappears from search, reveals and exports for every workspace and doesn't return through a later import. See [How to Request Data Removal](/help/articles/how-to-request-data-removal).

## Next step

Before revealing, read [Understanding Contact Reveals](/help/articles/understanding-contact-reveals).

+++
n: 17
title: What Does an Average Business Lead Include?
slug: what-does-an-average-business-lead-include
category: uaegtm-databases
description: The layers a UAEGTM lead is made of, which fields are usually present, which are optional, and why completeness varies from record to record.
tags: lead, fields, completeness, record, example
related: understanding-data-availability-and-limitations, what-is-included-in-a-company-record, what-information-is-available-for-local-businesses
seo: What Does an Average Business Lead Include? | UAEGTM
meta: The layers of a UAEGTM business lead: identity, category and location, website, contact channels on file and professional details, and why records differ.
+++
There isn't one fixed shape for a UAEGTM lead. A record is built from what our sources hold about that business or person, so two leads in the same search can carry very different amounts of detail. It helps to think of a lead in layers.

## The layers of a lead

| Layer | Examples | How often present |
|---|---|---|
| Business identity | Name, and for companies a website domain | Always a name; other parts vary |
| Category and geography | Industry or category, emirate, area or HQ emirate | Usually, once mapped |
| Website information | The business's own website | Often for companies, less often for small local businesses |
| Contact-channel indicators | Which channels are on file: phone, email, WhatsApp, social profiles | Varies widely |
| Professional contact information | For people: job title, seniority, function, employer | B2B people only |
| Optional fields | Employees, revenue, founded, rating, reviews, opening hours, description | Often missing |

## Identity first

Every record has a name. Companies usually have an industry and headquarters; local businesses a category and emirate. If a business couldn't be placed confidently, it stays at the emirate level rather than being given a guessed area.

## Indicators, not values

The contact layer in search results is a set of indicators: it tells you a business email or a phone is on file, not what it is. Values are revealed one by one with credits. This lets you judge a list's reach for free.

## Professional details

People records add a role: the job title as the source shows it, plus seniority and function derived from it. A source's job title can be out of date; the "last seen" date tells you when our files last showed it.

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

> [!WARNING] Don't plan on every record holding every field. If a field matters to your workflow, filter for it, such as **Has → Direct phone on file**, and the count tells you how many records meet it.

## Why completeness varies

Different sources capture different facts, businesses publish different amounts online, and UAEGTM never fills gaps with invented values. A missing field means our record doesn't hold it, not that the business lacks it.

## Next step

Read [Understanding Data Availability and Limitations](/help/articles/understanding-data-availability-and-limitations) for how counts and coverage should be read.

+++
n: 18
title: Understanding Data Availability and Limitations
slug: understanding-data-availability-and-limitations
category: uaegtm-databases
description: What UAEGTM's data can and can't tell you: completeness, exact and estimated counts, record dates, source claims and records that become unavailable.
tags: data quality, limitations, counts, coverage, completeness, accuracy
related: what-does-an-average-business-lead-include, business-data-accuracy-and-updates, understanding-data-sources-and-coverage
seo: Understanding UAEGTM Data Availability and Limitations | UAEGTM
meta: What to expect from UAEGTM data: varying completeness, exact versus estimated counts, observation dates, source claims and records that become unavailable.
+++
UAEGTM aims to be honest about what it knows. This article explains the limits you'll meet, so you can read results correctly and plan around them.

## Completeness varies

Records hold what our sources held. A company may have no revenue figure; a local business may have a phone on file but no website; a person may have LinkedIn but no email. UAEGTM never fills a gap with a guess, so a missing field means "not in our record", not "doesn't exist".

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

"First seen", "last seen" and similar dates record when our files showed a fact. They aren't the date someone was hired, left or opened a business.

## Claims stay claims

- A source saying an email is "verified" is shown as the source's claim, never as UAEGTM's check.
- Ratings and review counts are what the source stated when collected.
- Business status is the status the source reported.

## Records can become unavailable

A record can be removed, restricted or suppressed for privacy, for example after a removal request. It then disappears from search, reveals and exports for every workspace, and lists show it as "No longer available". You're never charged for an unavailable record, and occasionally a results page shows fewer rows because a removed record was withheld.

## Coverage

UAEGTM doesn't claim to hold every business in the UAE, and it doesn't publish coverage percentages it can't measure. Use searches to see what's there for your market today.

## Next step

Read [Business Data Accuracy and Updates](/help/articles/business-data-accuracy-and-updates) for how records are refreshed, and [Understanding Data Sources and Coverage](/help/articles/understanding-data-sources-and-coverage) for where they come from.
