// Opportunity Finder (C-92; redesigned by the founder 2026-12-20: no shortcut cards, no reasons
// column). The page is the Local Business search with "has" / "doesn't have" filters on search-index
// facts only: no ratings, review counts, claimed-listing data (C-09), business size, location signals
// or contact values.

/** Filters a first visit opens with: businesses with a phone on file and no website on file. */
export const DEFAULT_FILTERS = "has=phone&has_not=website";
