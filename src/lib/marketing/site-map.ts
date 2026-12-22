/**
 * The website's page map (C-105): every marketing landing page, its address and whether it's built.
 * Navigation, footer, related links and sitemap.xml all read from here, so a page shows up in menus only once
 * it's live. Until then a menu item falls back to the matching search in the app.
 *
 * Held (not built): /uae-business-email-database and /uae-business-contacts-database, until legal review L3
 * clears (no page may imply contact data is for sale before then).
 */
import { EMIRATES, INDUSTRIES } from "./home";

export type SitePage = { label: string; path: string; live: boolean; hint?: string };

export const PRODUCT_PAGES: SitePage[] = [
  { label: "UAE B2B Database", path: "/uae-b2b-database", live: true, hint: "Companies, people and local businesses in one search" },
  { label: "UAE Company Database", path: "/uae-company-database", live: true, hint: "Industry, size, headcount and emirate" },
  { label: "UAE Local Business Database", path: "/uae-local-business-database", live: true, hint: "Shops, clinics, cafés and services by area" },
  { label: "Decision-Maker Database", path: "/uae-decision-maker-database", live: true, hint: "People by job title, seniority and function" },
];

export const INDUSTRY_PAGES: (SitePage & { query: string })[] = INDUSTRIES.map((i) => ({
  label: i.name,
  path: `/industries/${i.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  live: false,
  query: i.query,
}));

export const LOCATION_PAGES: (SitePage & { code: string })[] = EMIRATES.map((e) => ({
  label: e.name,
  path: `/uae/${e.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  live: false,
  code: e.code,
}));

/** Pages to list in sitemap.xml (the homepage plus every live landing page). */
export const LIVE_PATHS = ["/", ...[...PRODUCT_PAGES, ...INDUSTRY_PAGES, ...LOCATION_PAGES].filter((p) => p.live).map((p) => p.path)];
