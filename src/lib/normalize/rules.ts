// Versioned normalisation rules (Phase 3.1b). Every normalised value records the rule set version it
// was produced with (locations.rule_version, location_provenance.rule_version), so records can be found
// and reprocessed when a rule improves. Changing what any rule outputs means bumping RULESET_VERSION
// and that rule's own version, and adding a line to the changelog below. Never edit an old entry.

export const RULESET_VERSION = 1;

export type RuleId =
  | "name"
  | "emirate"
  | "place"
  | "category"
  | "website"
  | "domain"
  | "email"
  | "phone"
  | "whatsapp"
  | "social"
  | "hours"
  | "status"
  | "coordinates"
  | "address"
  | "external_id"
  | "attribute"
  | "person_name"
  | "seniority"
  | "job_function"
  | "contact_kind"
  | "employees"
  | "revenue"
  | "founded"
  | "country"
  | "tags";

export type Rule = { id: RuleId; version: number; label: string; description: string };

export const RULES: readonly Rule[] = [
  { id: "name", version: 1, label: "Business names", description: "Spaces and control characters cleaned; display name otherwise kept as written (all-capitals names are flagged, not rewritten). Matching key: legal suffixes removed, Arabic letter forms and accents unified, ordinal words as digits." },
  { id: "emirate", version: 1, label: "Emirates", description: "English and Arabic names and common abbreviations to the ISO code (AE-DU…). Unknown values are reported, never guessed from other fields." },
  { id: "place", version: 1, label: "Places", description: "Area, then city, matched to the place list within the record's emirate (names and aliases, English and Arabic). Ambiguous or unknown places stay empty and go to review." },
  { id: "category", version: 1, label: "Categories", description: "Source terms looked up in the category mappings (merged categories followed). The main category becomes primary when mapped; unmapped terms go to review." },
  { id: "website", version: 1, label: "Websites", description: "https URL with lower-case host, no trailing slash. A social profile given as the website is treated as that social profile." },
  { id: "domain", version: 1, label: "Domains", description: "Taken from the website (no www.). A different domain column is reported as a conflict; the website's domain wins." },
  { id: "email", version: 1, label: "Emails", description: "Lower case, mailto: removed, syntax checked. Every email column and multi-value cell merged without duplicates. Format only: not a verification." },
  { id: "phone", version: 1, label: "Phones", description: "E.164 (+971…); numbers without a country code read as UAE. Excel scientific notation is refused (digits are lost). UAE line type from the prefix: 50/52/54/55/56/58 mobile, 800 toll free, 600 shared cost, other area codes landline." },
  { id: "whatsapp", version: 1, label: "WhatsApp", description: "Number taken from wa.me, api.whatsapp.com and whatsapp:// links. Group invites and business short links have no number and are reported." },
  { id: "social", version: 1, label: "Social profiles", description: "Network from the link's host (not the column), tracking parameters removed, canonical host, handle extracted. Links to posts, reels, shares or searches aren't profiles and are reported." },
  { id: "hours", version: 1, label: "Opening hours", description: "Per-day columns first, otherwise the combined hours text. 12-hour and 24-hour times, narrow no-break spaces (U+202F), shared AM/PM (\"6–11 AM\"), several ranges per day, past-midnight closing, Open 24 hours, Closed. A day that can't be read is left empty and reported." },
  { id: "status", version: 1, label: "Business status", description: "OPERATIONAL, CLOSED_TEMPORARILY and CLOSED_PERMANENTLY (and plain-English forms) to operational / temporarily closed / permanently closed; anything else is unknown." },
  { id: "coordinates", version: 1, label: "Coordinates", description: "Kept only when both are present and inside the UAE's bounding box (lat 22–27, lng 51–57)." },
  { id: "address", version: 1, label: "Addresses", description: "Spaces cleaned. A country other than the UAE is reported." },
  { id: "external_id", version: 1, label: "External identifiers", description: "Source identifiers (e.g. Google Place ID, CID, KGMID) kept as written under their system name, for matching only." },
  { id: "attribute", version: 1, label: "Attributes", description: "Columns chosen as attributes are typed: yes/no as booleans, numbers as numbers, otherwise text. Derived \"Has …\" flags are recomputed from the data instead of copied." },
  { id: "person_name", version: 1, label: "People's names (B2B)", description: "Full name as given, or first + last name. Matching key: case, accents and punctuation removed. Never rewritten for display." },
  { id: "seniority", version: 1, label: "Seniority (B2B)", description: "The file's own seniority value when it is one of owner, founder, C-suite, partner, VP, head, director, manager, senior, entry, intern (marked \"from source\"); otherwise read from the job title by fixed keyword rules (marked \"derived\"). No match stays unknown; there is no default level." },
  { id: "job_function", version: 1, label: "Job function (B2B)", description: "From the file's department when it names one (\"from source\"), otherwise from job-title keywords (\"derived\"). The department itself is kept only as the file gives it." },
  { id: "contact_kind", version: 1, label: "Kinds of contact information (B2B)", description: "Role mailboxes (info@, sales@ …) belong to the company, never to the person listed with them. Free-mail addresses are personal. A person's phone equal to the company number is the company switchboard, never a direct line. A contact's email status from the file is the source's claim, not a UAEGTM verification." },
  { id: "employees", version: 1, label: "Employee counts (B2B)", description: "Whole numbers as given; size band derived from the count (1-10, 11-50, 51-200, 201-500, 501-1000, 1001-5000, 5001-10000, 10001+)." },
  { id: "revenue", version: 1, label: "Annual revenue (B2B)", description: "Whole numbers as reported by the source; the currency isn't stated, so the value is shown as reported." },
  { id: "founded", version: 1, label: "Founded year (B2B)", description: "Years from 1800 to the current year; anything else is reported and left empty." },
  { id: "country", version: 1, label: "Countries (B2B)", description: "English country names and ISO codes to ISO-2; UAE forms recognised. Unknown values are reported, never guessed." },
  { id: "tags", version: 1, label: "Keywords and technologies (B2B)", description: "Split on commas, semicolons and bars; normalised (case, accents, punctuation) for the shared dictionary, first spelling kept as the label; duplicates removed." },
];

export const CHANGELOG: readonly { version: number; date: string; change: string }[] = [{ version: 1, date: "2026-12-14", change: "First rule set (Phase 3.1b)." }, { version: 1, date: "2026-12-16", change: "B2B rules added (C-54); local business rules unchanged." }];

export const ruleVersion = (id: RuleId) => RULES.find((r) => r.id === id)!.version;
