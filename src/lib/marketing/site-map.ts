/**
 * The website's page map (C-105): every marketing landing page, its address and whether it's built.
 * Navigation, footer, related links and sitemap.xml all read from here, so a page shows up in menus only once
 * it's live. Until then a menu item falls back to the matching search in the app.
 *
 * Held (not built): /uae-business-email-database and /uae-business-contacts-database, until legal review L3
 * clears (no page may imply contact data is for sale before then).
 */
import { EMIRATES } from "./home";
import { INDUSTRY_CONTENT } from "./industries";
import { copyFor } from "./inventory";
import { PROFESSIONAL_CONTENT } from "./professionals";

export type SitePage = { key?: string; label: string; path: string; live: boolean; hint?: string };

export const PRODUCT_PAGES: SitePage[] = [
  { key: "b2b", label: "UAE B2B Database", path: "/uae-b2b-database", live: true, hint: "Companies, people and local businesses in one search" },
  { key: "companies", label: "UAE Company Database", path: "/uae-company-database", live: true, hint: "Industry, size, headcount and emirate" },
  { key: "local", label: "UAE Local Business Database", path: "/uae-local-business-database", live: true, hint: "Shops, clinics, cafés and services by area" },
  { key: "people", label: "Decision-Maker Database", path: "/uae-decision-maker-database", live: true, hint: "People by job title, seniority and function" },
];

/** Industry pages, in the founder's order (C-105 phase 2). */
export const INDUSTRY_PAGES: SitePage[] = INDUSTRY_CONTENT.map((i) => ({ key: i.key, label: i.name, path: copyFor(i.key).path, live: true }));

/** Professional pages (C-105 phase 3). */
export const PROFESSIONAL_PAGES: SitePage[] = PROFESSIONAL_CONTENT.map((p) => ({ key: p.key, label: p.name, path: copyFor(p.key).path, live: true }));

/** Menu order for Professionals (founder's list); the rest are linked from pages and the footer. */
export const PROFESSIONAL_MENU = ["ceos", "founders", "owners", "ctos", "cfos", "cmos", "hr-directors", "sales-directors", "procurement-managers", "business-development-directors"];

export const LOCATION_PAGES: (SitePage & { code: string })[] = EMIRATES.map((e) => ({
  label: e.name,
  path: `/uae/${e.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  live: false,
  code: e.code,
}));

export const pageFor = (key: string) => [...PRODUCT_PAGES, ...INDUSTRY_PAGES, ...PROFESSIONAL_PAGES].find((p) => p.key === key)!;

/** Pages to list in sitemap.xml (the homepage plus every live landing page). */
export const LIVE_PATHS = ["/", ...[...PRODUCT_PAGES, ...INDUSTRY_PAGES, ...PROFESSIONAL_PAGES, ...LOCATION_PAGES].filter((p) => p.live).map((p) => p.path)];
