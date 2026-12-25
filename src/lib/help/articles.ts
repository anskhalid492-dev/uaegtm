// In-app documentation (C-81). Plain, factual help written for customers; it describes only what the
// product does today. Update an article in the same change as the feature it describes.

export type Article = { slug: string; title: string; summary: string; group: string; body: { h?: string; p?: string; list?: string[] }[] };

export const ARTICLES: Article[] = [
  {
    slug: "getting-started",
    group: "Basics",
    title: "Getting started",
    summary: "What UAEGTM covers and the fastest way to your first list.",
    body: [
      { p: "UAEGTM is a search tool for UAE business data: decision-makers (People), companies (Companies) and local establishments (Local businesses)." },
      { h: "Your first list in five minutes" },
      { list: ["Open People, Companies or Local businesses from the sidebar, or ask Habibi on Home.", "Narrow the results with the filters on the left.", "Tick the records you want and choose Add to list.", "Reveal the emails or phone numbers you need (this uses credits).", "Export the list as a CSV for your CRM."] },
      { p: "Everything you save belongs to your workspace. Your team sees shared lists and searches; private ones are only yours." },
    ],
  },
  {
    slug: "search-and-filters",
    group: "Search",
    title: "Searching and filters",
    summary: "Filters, include and exclude, keyword search inside filters, sorting and rows per page.",
    body: [
      { p: "Each filter group narrows the results. Choosing several values in one group matches any of them; choosing values in different groups matches all of them." },
      { list: ["Click a value to include it; it turns green.", "Use Exclude on a value to leave it out.", "Type in the small search box at the top of a long list to find a value.", "Ranges (employees, founded, revenue) only match records that have the figure; records without it are left out.", "Counts next to values are exact for your current filters unless marked approximate."] },
      { p: "Use the toolbar to sort, choose columns, change rows per page (your default is in Settings → Preferences) and save the search." },
    ],
  },
  {
    slug: "habibi",
    group: "Search",
    title: "Habibi, the search assistant",
    summary: "Ask in plain English; Habibi sets the filters, explains them and helps with lists and research.",
    body: [
      { p: "Type what you're looking for, e.g. \"CFOs in Dubai at companies with 100+ employees\". Habibi turns it into filters and shows exactly which filters it applied and how many records match. Anything it couldn't apply is listed as \"Not applied\"." },
      { list: ["Refine in follow-ups: \"only Abu Dhabi\", \"remove the size filter\".", "Compare segments: \"compare this with Abu Dhabi\".", "Find similar companies: \"companies similar to …\" (a rule-based match on industry, location and size).", "Research a company from UAEGTM's records: \"research …\".", "Lists: create, rename, analyse, or add the records you ticked (always confirmed by you first).", "Check data gaps: \"what is missing?\"."] },
      { p: "Habibi never reveals contact details, exports or spends credits. It doesn't see contact details, and every number it shows comes from UAEGTM's database." },
    ],
  },
  {
    slug: "reveals-and-credits",
    group: "Contacts and credits",
    title: "Revealing contact details and credits",
    summary: "How reveals work, what they cost and when you're never charged.",
    body: [
      { p: "Emails and phone numbers are hidden until your workspace reveals them. Click Reveal next to the field; you always see the cost and your balance before you confirm." },
      { list: ["A revealed detail stays visible to everyone in your workspace and is never charged twice.", "Details that are unavailable or removed for privacy are never charged.", "Your owner can set a monthly limit for the workspace and for each member, or pause someone's spending (Settings → Spending limits).", "Your owner may limit reveals to owners and admins (Settings → Security policies)."] },
    ],
  },
  {
    slug: "email-verification",
    group: "Contacts and credits",
    title: "Email verification and the Verified label",
    summary: "Emails are checked before they're revealed; failures are never charged.",
    body: [
      { p: "When email verification is on, UAEGTM checks each email with its verification service before revealing it, and only then uses credits." },
      { list: ["Verified: our check confirmed the address.", "Invalid, Disposable, Catch-all or Unknown: the email isn't revealed and you aren't charged.", "If the check can't run (for example the service is busy), nothing is revealed or charged; try again shortly.", "The label appears only after a reveal. A data source's own claim is never shown as Verified."] },
    ],
  },
  {
    slug: "lists",
    group: "Lists and exports",
    title: "Lists",
    summary: "Save records into lists, share them with your team, and clean them up.",
    body: [
      { p: "Lists hold people, companies or local businesses. A record can be in a list only once." },
      { list: ["Shared lists are visible to your whole workspace; private lists only to you.", "Saved lists collect what you save from profiles.", "Only the creator, an owner or an admin can rename or delete a shared list.", "Ask Habibi to analyse a list: breakdowns, missing fields and records no longer available."] },
    ],
  },
  {
    slug: "exports",
    group: "Lists and exports",
    title: "Exporting to CSV",
    summary: "Export from a list or a selection; you see the cost first.",
    body: [
      { list: ["Choose the fields. Contact fields not yet revealed in your workspace use credits; the export window shows the exact cost before you confirm.", "Files aren't stored: you download as the export runs. The same export re-downloads free for 7 days, by the person who created it.", "Spreadsheet formulas are neutralised so a cell can't run code when opened.", "Local businesses can't be exported yet.", "Your owner may limit exports to owners and admins."] },
    ],
  },
  {
    slug: "team-and-roles",
    group: "Workspace",
    title: "Team, roles and permissions",
    summary: "Owners, admins and members, invitations and what each role can do.",
    body: [
      { list: ["Owner: everything, including billing, security policies, integrations and spending limits.", "Admin: manages people and invitations, workspace details, exports and lists.", "Member: searches, reveals, lists and exports (unless your owner limits them).", "Invitations are single-use, valid for 7 days and only for the invited address. Your owner may allow invitations only to your company's email domains."] },
    ],
  },
  {
    slug: "settings",
    group: "Workspace",
    title: "Settings overview",
    summary: "Where to change your profile, notifications, time zone, integrations, policies and billing.",
    body: [
      { list: ["Profile, Login & security, Preferences (search defaults, time zone and date format) and Notifications are yours alone.", "General, Team & permissions, Credits, Spending limits, Data & resources, Integrations, Security policies, Billing and Activity log belong to the workspace; what you can change depends on your role.", "Notifications are emails about low balance, team changes, purchases and spending limits, sent to owners and admins; the owner can also post them to Slack.", "Billing sells one-time credit packs; there are no subscriptions. Payments are in test mode until launch."] },
    ],
  },
  {
    slug: "privacy",
    group: "Privacy",
    title: "Privacy and data removal",
    summary: "How removal requests work and why some records disappear.",
    body: [
      { p: "Anyone can ask UAEGTM to remove their personal data. A removed person or contact detail disappears from search, reveals and exports for every workspace and never comes back through a later import." },
      { p: "If a record you saved is no longer available, it was removed or restricted for privacy, and you aren't charged for it. Contact us at the support address in the account menu for privacy questions." },
    ],
  },
];

export const articleBySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug) ?? null;
