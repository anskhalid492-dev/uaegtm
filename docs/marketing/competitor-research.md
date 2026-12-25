# Competitor research for the comparison pages

**Status:** Draft (C-136, proposed). Checked on **2026-12-25**. Re-check every fact before each production release and update `checked` in `src/lib/marketing/compare.ts`.

Rules: competitor facts come from the competitor's own website. Where the site couldn't be read, the fact is marked **second-hand**, and the page labels it "reported". No ratings, review scores, customer counts or coverage numbers appear on the pages. UAEGTM prices are never written down here: the pages read them live from the database.

## Lusha

- **Positioning:** a global B2B contact and company data platform, used mostly through its extension for LinkedIn, CRMs, Gmail and any website.
- **Pricing** (official pricing page, USD before tax):
  - Free: 40 credits a month.
  - Starter: $49.90 a month, or $37.45 a month billed yearly. 400 credits.
  - Pro: $69.90 a month, or $52.45 a month billed yearly. 600 credits. 2 seats included, up to 10.
  - Premium: $399.90 a month, or $299.95 a month billed yearly. 3,400 credits. 5 seats included, up to 25.
  - Scale: custom.
- **Credits:**
  - An email costs 1 credit; a phone number costs 5.
  - On yearly plans, unused credits reset at the end of the year.
  - On monthly plans, the feature table says credits roll over up to twice the monthly cap, for Pro and Premium only. The FAQ wording is broader.
  - The subscription renews automatically.
- **AI and integrations:**
  - AI Assistant, AI Top Leads and MCP are on every plan.
  - CRM export is on all plans.
  - API: the Free and Starter plans have strict rate limits.
  - Webhooks are on Pro and above; CRM auto-sync on Premium and Scale.
- **Coverage:** its documentation says coverage varies by region and is stronger in English-speaking markets and technology industries. Phone coverage varies by country. No UAE-specific figure is published.
- **Sources:**
  - https://www.lusha.com/pricing/
  - https://docs.lusha.com/data-coverage

## Apollo.io

- **Positioning:** an all-in-one global sales platform: data, email campaigns (included on every account), a dialer, AI Assistant, Apollo Agents and MCP.
- **Plans:**
  - Free, Basic, Professional and Custom, billed monthly or yearly. Yearly is discounted and paid upfront.
  - Per-seat prices weren't readable on the page we fetched, so the comparison page doesn't state them.
  - Third-party sources put the yearly-billing prices at $49, $79 and $119 per seat per month. We don't use those figures.
- **Credits:** pooled across the team and granted at the start of each cycle. They reset each cycle, and unused credits expire, including add-ons.
- **Terms:** standard plans are for internal business use only. Reselling, or using the data to power other products, needs a separate agreement.
- **Integrations:**
  - Salesforce, HubSpot, Outreach, Salesloft, Marketo, SendGrid and LinkedIn.
  - API on Custom plans.
- **Sources:** https://www.apollo.io/pricing

## Cognism

- **Positioning:** a sales intelligence platform for EMEA, NAM and APAC, based in London.
- **Coverage:** its own EMEA page names its strongest coverage as the UK, DACH, Benelux, the Nordics, France and Spain.
- **Pricing:**
  - No prices are published; buyers get a quote.
  - Two packages, Standard and Pro, each with 5 seats.
  - CRM Enrichment is sold as an add-on or on its own.
- **Credits:** 1 credit per revealed contact. Viewing a contact again is free. Extra credits can be bought.
- **Features:**
  - AI search, AI company research and the AI persona builder.
  - MCP and API (marked new), CSV enrichment, SSO and SCIM.
  - Pro adds Bombora intent topics and on-demand mobile verification.
  - Two-way HubSpot sync.
- **Sources:**
  - https://www.cognism.com/pricing
  - https://cognism.com/emea-b2b-data

## Adapt.io

- **Access:** adapt.io blocks automated reading (robots), so we couldn't read the official pages.
- **Second-hand facts**, labelled "reported" on the page:
  - Plans: a free tier, Starter ($49 a month) and Basic ($99 a month), plus custom plans. This is according to Toolradar, which read adapt.io/pricing on 2026-11-22.
  - Pricing is based on contact credits rather than user licences, according to a TechYorker summary of adapt.io from October 2026.
  - API access sits under custom plans.
- **On the page:** we name no Adapt prices. We describe the model only, and tell readers to check adapt.io directly.
- **Founder action:** before production, open https://adapt.io/pricing in a browser and confirm the three "reported" facts.
- **Sources:**
  - https://adapt.io/pricing (blocked)
  - https://toolradar.com/tools/adapt-io (second-hand)

## GulfLeads

- **Positioning:** sells downloadable B2B contact databases and email lists for the UAE, Saudi Arabia, Qatar, Kuwait, Bahrain and Oman. It is not a search platform.
- **Pricing:**
  - Each list has its own price, shown as a "regular" price and a lower sale price.
  - Listed prices run from about $69 to $1,499.
  - The homepage says "No subscriptions."
- **Delivery and terms:**
  - Lists are delivered by instant CSV download and by email.
  - Sales are generally final, with support for access or delivery problems.
  - The site doesn't guarantee that data stays accurate over time.
  - Customers must follow privacy and marketing laws and respect opt-outs.
- **Sources:**
  - https://www.gulfleads.ae/
  - https://www.gulfleads.ae/llms.txt

## Logos

We use no competitor logo files.

- The workspace can't reach the competitors' sites. WebFetch couldn't load the SVG files.
- simple-icons has none of these brands.

The hero shows each competitor's name as plain text. To show official logos:

1. Download them from each brand's own press or brand page.
2. Add them unchanged under `public/brand/compare/`.
3. Set `logo` in `compare.ts`.
