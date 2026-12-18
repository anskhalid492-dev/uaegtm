// Plain values shared by the server (preferences.ts) and the browser (onboarding, settings).

export const OBJECTIVES = {
  find_customers: "Find new customers",
  b2b_leads: "Generate B2B leads",
  research_companies: "Research companies",
  prospect_lists: "Build prospect lists",
  decision_makers: "Find decision-makers",
  market_research: "Market research",
  other: "Other",
} as const;
export type Objective = keyof typeof OBJECTIVES;

/** "All UAE" in target markets; otherwise emirate codes from the core `emirates` table. */
export const ALL_UAE = "ALL";
export const DEFAULT_SEARCHES = ["people", "companies", "local"] as const;
export type DefaultSearch = (typeof DEFAULT_SEARCHES)[number];
export const DEFAULT_SEARCH_LABELS: Record<DefaultSearch, string> = { people: "People", companies: "Companies", local: "Local businesses" };
export const PAGE_SIZE_CHOICES = [10, 25, 50, 100] as const;
