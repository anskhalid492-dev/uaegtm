/**
 * The website's page map (C-105): every marketing landing page, its address and whether it's built.
 * Navigation, footer, related links and sitemap.xml all read from here, so a page shows up in menus only once
 * it's live. Until then a menu item falls back to the matching search in the app.
 *
 * Held (not built): /uae-business-email-database and /uae-business-contacts-database, until legal review L3
 * clears (no page may imply contact data is for sale before then).
 */
import { INDUSTRY_CONTENT } from "./industries";
import { copyFor } from "./inventory";
import { LOCATION_CONTENT } from "./locations";
import { PROFESSIONAL_CONTENT } from "./professionals";
import { USE_CASES } from "./use-cases";
import { COMPETITORS } from "./compare";

export type SitePage = { key?: string; label: string; path: string; live: boolean; hint?: string };

export const PRODUCT_PAGES: SitePage[] = [
  { key: "b2b", label: "UAE B2B Database", path: "/uae-b2b-database", live: true, hint: "Companies, people and local businesses in one search" },
  { key: "companies", label: "UAE Company Database", path: "/uae-company-database", live: true, hint: "Industry, size, headcount and emirate" },
  { key: "local", label: "UAE Local Business Database", path: "/uae-local-business-database", live: true, hint: "Shops, clinics, cafés and services by area" },
  { key: "people", label: "Decision-Maker Database", path: "/uae-decision-maker-database", live: true, hint: "People by job title, seniority and function" },
];

/** The Opportunity Finder marketing page (C-120): its own template, listed with the databases in the menu. */
export const OPPORTUNITY_PAGE: SitePage = { key: "opportunity", label: "Opportunity Finder", path: copyFor("opportunity").path, live: true, hint: "Businesses by what's missing from their listing" };

/** Industry pages, in the founder's order (C-105 phase 2). */
export const INDUSTRY_PAGES: SitePage[] = INDUSTRY_CONTENT.map((i) => ({ key: i.key, label: i.name, path: copyFor(i.key).path, live: true }));

/** Professional pages (C-105 phase 3). */
export const PROFESSIONAL_PAGES: SitePage[] = PROFESSIONAL_CONTENT.map((p) => ({ key: p.key, label: p.name, path: copyFor(p.key).path, live: true }));

/** The seven emirate pages (C-105 phase 4). */
export const LOCATION_PAGES: (SitePage & { code: string })[] = LOCATION_CONTENT.map((l) => ({ key: l.key, label: l.name, path: copyFor(l.key).path, live: true, code: l.code }));

/** Menu order for Industries (founder's list); automotive and consulting are linked from pages and the footer. */
export const INDUSTRY_MENU = ["real-estate", "construction", "healthcare", "hospitality", "technology", "logistics", "retail", "manufacturing", "finance", "education"];

/** Mega menu lists (C-114, founder's brief): seven industries and eight roles, each column ending in its index page. */
export const MEGA_INDUSTRIES = ["real-estate", "construction", "healthcare", "hospitality", "technology", "logistics", "retail"];
export const MEGA_PROFESSIONALS = ["ceos", "founders", "owners", "managing-directors", "ctos", "cfos", "cmos", "hr-directors"];

/** The public pricing page (C-127). */
export const PRICING_PAGE: SitePage = { key: "pricing", label: "Pricing", path: copyFor("pricing").path, live: true };
/** Integrations and MCP (founder brief, 2026-12-25). */
export const INTEGRATIONS_PAGE: SitePage = { key: "integrations", label: "Integrations", path: copyFor("integrations").path, live: true };
export const MCP_PAGE: SitePage = { key: "mcp", label: "MCP & AI assistants", path: copyFor("mcp").path, live: true };
export const HELP_PAGE: SitePage = { key: "help", label: "Help Center", path: copyFor("help").path, live: true };
/** How UAEGTM works as its own page (C-146). */
export const HOW_PAGE: SitePage = { key: "how", label: "How it works", path: copyFor("how").path, live: true };
/** Press & Media Kit (C-144). */
export const PRESS_PAGE: SitePage = { key: "press", label: "Press & media kit", path: copyFor("press").path, live: true };

/** Use case pages (C-126) and their index. */
export const USE_CASE_PAGES: SitePage[] = USE_CASES.map((u) => ({ key: u.key, label: u.name, path: copyFor(u.key).path, live: true, hint: u.audience }));
export const USE_CASE_INDEX: SitePage = { key: "use-cases", label: "All use cases", path: copyFor("use-cases").path, live: true };

/** Competitor comparisons (C-136). */
export const COMPARE_PAGES: SitePage[] = COMPETITORS.map((c) => ({ key: c.key, label: `UAEGTM vs ${c.name}`, path: copyFor(c.key).path, live: true }));

/** Index pages behind the menu's "View all" links (C-114). */
export const INDEX_PAGES: SitePage[] = [
  { key: "industries", label: "All industries", path: copyFor("industries").path, live: true },
  { key: "professionals", label: "All professionals", path: copyFor("professionals").path, live: true },
  { key: "locations", label: "All locations", path: copyFor("locations").path, live: true },
];

export const pageFor = (key: string) => [...PRODUCT_PAGES, OPPORTUNITY_PAGE, ...INDUSTRY_PAGES, ...PROFESSIONAL_PAGES, ...LOCATION_PAGES, ...USE_CASE_PAGES, USE_CASE_INDEX].find((p) => p.key === key)!;

/** Pages to list in sitemap.xml (the homepage plus every live landing page). */
export const LIVE_PATHS = ["/", ...[...PRODUCT_PAGES, OPPORTUNITY_PAGE, ...INDEX_PAGES, ...INDUSTRY_PAGES, ...PROFESSIONAL_PAGES, ...LOCATION_PAGES, USE_CASE_INDEX, ...USE_CASE_PAGES, PRICING_PAGE, INTEGRATIONS_PAGE, MCP_PAGE, HELP_PAGE, HOW_PAGE, PRESS_PAGE, ...COMPARE_PAGES].filter((p) => p.live).map((p) => p.path)];
